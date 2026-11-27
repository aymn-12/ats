'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Save, Lock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api, ApiErrorResponse } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/store/useAuthStore';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import {
  DoctorAvailabilityPicker,
  AvailabilitySlotItem,
} from '@/components/timetable/DoctorAvailabilityPicker';
import { DEFAULT_MTU_TIME_SLOTS, WORK_DAYS, cn } from '@/lib/utils';
import { useToastStore } from '@/store/useToastStore';

export default function DoctorAvailabilityPage() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const { showToast } = useToastStore();

  const [draftAvailability, setDraftAvailability] = useState<AvailabilitySlotItem[] | null>(null);

  const { data: settingsRes } = useQuery({
    queryKey: queryKeys.settings,
    queryFn: async () => (await api.get('/settings')).data,
  });

  const semester = settingsRes?.data?.defaultSemester || 'Fall-2026';

  const timeSlots: string[] =
    settingsRes?.data?.timeSlots?.length > 0
      ? settingsRes.data.timeSlots
      : [...DEFAULT_MTU_TIME_SLOTS];

  const { data: availRes, isLoading } = useQuery({
    queryKey: queryKeys.doctorAvailability(user?.id || '', semester),
    enabled: Boolean(user?.id),
    queryFn: async () =>
      (await api.get(`/doctors/${user?.id}/availability?semester=${encodeURIComponent(semester)}`)).data,
  });

  const currentAvailability: AvailabilitySlotItem[] = draftAvailability ?? availRes?.data ?? [];
  const meta: {
    totalSlots?: number;
    assignedHours?: number;
    minRequiredAvailable?: number;
    isLockedForDoctor?: boolean;
  } = availRes?.meta || {};

  const workingDays: number[] =
    settingsRes?.data?.workingDays?.length > 0 ? settingsRes.data.workingDays : WORK_DAYS;
  const totalSlots = meta.totalSlots ?? workingDays.length * timeSlots.length;
  const minRequired = meta.minRequiredAvailable ?? Math.ceil(totalSlots * 0.5);
  const assignedHours = meta.assignedHours ?? 0;
  const isLocked = Boolean(meta.isLockedForDoctor);

  let unavailableCount = 0;
  for (const day of workingDays) {
    for (const slot of timeSlots) {
      const found = currentAvailability.find((v) => v.dayOfWeek === day && v.timeSlot === slot);
      if (found && found.isAvailable === false) unavailableCount += 1;
    }
  }
  const availableCount = Math.max(0, totalSlots - unavailableCount);
  const isUnderMinimum = availableCount < minRequired;

  const saveMutation = useMutation({
    mutationFn: async () =>
      (
        await api.post('/doctors/availability', {
          semester,
          availability: currentAvailability,
        })
      ).data,
    onSuccess: (res) => {
      const nextAvailability = res?.data?.availability ?? currentAvailability;
      setDraftAvailability(null);
      queryClient.setQueryData(queryKeys.doctorAvailability(user?.id || '', semester), {
        success: true,
        data: nextAvailability,
        meta: res?.meta ?? meta,
      });
      showToast(res.message || 'تم حفظ أوقات التفرغ والاعتذار بنجاح', 'success');
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر حفظ التفضيلات', 'error');
    },
  });

  return (
    <div>
      <PageHeader
        title="أوقات التفرغ والاعتذار الأسبوعية"
        subtitle="حدد الفترات غير المتاحة لك ليتم تجنبها تماماً عند بناء الجدول الأكاديمي"
        action={
          <Button
            disabled={isLocked || isUnderMinimum}
            isLoading={saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            <Save className="w-4 h-4" />
            <span>حفظ التفضيلات</span>
          </Button>
        }
      />

      {/* شريط قيود التفرغ والنصاب (/motion-graphic-ui) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface ring-1 ring-white/[0.06] px-5 py-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          {isLocked ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 ring-1 ring-amber-400/25 text-amber-300 font-bold">
              <Lock className="w-3.5 h-3.5" />
              <span>الجدول معتمد ومنشور — التفرغ للاطلاع فقط</span>
            </span>
          ) : isUnderMinimum ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 ring-1 ring-rose-400/25 text-rose-300 font-bold">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>يرجى إبقاء {minRequired} فترة متاحة على الأقل قبل الحفظ</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 ring-1 ring-emerald-400/25 text-emerald-300 font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>التفرغ مستوفٍ للحد المطلوب</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-ink-muted font-semibold">
          <span
            className={cn(
              'px-3 py-1 rounded-full ring-1 tabular-nums',
              isUnderMinimum
                ? 'bg-rose-500/10 ring-rose-400/30 text-rose-200'
                : 'bg-elevated ring-white/[0.08] text-ink'
            )}
          >
            المتاح: {availableCount} / {totalSlots}
          </span>
          <span className="px-3 py-1 rounded-full bg-elevated ring-1 ring-white/[0.08] text-[#d4d4d8] tabular-nums">
            الحد الأدنى: {minRequired} فترة
          </span>
          {assignedHours > 0 && (
            <span className="px-3 py-1 rounded-full bg-elevated ring-1 ring-white/[0.08] text-[#d4d4d8] tabular-nums">
              نصابك: {assignedHours} ساعة
            </span>
          )}
        </div>
      </div>

      <Card>
        <CardHeader
          title="مصفوفة التفرغ الأسبوعية"
          subtitle={
            isLocked
              ? 'لتعديل أوقاتك بعد اعتماد الجدول يرجى التواصل مع مقرّر القسم'
              : 'اضغط على أي فترة للتبديل بين (متاح) و(معتذر)، أو اضغط اسم اليوم لتبديل اليوم كاملاً'
          }
        />
        <CardBody>
          {isLoading ? (
            <div className="py-10 text-center text-sm text-ink-muted">جاري تحميل تفضيلاتك...</div>
          ) : (
            <DoctorAvailabilityPicker
              timeSlots={timeSlots}
              value={currentAvailability}
              onChange={setDraftAvailability}
              readOnly={isLocked}
            />
          )}
        </CardBody>
      </Card>
    </div>
  );
}
