'use client';

import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient, QueryKey } from '@tanstack/react-query';
import { useAuthStore } from '@/store/useAuthStore';
import { useToastStore } from '@/store/useToastStore';
import {
  queryKeys,
  invalidateTimetableScope,
  upsertInListCache,
  removeFromListCache,
  removeTimetableEverywhere,
  patchTimetableSynced,
  patchTimetableStatus,
  patchSlotDeleted,
  patchSlotUpdated,
  prependNotificationInCache,
} from '@/lib/queryKeys';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

const ENTITY_KEY_MAP: Record<string, QueryKey> = {
  organizations: queryKeys.organizations,
  departments: queryKeys.departments,
  rooms: queryKeys.rooms,
  stages: queryKeys.stages,
  courses: queryKeys.courses,
  users: queryKeys.users,
  doctors: queryKeys.doctors,
};

export function useSocket() {
  const { user, isAuthenticated } = useAuthStore();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  const socketRef = useRef<Socket | null>(null);

  // ثبّت حجم مصفوفة الاعتماديات: الدور والقسم يُقرآن من getState() داخل المعالجات
  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    const socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });

    socketRef.current = socket;

    const isSameDepartmentOrGlobal = (eventDept?: string) => {
      if (!eventDept) return true;
      const currentUser = useAuthStore.getState().user;
      if (currentUser?.role === 'COORDINATOR' && currentUser.department) {
        return eventDept === currentUser.department;
      }
      return true;
    };

    // 1. إشعار شخصي للأستاذ أو المستخدم (تحديث فوري للكاش دون Refresh)
    const userChannel = `notification_${user.id}`;
    socket.on(
      userChannel,
      (payload: { _id?: string; title?: string; message?: string; type?: string; isRead?: boolean }) => {
        if (payload?._id) {
          prependNotificationInCache(
            queryClient,
            payload as { _id: string; isRead?: boolean } & Record<string, unknown>
          );
        } else {
          queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
        }

        if (payload?.type === 'RESCHEDULE' || payload?.type === 'SCHEDULE_PUBLISHED') {
          queryClient.invalidateQueries({ queryKey: queryKeys.mySchedule });
        }
        showToast(payload?.message || payload?.title || 'وصل إشعار أكاديمي جديد', 'info');
      }
    );

    // 2. إنشاء جدول مسودة جديد باللحظة
    socket.on(
      'timetable_created',
      (data: { department?: string; timetable?: { _id: string } & Record<string, unknown> }) => {
        if (!isSameDepartmentOrGlobal(data?.department)) return;
        if (data?.timetable) {
          upsertInListCache(queryClient, queryKeys.timetables, data.timetable, 'start');
        }
      }
    );

    // 3. اكتمال عملية توليد الجدول الآلي بالخلفية
    socket.on(
      'timetable_generation_completed',
      (data: { timetableId?: string; status?: string; message?: string; slotsCount?: number }) => {
        invalidateTimetableScope(queryClient, data?.timetableId);
        if (data?.status === 'SUCCESS') {
          showToast(
            `تم إنشاء الجدول بنجاح (${data.slotsCount || 0} محاضرة مجدولة دون تعارض)`,
            'success'
          );
        } else {
          showToast(data?.message || 'تعذر توليد الجدول بالشروط الحالية', 'warning');
        }
      }
    );

    // 4. تحديث يدوي على الجدول أو هيكل الفترات (تحديث في الذاكرة دون إعادة جلب)
    socket.on(
      'timetable_updated',
      (data: {
        action?: string;
        timetableId?: string;
        slotId?: string;
        department?: string;
        timetable?: { _id: string } & Record<string, unknown>;
        updatedSlot?: { _id: string } & Record<string, unknown>;
        settings?: Record<string, unknown>;
      }) => {
        if (!isSameDepartmentOrGlobal(data?.department)) return;

        if (data?.action === 'SETTINGS_UPDATED' && data.settings) {
          queryClient.setQueryData(queryKeys.settings, (old: { success?: boolean } | undefined) => ({
            ...(old || { success: true }),
            data: data.settings,
          }));
          queryClient.invalidateQueries({ queryKey: ['timetable-readiness'] });
          return;
        }

        if (data?.action === 'TIMETABLE_SYNCED' && data.timetable) {
          patchTimetableSynced(queryClient, data.timetable);
          return;
        }

        if (data?.action === 'SLOT_DELETED' && data.timetableId && data.slotId) {
          patchSlotDeleted(queryClient, data.timetableId, data.slotId);
          return;
        }

        if (data?.action === 'SLOT_UPDATED' && data.timetableId && data.updatedSlot) {
          patchSlotUpdated(queryClient, data.timetableId, data.updatedSlot);
          if (useAuthStore.getState().user?.role === 'DOCTOR') {
            queryClient.invalidateQueries({ queryKey: queryKeys.mySchedule });
          }
          return;
        }

        invalidateTimetableScope(queryClient, data?.timetableId);
        queryClient.invalidateQueries({ queryKey: queryKeys.settings });
      }
    );

    // 5. نشر واعتماد الجدول الرسمي
    socket.on(
      'timetable_published',
      (data: { timetableId?: string; department?: string; updatedAt?: string; message?: string }) => {
        if (!isSameDepartmentOrGlobal(data?.department)) return;
        patchTimetableStatus(queryClient, data?.timetableId, 'PUBLISHED', data?.updatedAt);
        if (useAuthStore.getState().user?.role === 'DOCTOR') {
          queryClient.invalidateQueries({ queryKey: queryKeys.mySchedule });
        }
        showToast(data?.message || 'تم اعتماد ونشر الجدول الدراسي الرسمي', 'success');
      }
    );

    // 6. إلغاء اعتماد جدول
    socket.on(
      'timetable_unpublished',
      (data: { timetableId?: string; department?: string; updatedAt?: string; message?: string }) => {
        if (!isSameDepartmentOrGlobal(data?.department)) return;
        patchTimetableStatus(queryClient, data?.timetableId, 'DRAFT', data?.updatedAt);
        if (useAuthStore.getState().user?.role === 'DOCTOR') {
          queryClient.invalidateQueries({ queryKey: queryKeys.mySchedule });
        }
        if (data?.message) showToast(data.message, 'info');
      }
    );

    // 7. حذف جدول باللحظة (بدون أي GET أو 404)
    socket.on('timetable_deleted', (data: { timetableId?: string; department?: string }) => {
      if (!isSameDepartmentOrGlobal(data?.department)) return;
      removeTimetableEverywhere(queryClient, data?.timetableId);
    });

    // 8. مزامنة بقية الـ CRUD باللحظة (القاعات، الشُعب، المواد، المستخدمين، الأساتذة)
    socket.on(
      'entity_changed',
      (payload: {
        entity?: string;
        action?: 'created' | 'updated' | 'deleted';
        department?: string;
        data?: { _id?: string; id?: string };
        id?: string;
      }) => {
        const key = payload?.entity ? ENTITY_KEY_MAP[payload.entity] : undefined;
        if (!key) return;
        if (
          payload.entity !== 'rooms' &&
          payload.entity !== 'users' &&
          payload.entity !== 'departments' &&
          payload.entity !== 'organizations'
        ) {
          if (!isSameDepartmentOrGlobal(payload.department)) return;
        }

        if (payload.action === 'deleted') {
          removeFromListCache(queryClient, key, payload.id || payload.data?._id);
          queryClient.invalidateQueries({ queryKey: ['timetable-readiness'] });
          return;
        }

        if (payload.data) {
          upsertInListCache(
            queryClient,
            key,
            payload.data,
            payload.entity === 'users' ? 'start' : 'end'
          );
          if (
            payload.entity === 'users' &&
            (payload.data as { role?: string })?.role === 'DOCTOR' &&
            isSameDepartmentOrGlobal(payload.department)
          ) {
            upsertInListCache(queryClient, queryKeys.doctorsManage, payload.data, 'start');
          }
          queryClient.invalidateQueries({ queryKey: ['timetable-readiness'] });
        }
      }
    );

    // 9. مزامنة تفرغ التدريسي لحظياً
    socket.on(
      'availability_updated',
      (payload: {
        doctorId?: string;
        semester?: string;
        availability?: unknown[];
        meta?: Record<string, unknown>;
      }) => {
        if (!payload?.doctorId || !payload?.semester) return;
        queryClient.setQueryData(
          queryKeys.doctorAvailability(payload.doctorId, payload.semester),
          {
            success: true,
            data: payload.availability || [],
            meta: payload.meta,
          }
        );
        queryClient.invalidateQueries({ queryKey: ['timetable-readiness'] });
      }
    );

    return () => {
      socket.off(userChannel);
      socket.off('timetable_created');
      socket.off('timetable_generation_completed');
      socket.off('timetable_updated');
      socket.off('timetable_published');
      socket.off('timetable_unpublished');
      socket.off('timetable_deleted');
      socket.off('entity_changed');
      socket.off('availability_updated');
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isAuthenticated, user?.id, queryClient, showToast]);
}
