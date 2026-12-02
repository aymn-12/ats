'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Printer, Clock, MapPin, Users, Coffee } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/store/useAuthStore';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { MtuLogo } from '@/components/ui/MtuLogo';
import {
  DAYS_AR,
  DEFAULT_PERIODS,
  PeriodConfig,
  matchesPeriodSlot,
  formatTimeRangeAr,
  getCourseTypeLabelAr,
  cn,
} from '@/lib/utils';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';
import { useTodayWeekday } from '@/hooks/useTodayWeekday';

interface MyScheduleSlot {
  _id: string;
  department?: string;
  branch?: string;
  academicYear?: string;
  semester?: string;
  dayOfWeek: number;
  timeSlot: string;
  type: 'THEORY' | 'PRACTICAL' | 'ACTIVITY';
  status: string;
  course?: { _id: string; name: string; code: string; type: string };
  room?: { _id: string; roomNumber: string; building: string; roomType: string };
  stage?: { _id: string; name: string; stageNumber: number; section?: string; shift?: string };
}

export default function DoctorMySchedulePage() {
  const { user, isHydrated } = useAuthStore();
  const prefersReduced = useReducedMotion();
  const todayJs = useTodayWeekday();
  const [viewMode, setViewMode] = useState<'cards' | 'printTable'>('cards');
  const [dayFilter, setDayFilter] = useState<'ALL' | 'TODAY'>('ALL');

  const { data: settingsRes } = useQuery({
    queryKey: queryKeys.settings,
    queryFn: async () => (await api.get('/settings')).data,
  });

  const { data: schedRes, isLoading } = useQuery({
    queryKey: queryKeys.mySchedule,
    queryFn: async () => (await api.get('/doctors/my-schedule')).data,
  });

  const slots: MyScheduleSlot[] = (schedRes?.data || []).filter(
    (s: MyScheduleSlot) => s.status !== 'CANCELLED'
  );

  const periods: PeriodConfig[] =
    settingsRes?.data?.periods?.length > 0 ? settingsRes.data.periods : DEFAULT_PERIODS;
  const activeDays: number[] =
    settingsRes?.data?.workingDays?.length > 0
      ? settingsRes.data.workingDays
      : [0, 1, 2, 3, 4];

  const daysToDisplay =
    dayFilter === 'TODAY' && activeDays.includes(todayJs) ? [todayJs] : activeDays;

  const findSlotForPeriod = (day: number, period: PeriodConfig) =>
    slots.find((s) => s.dayOfWeek === day && matchesPeriodSlot(s.timeSlot, period));

  return (
    <div>
      <PageHeader
        title="جدولي الأسبوعي"
        subtitle="عرض مخصّص ومرتّب لمحاضراتك متزامن مع هيكل الفترات الزمنية المعتمد"
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <Tabs
              variant="capsule"
              layoutGroupId="doctor-schedule-view-mode"
              activeId={viewMode}
              onChange={(id) => setViewMode(id as 'cards' | 'printTable')}
              items={[
                { id: 'cards', label: 'بطاقات الأيام' },
                { id: 'printTable', label: 'الشبكة الكاملة' },
              ]}
            />
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              <span>طباعة / حفظ</span>
            </Button>
          </div>
        }
      />

      {viewMode === 'cards' && (
        <div className="mb-5 flex items-center gap-2 print:hidden">
          <Tabs
            layoutGroupId="doctor-schedule-day-filter"
            activeId={dayFilter}
            onChange={(id) => setDayFilter(id as 'ALL' | 'TODAY')}
            items={[
              { id: 'ALL', label: 'كل أيام الأسبوع', count: slots.length },
              {
                id: 'TODAY',
                label: 'محاضرات اليوم فقط',
                count: slots.filter((s) => s.dayOfWeek === todayJs).length,
              },
            ]}
          />
        </div>
      )}

      {isLoading ? (
        <Card className="p-12 text-center text-sm text-ink-muted">جاري تحميل جدولك الأسبوعي...</Card>
      ) : slots.length === 0 ? (
        <Card className="p-12 text-center space-y-2">
          <p className="text-base font-bold text-ink">لا يوجد جدول منشور مسجل لك حالياً</p>
          <p className="text-sm text-ink-muted">
            ستظهر محاضراتك هنا فور اعتماد ونشر الجدول الرسمي من قبل مقرّر القسم.
          </p>
        </Card>
      ) : (
        <>
          {viewMode === 'cards' && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 print:hidden">
              {daysToDisplay.map((day, idx) => {
                const daySlots = slots
                  .filter((s) => s.dayOfWeek === day)
                  .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));

                const isToday = day === todayJs;

                return (
                  <motion.div
                    key={day}
                    initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      prefersReduced
                        ? INSTANT_TRANSITION
                        : { ...MOTION_GRAPHIC_SPRINGS.STAGE, delay: idx * 0.04 }
                    }
                    className={cn(
                      'bg-surface rounded-3xl overflow-hidden flex flex-col shadow-[0_12px_36px_rgba(0,0,0,0.35)]',
                      isToday ? 'ring-2 ring-white/40' : 'ring-1 ring-white/[0.06]'
                    )}
                  >
                    <div
                      className={cn(
                        'px-5 py-3.5 border-b flex items-center justify-between',
                        isToday
                          ? 'bg-elevated text-white border-white/[0.08]'
                          : 'bg-surface-alt/80 text-ink border-white/[0.06]'
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">{DAYS_AR[day]}</span>
                        {isToday && (
                          <span className="text-[10px] font-bold bg-accent text-white px-2.5 py-0.5 rounded-full">
                            اليوم
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-semibold tabular-nums text-ink-muted">
                        {daySlots.length} {daySlots.length === 1 ? 'محاضرة' : 'محاضرات'}
                      </span>
                    </div>

                    <div className="p-4 space-y-3 flex-1">
                      {daySlots.length === 0 ? (
                        <p className="py-8 text-center text-xs text-[#4e4e54] font-medium">
                          لا توجد محاضرات في هذا اليوم
                        </p>
                      ) : (
                        daySlots.map((slot) => (
                          <div
                            key={slot._id}
                            className={cn(
                              'rounded-2xl ring-1 ring-white/[0.06] border-s-4 p-3.5 space-y-2 bg-input',
                              slot.type === 'PRACTICAL'
                                ? 'border-s-amber-400'
                                : slot.type === 'ACTIVITY'
                                  ? 'border-s-[#6e6e78]'
                                  : 'border-s-white'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-bold text-ink leading-snug">
                                {slot.course?.name}
                              </p>
                              <Badge tone={slot.type === 'PRACTICAL' ? 'amber' : 'blue'}>
                                {getCourseTypeLabelAr(slot.type)}
                              </Badge>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted font-medium">
                              <span className="flex items-center gap-1 text-white font-bold" dir="ltr">
                                <Clock className="w-3.5 h-3.5 text-ink-muted" />
                                {formatTimeRangeAr(slot.timeSlot)}
                              </span>
                              <span className="flex items-center gap-1" dir="auto">
                                <MapPin className="w-3.5 h-3.5 text-ink-muted" />
                                <strong className="text-ink">{slot.room?.roomNumber}</strong>
                              </span>
                              <span className="flex items-center gap-1">
                                <Users className="w-3.5 h-3.5 text-ink-muted" />
                                {slot.stage?.name} ({slot.stage?.section || '1'})
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* الشبكة الأسبوعية: تظهر دائماً عند الطباعة حتى لو كان المستخدم على تبويب البطاقات */}
          <div
            className={cn(
              'bg-surface rounded-3xl ring-1 ring-white/[0.06] shadow-[0_12px_40px_rgba(0,0,0,0.45)] overflow-hidden print:bg-white print:text-black print:ring-0 print:border print:border-black print:rounded-none print:shadow-none',
              viewMode === 'cards' ? 'hidden print:block' : 'block'
            )}
          >
            <div className="px-6 py-4 border-b border-white/[0.06] bg-surface-alt/80 flex items-center justify-between gap-4 print:bg-white print:border-b-2 print:border-black print:px-3 print:py-2">
              <div className="w-12 h-12 rounded-full bg-white ring-1 ring-white/20 flex items-center justify-center shrink-0 print:ring-0 print:w-11 print:h-11">
                <MtuLogo size={40} />
              </div>
              <div className="text-center flex-1">
                <p className="text-xs font-bold text-[#d4d4d8] print:text-black print:text-[11px]">
                  الجامعة التقنية الوسطى • جدول التدريسي الأسبوعي
                </p>
                <h2 className="text-base font-bold text-ink mt-0.5 print:text-black print:text-sm">
                  {isHydrated ? user?.fullName : ''}
                </h2>
                {isHydrated && user?.department && (
                  <p className="text-xs text-ink-muted print:text-black print:text-[11px]">
                    {user.department}
                  </p>
                )}
              </div>
              <div className="w-12 print:w-11" />
            </div>

            <div className="w-full overflow-x-auto print:overflow-visible">
              <table className="w-full border-collapse text-center min-w-[780px] print:min-w-0 print:table-fixed print:text-[11px] print:leading-tight">
                <thead>
                  <tr className="bg-surface-alt/90 text-ink border-b border-white/[0.06] print:bg-slate-100 print:text-black print:border-black">
                    <th className="px-3 py-3 text-xs font-bold w-24 border-e border-white/[0.06] print:w-16 print:px-1.5 print:py-2 print:border-black">
                      اليوم
                    </th>
                    {periods.map((period) => (
                      <th
                        key={period.periodNumber}
                        className={cn(
                          'px-2 py-2.5 text-xs font-bold border-e border-white/[0.06] last:border-e-0 print:px-1.5 print:py-1.5 print:border-black',
                          period.isPaused && 'bg-amber-500/[0.08] text-amber-300 print:bg-slate-100 print:text-black'
                        )}
                      >
                        <span dir="ltr" className="inline-block whitespace-nowrap">
                          {period.headerTime}
                        </span>
                        {period.isPaused && <span className="block text-[10px]">(استراحة)</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05] print:divide-black">
                  {activeDays.map((day) => (
                    <tr key={day}>
                      <td className="px-3 py-4 text-xs font-bold text-ink bg-surface-alt/50 border-e border-white/[0.06] print:bg-slate-50 print:px-1.5 print:py-2 print:border-black print:text-black">
                        {DAYS_AR[day]}
                      </td>
                      {periods.map((period) => {
                        if (period.isPaused) {
                          return (
                            <td
                              key={period.periodNumber}
                              className="p-2.5 bg-amber-500/[0.05] text-amber-300 text-xs font-semibold border-e border-white/[0.06] last:border-e-0 print:bg-white print:text-black print:border-black print:p-1.5"
                            >
                              <Coffee className="w-3.5 h-3.5 mx-auto mb-0.5 print:hidden" />
                              <span>استراحة</span>
                            </td>
                          );
                        }
                        const matched = findSlotForPeriod(day, period);
                        if (!matched) {
                          return (
                            <td
                              key={period.periodNumber}
                              className="px-2 py-4 text-xs text-[#4e4e54] border-e border-white/[0.06] last:border-e-0 print:px-1.5 print:py-2 print:text-black print:border-black"
                            >
                              —
                            </td>
                          );
                        }
                        return (
                          <td
                            key={period.periodNumber}
                            className="p-2.5 text-xs border-e border-white/[0.06] last:border-e-0 print:border-black print:p-1.5 align-middle"
                          >
                            <p className="font-bold text-ink print:text-black">{matched.course?.name}</p>
                            <p className="text-[11px] text-ink-muted mt-0.5 print:text-[10px] print:text-black">
                              {matched.stage?.name} ({matched.stage?.section || '1'})
                            </p>
                            <p
                              className="text-[11px] font-bold text-white mt-0.5 print:text-[10px] print:text-black"
                              dir="auto"
                            >
                              {matched.room?.roomNumber} • ({getCourseTypeLabelAr(matched.type)})
                            </p>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
