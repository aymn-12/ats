import { QueryClient, QueryKey } from '@tanstack/react-query';

/**
 * مفاتيح الاستعلام الموحّدة لإدارة كاش React Query ومنع التداخل أو التكرار
 */
export const queryKeys = {
  settings: ['academic-settings'] as const,
  organizations: ['organizations'] as const,
  departments: ['departments'] as const,
  timetables: ['timetables'] as const,
  readiness: (department = '', semester = '', academicYear = '') =>
    ['timetable-readiness', department, semester, academicYear] as const,
  timetable: (id: string) => ['timetable', id] as const,
  stages: ['stages'] as const,
  courses: ['courses'] as const,
  doctors: ['doctors'] as const,
  doctorsManage: ['doctors', 'manage'] as const,
  rooms: ['rooms'] as const,
  users: ['admin-users'] as const,
  systemHealth: ['system-health'] as const,
  auditLogs: (page: number, entityFilter: string, actionFilter = '', search = '', orgId = '') =>
    ['audit-logs', page, entityFilter, actionFilter, search, orgId] as const,
  notifications: ['notifications'] as const,
  mySchedule: ['my-schedule'] as const,
  doctorAvailability: (doctorId: string, semester?: string) =>
    ['doctor-availability', doctorId, semester] as const,
};

interface ListResponse<T> {
  success?: boolean;
  count?: number;
  unreadCount?: number;
  data?: T[];
}

interface TimetableDocLike {
  _id: string;
  status?: string;
  updatedAt?: string;
  slots?: Array<{ _id: string } & Record<string, unknown>>;
  [key: string]: unknown;
}

/**
 * إدراج أو تحديث عنصر داخل قائمة الكاش مباشرة دون إعادة طلب GET
 */
export const upsertInListCache = <T extends { _id?: string; id?: string }>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  item: T | null | undefined,
  position: 'start' | 'end' = 'start'
) => {
  const itemId = item?._id || item?.id;
  if (!item || !itemId) return;

  queryClient.setQueryData<ListResponse<T>>(queryKey, (old) => {
    if (!old || !Array.isArray(old.data)) return old;
    const normalized = { ...item, _id: item._id || itemId };
    const idx = old.data.findIndex((entry) => (entry._id || entry.id) === itemId);
    const nextData =
      idx >= 0
        ? old.data.map((entry, i) => (i === idx ? { ...entry, ...normalized } : entry))
        : position === 'start'
          ? [normalized, ...old.data]
          : [...old.data, normalized];

    return {
      ...old,
      count: nextData.length,
      data: nextData,
    };
  });
};

/**
 * حذف عنصر من قائمة الكاش مباشرة باللحظة
 */
export const removeFromListCache = <T extends { _id?: string; id?: string }>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  id: string | null | undefined
) => {
  if (!id) return;
  queryClient.setQueryData<ListResponse<T>>(queryKey, (old) => {
    if (!old || !Array.isArray(old.data)) return old;
    const nextData = old.data.filter((entry) => (entry._id || entry.id) !== id);
    if (nextData.length === old.data.length) return old;
    return {
      ...old,
      count: nextData.length,
      data: nextData,
    };
  });
};

/**
 * إزالة جدول دراسي من جميع مساحات الكاش فوراً دون أي طلب 404
 */
export const removeTimetableEverywhere = (queryClient: QueryClient, timetableId?: string) => {
  if (!timetableId) return;

  removeFromListCache(queryClient, queryKeys.timetables, timetableId);
  queryClient.cancelQueries({ queryKey: queryKeys.timetable(timetableId), exact: true });
  queryClient.removeQueries({ queryKey: queryKeys.timetable(timetableId), exact: true });

  queryClient.setQueryData<ListResponse<{ _id?: string; timetableId?: string }>>(
    queryKeys.mySchedule,
    (old) => {
      if (!old || !Array.isArray(old.data)) return old;
      const nextData = old.data.filter((slot) => slot.timetableId !== timetableId);
      return { ...old, count: nextData.length, data: nextData };
    }
  );
};

/**
 * مزامنة كامل كائن الجدول في الكاش وقائمة الملخصات
 */
export const patchTimetableSynced = (
  queryClient: QueryClient,
  timetable: TimetableDocLike | null | undefined
) => {
  if (!timetable?._id) return;

  queryClient.setQueryData(queryKeys.timetable(timetable._id), {
    success: true,
    data: timetable,
  });

  upsertInListCache(
    queryClient,
    queryKeys.timetables,
    {
      _id: timetable._id,
      department: timetable.department,
      branch: timetable.branch,
      effectiveFrom: timetable.effectiveFrom,
      semester: timetable.semester,
      academicYear: timetable.academicYear,
      status: timetable.status,
      createdAt: timetable.createdAt,
      updatedAt: timetable.updatedAt,
    },
    'start'
  );
};

/**
 * تحديث حالة الجدول (مسودة / معتمد) في الكاش مباشرة
 */
export const patchTimetableStatus = (
  queryClient: QueryClient,
  timetableId: string | undefined,
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED',
  updatedAt?: string
) => {
  if (!timetableId) return;

  queryClient.setQueryData<ListResponse<TimetableDocLike>>(queryKeys.timetables, (old) => {
    if (!old || !Array.isArray(old.data)) return old;
    return {
      ...old,
      data: old.data.map((t) =>
        t._id === timetableId ? { ...t, status, ...(updatedAt && { updatedAt }) } : t
      ),
    };
  });

  queryClient.setQueryData<{ success?: boolean; data?: TimetableDocLike }>(
    queryKeys.timetable(timetableId),
    (old) => {
      if (!old?.data) return old;
      return {
        ...old,
        data: { ...old.data, status, ...(updatedAt && { updatedAt }) },
      };
    }
  );
};

/**
 * حذف محاضرة محددة من كاش الجدول مباشرة دون إعادة تحميل
 */
export const patchSlotDeleted = (
  queryClient: QueryClient,
  timetableId: string | undefined,
  slotId: string | undefined
) => {
  if (!timetableId || !slotId) return;

  queryClient.setQueryData<{ success?: boolean; data?: TimetableDocLike }>(
    queryKeys.timetable(timetableId),
    (old) => {
      if (!old?.data || !Array.isArray(old.data.slots)) return old;
      return {
        ...old,
        data: {
          ...old.data,
          slots: old.data.slots.filter((s) => s._id !== slotId),
        },
      };
    }
  );

  removeFromListCache(queryClient, queryKeys.mySchedule, slotId);
};

/**
 * تحديث محاضرة محددة داخل كاش الجدول مباشرة
 */
export const patchSlotUpdated = (
  queryClient: QueryClient,
  timetableId: string | undefined,
  updatedSlot: ({ _id: string } & Record<string, unknown>) | undefined
) => {
  if (!timetableId || !updatedSlot?._id) return;

  queryClient.setQueryData<{ success?: boolean; data?: TimetableDocLike }>(
    queryKeys.timetable(timetableId),
    (old) => {
      if (!old?.data || !Array.isArray(old.data.slots)) return old;
      return {
        ...old,
        data: {
          ...old.data,
          slots: old.data.slots.map((s) => (s._id === updatedSlot._id ? updatedSlot : s)),
        },
      };
    }
  );
};

/**
 * تحديث حالة قراءة الإشعارات داخل الكاش باللحظة
 */
export const prependNotificationInCache = (
  queryClient: QueryClient,
  notification: ({ _id: string; isRead?: boolean } & Record<string, unknown>) | undefined
) => {
  if (!notification?._id) return;
  queryClient.setQueryData<ListResponse<{ _id: string; isRead?: boolean }>>(
    queryKeys.notifications,
    (old) => {
      if (!old || !Array.isArray(old.data)) return old;
      if (old.data.some((n) => n._id === notification._id)) return old;
      const nextData = [notification, ...old.data].slice(0, 50);
      return {
        ...old,
        count: nextData.length,
        unreadCount: (old.unreadCount || 0) + (notification.isRead ? 0 : 1),
        data: nextData,
      };
    }
  );
};

export const markNotificationReadInCache = (queryClient: QueryClient, id: string) => {
  queryClient.setQueryData<ListResponse<{ _id: string; isRead?: boolean }>>(
    queryKeys.notifications,
    (old) => {
      if (!old || !Array.isArray(old.data)) return old;
      let decremented = 0;
      const nextData = old.data.map((n) => {
        if (n._id === id && !n.isRead) {
          decremented = 1;
          return { ...n, isRead: true };
        }
        return n;
      });
      return {
        ...old,
        unreadCount: Math.max(0, (old.unreadCount || 0) - decremented),
        data: nextData,
      };
    }
  );
};

export const markAllNotificationsReadInCache = (queryClient: QueryClient) => {
  queryClient.setQueryData<ListResponse<{ _id: string; isRead?: boolean }>>(
    queryKeys.notifications,
    (old) => {
      if (!old || !Array.isArray(old.data)) return old;
      return {
        ...old,
        unreadCount: 0,
        data: old.data.map((n) => ({ ...n, isRead: true })),
      };
    }
  );
};

export const invalidateTimetableScope = async (
  queryClient: QueryClient,
  timetableId?: string
) => {
  const tasks: Promise<void>[] = [
    queryClient.invalidateQueries({ queryKey: queryKeys.timetables }),
    queryClient.invalidateQueries({ queryKey: queryKeys.mySchedule }),
    queryClient.invalidateQueries({ queryKey: ['timetable-readiness'] }),
  ];
  if (timetableId) {
    tasks.push(queryClient.invalidateQueries({ queryKey: queryKeys.timetable(timetableId) }));
  }
  await Promise.all(tasks);
};
