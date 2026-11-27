'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Save, PauseCircle, PlayCircle } from 'lucide-react';
import { api, ApiErrorResponse } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  ALL_ACADEMIC_DAYS,
  DAYS_AR,
  DEFAULT_PERIODS,
  PeriodConfig,
  cn,
} from '@/lib/utils';
import { useToastStore } from '@/store/useToastStore';

interface SettingsShape {
  universityName?: string;
  academicYear?: string;
  defaultSemester?: string;
  workingDays?: number[];
  timeSlots?: string[];
  periods?: PeriodConfig[];
  updatedAt?: string;
}

const SettingsForm: React.FC<{ initial?: SettingsShape }> = ({ initial }) => {
  const queryClient = useQueryClient();
  const { showToast } = useToastStore();

  const [universityName, setUniversityName] = useState(
    initial?.universityName || 'الجامعة التقنية الوسطى'
  );
  const [academicYear, setAcademicYear] = useState(initial?.academicYear || '2026-2027');
  const [defaultSemester, setDefaultSemester] = useState(initial?.defaultSemester || 'Fall-2026');
  const [workingDays, setWorkingDays] = useState<number[]>(
    Array.isArray(initial?.workingDays) && initial.workingDays.length > 0
      ? initial.workingDays
      : [0, 1, 2, 3, 4]
  );
  const [periods, setPeriods] = useState<PeriodConfig[]>(
    Array.isArray(initial?.periods) && initial.periods.length > 0
      ? initial.periods
      : DEFAULT_PERIODS
  );
  const [newStart, setNewStart] = useState('14:00');
  const [newEnd, setNewEnd] = useState('15:40');

  const saveMutation = useMutation({
    mutationFn: async () =>
      (
        await api.put('/settings', {
          universityName: universityName.trim(),
          academicYear: academicYear.trim(),
          defaultSemester: defaultSemester.trim(),
          workingDays,
          periods,
        })
      ).data,
    onSuccess: (res) => {
      if (res?.data) {
        queryClient.setQueryData(queryKeys.settings, (old: { success?: boolean } | undefined) => ({
          ...(old || { success: true }),
          data: res.data,
        }));
      }
      showToast(res.message || 'تم حفظ ومزامنة إعدادات النظام بنجاح', 'success');
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر حفظ الإعدادات', 'error');
    },
  });

  const toggleDay = (day: number) => {
    if (workingDays.includes(day)) {
      if (workingDays.length <= 1) {
        showToast('يجب الإبقاء على يوم دوام واحد على الأقل', 'warning');
        return;
      }
      setWorkingDays((prev) => prev.filter((d) => d !== day));
    } else {
      setWorkingDays((prev) =>
        [...prev, day].sort(
          (a, b) =>
            ALL_ACADEMIC_DAYS.indexOf(a as 6 | 0 | 1 | 2 | 3 | 4) -
            ALL_ACADEMIC_DAYS.indexOf(b as 6 | 0 | 1 | 2 | 3 | 4)
        )
      );
    }
  };

  const addPeriod = () => {
    const start = newStart.trim();
    const end = newEnd.trim();
    if (!start || !end) return;
    const nextNum = periods.length + 1;
    setPeriods((prev) => [
      ...prev,
      {
        periodNumber: nextNum,
        headerTime: `${start} - ${end}`,
        startTime: start,
        endTime: end,
        isPaused: false,
        pauseReason: '',
        subHours: [
          { label: `الساعة الأولى (${start})` },
          { label: `الساعة الثانية (${end})` },
        ],
      },
    ]);
  };

  const togglePausePeriod = (periodNumber: number) => {
    setPeriods((prev) =>
      prev.map((p) =>
        p.periodNumber === periodNumber
          ? {
              ...p,
              isPaused: !p.isPaused,
              pauseReason: !p.isPaused ? 'فترة استراحة / موقوفة' : '',
            }
          : p
      )
    );
  };

  const removePeriod = (periodNumber: number) => {
    if (periods.length <= 1) {
      showToast('يجب الإبقاء على فترة زمنية واحدة على الأقل', 'warning');
      return;
    }
    setPeriods((prev) =>
      prev
        .filter((p) => p.periodNumber !== periodNumber)
        .map((p, idx) => ({ ...p, periodNumber: idx + 1 }))
    );
  };

  return (
    <div>
      <PageHeader
        title="إعدادات الدوام والتقويم الجامعي"
        subtitle="ضبط العام الدراسي، أيام الدوام الرسمي، وهيكل الفترات الزمنية المتزامن مع المحرّر والمحرّك"
        action={
          <Button
            onClick={() => saveMutation.mutate()}
            isLoading={saveMutation.isPending}
            className="w-full sm:w-auto"
          >
            <Save className="w-4 h-4" />
            <span>حفظ ومزامنة الإعدادات</span>
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="البيانات الأساسية للعام الأكاديمي" />
          <CardBody className="space-y-4">
            <Input
              label="اسم المؤسسة التعليمية"
              value={universityName}
              onChange={(e) => setUniversityName(e.target.value)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="العام الدراسي"
                dir="ltr"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
              />
              <Input
                label="الفصل الدراسي الافتراضي"
                dir="ltr"
                value={defaultSemester}
                onChange={(e) => setDefaultSemester(e.target.value)}
              />
            </div>

            <div>
              <p className="text-xs sm:text-sm font-semibold text-[#d4d4d8] mb-2.5">أيام الدوام الرسمي</p>
              <div className="flex flex-wrap gap-2">
                {ALL_ACADEMIC_DAYS.map((d) => {
                  const active = workingDays.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDay(d)}
                      className={cn(
                        'min-h-11 cursor-pointer rounded-full px-4 py-2 text-xs font-bold transition-all active:scale-95',
                        active
                          ? 'bg-accent text-white shadow-[0_2px_12px_rgba(79,70,229,0.38)]'
                          : 'bg-input text-ink-muted ring-1 ring-white/[0.08] hover:text-ink hover:bg-[#26262b]'
                      )}
                    >
                      {DAYS_AR[d]}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="هيكل الفترات الزمنية للمحاضرات"
            subtitle="تتم مزامنة الفترات النشطة تلقائياً مع قوائم التوقيت لفاحص التعارض ومحرك التوليد"
          />
          <CardBody className="space-y-4">
            <div className="space-y-2.5">
              {periods.map((period) => (
                <div
                  key={period.periodNumber}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 ring-1 transition-colors',
                    period.isPaused
                      ? 'bg-surface ring-amber-400/25 opacity-80'
                      : 'bg-input ring-white/[0.06]'
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-extrabold tabular-nums text-white">
                      {period.periodNumber}
                    </span>
                    <div className="min-w-0">
                      <span className="break-anywhere text-sm font-semibold text-ink" dir="ltr">
                        {period.startTime} - {period.endTime}
                      </span>
                      {period.isPaused && (
                        <div className="mt-0.5">
                          <Badge tone="amber">موقوفة / استراحة</Badge>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => togglePausePeriod(period.periodNumber)}
                      title={period.isPaused ? 'تفعيل الفترة' : 'تعليق الفترة كاستراحة'}
                      aria-label={period.isPaused ? 'تفعيل الفترة' : 'تعليق الفترة كاستراحة'}
                      className={cn(
                        'flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors',
                        period.isPaused
                          ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500 hover:text-[#111113]'
                          : 'bg-elevated-hover text-amber-300 hover:bg-amber-400 hover:text-[#111113]'
                      )}
                    >
                      {period.isPaused ? (
                        <PlayCircle className="w-4 h-4" />
                      ) : (
                        <PauseCircle className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => removePeriod(period.periodNumber)}
                      disabled={periods.length <= 1}
                      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-elevated-hover text-ink-muted transition-colors hover:bg-rose-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                      aria-label="حذف الفترة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 border-t border-white/[0.06] pt-3 xs:grid-cols-3">
              <input
                type="text"
                dir="ltr"
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
                placeholder="14:00"
                aria-label="بداية الفترة"
                className="h-11 rounded-full bg-input px-4 text-sm text-ink ring-1 ring-white/[0.08] placeholder-[#4e4e54] focus:outline-none focus:ring-accent-hover/70"
              />
              <input
                type="text"
                dir="ltr"
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
                placeholder="15:40"
                aria-label="نهاية الفترة"
                className="h-11 rounded-full bg-input px-4 text-sm text-ink ring-1 ring-white/[0.08] placeholder-[#4e4e54] focus:outline-none focus:ring-accent-hover/70"
              />
              <Button variant="secondary" onClick={addPeriod} className="w-full">
                <Plus className="w-4 h-4" />
                <span>إضافة فترة</span>
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
};

export default function AdminSettingsPage() {
  const { data: settingsRes, isLoading } = useQuery({
    queryKey: queryKeys.settings,
    queryFn: async () => (await api.get('/settings')).data,
  });

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-ink-muted">جاري تحميل إعدادات النظام...</div>;
  }

  return <SettingsForm key={settingsRes?.data?.updatedAt || 'default'} initial={settingsRes?.data} />;
}
