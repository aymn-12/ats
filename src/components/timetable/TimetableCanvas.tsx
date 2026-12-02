'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  Plus,
  Trash2,
  Pencil,
  PauseCircle,
  PlayCircle,
  Coffee,
  GripVertical,
  ArrowRightLeft,
  MapPin,
  AlertCircle,
  CheckCircle2,
  MoreHorizontal,
} from 'lucide-react';
import {
  DAYS_AR,
  PeriodConfig,
  matchesPeriodSlot,
  getCourseTypeLabelAr,
  cn,
} from '@/lib/utils';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';
import { MtuLogo } from '@/components/ui/MtuLogo';

export interface PopulatedSlot {
  _id: string;
  course: { _id: string; name: string; code: string; type: 'THEORY' | 'PRACTICAL' | 'ACTIVITY' };
  stage: {
    _id: string;
    name: string;
    stageNumber: number;
    section?: string;
    branch?: string;
    shift?: string;
  };
  doctor: { _id: string; fullName: string; email?: string };
  room: { _id: string; roomNumber: string; roomType: 'LECTURE_HALL' | 'LAB'; capacity: number };
  dayOfWeek: number;
  timeSlot: string;
  type: 'THEORY' | 'PRACTICAL' | 'ACTIVITY';
  status: 'ACTIVE' | 'CANCELLED' | 'RESCHEDULED';
}

interface TimetableCanvasProps {
  department: string;
  branch?: string;
  academicYear: string;
  semesterLabel: string;
  stageLabel: string;
  sectionLabel: string;
  shiftLabel: string;
  effectiveFrom?: string;
  activeDays: number[];
  periods: PeriodConfig[];
  slots: PopulatedSlot[];
  allTimetableSlots?: PopulatedSlot[];
  movingDoctorAvailability?: Array<{ dayOfWeek: number; timeSlot: string; isAvailable: boolean }>;
  onMovingDoctorChange?: (doctorId: string | null) => void;
  editable?: boolean;
  onAddCell?: (dayOfWeek: number, period: PeriodConfig) => void;
  onMoveSlot?: (
    slot: PopulatedSlot,
    targetDay: number,
    targetTimeSlot: string,
    targetRoomId: string
  ) => void;
  onEditRoom?: (slot: PopulatedSlot) => void;
  onDeleteSlot?: (slotId: string) => void;
  onTogglePausePeriod?: (periodNumber: number) => void;
  onEditPeriod?: (period: PeriodConfig) => void;
  onDeletePeriod?: (periodNumber: number) => void;
}

/**
 * شبكة الجدول التفاعلية وفق معيار /motion-graphic-ui:
 * - مساحات هادئة وبطاقات مرنة خالية من الأقفاص السوداء على الشاشة.
 * - أزرار دائرية عائمة للتعديل/النقل/الحذف وإيقاف الفترات بنوابض Spring.
 * - تدعم السحب والإفلات + النقل بالنقر للهواتف + نسخة طباعة رسمية نظيفة.
 */
export const TimetableCanvas: React.FC<TimetableCanvasProps> = ({
  department,
  branch,
  academicYear,
  semesterLabel,
  stageLabel,
  sectionLabel,
  shiftLabel,
  effectiveFrom,
  activeDays,
  periods,
  slots,
  allTimetableSlots,
  movingDoctorAvailability,
  onMovingDoctorChange,
  editable = false,
  onAddCell,
  onMoveSlot,
  onEditRoom,
  onDeleteSlot,
  onTogglePausePeriod,
  onEditPeriod,
  onDeletePeriod,
}) => {
  const prefersReduced = useReducedMotion();
  const [tapMoveSlot, setTapMoveSlot] = useState<PopulatedSlot | null>(null);
  const [touchActionsSlotId, setTouchActionsSlotId] = useState<string | null>(null);
  const [dragOverCell, setDragOverCell] = useState<{ day: number; periodNum: number } | null>(null);
  const [pointerDrag, setPointerDrag] = useState<{
    slot: PopulatedSlot;
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
    offsetX: number;
    offsetY: number;
    width: number;
    active: boolean;
  } | null>(null);

  const dragMetaRef = useRef<{
    slot: PopulatedSlot;
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);

  const isDraggingCard = Boolean(pointerDrag);
  const activeMoveSlot = (pointerDrag?.active ? pointerDrag.slot : null) || tapMoveSlot;

  const updateTapMoveSlot = (slot: PopulatedSlot | null) => {
    setTapMoveSlot(slot);
    onMovingDoctorChange?.(slot?.doctor?._id || null);
  };

  useEffect(() => {
    if (!isDraggingCard) return;

    const handlePointerMove = (e: PointerEvent) => {
      const cur = dragMetaRef.current;
      if (!cur) return;

      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const isNowActive = cur.active || dist > 6;

      if (isNowActive && !cur.active) {
        cur.active = true;
        onMovingDoctorChange?.(cur.slot.doctor?._id || null);
      }

      setPointerDrag((prev) =>
        prev
          ? {
              ...prev,
              currentX: e.clientX,
              currentY: e.clientY,
              active: isNowActive,
            }
          : null
      );

      if (isNowActive) {
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop-day]');
        if (target) {
          const dayAttr = Number(target.getAttribute('data-drop-day'));
          const periodAttr = Number(target.getAttribute('data-drop-period'));
          if (!Number.isNaN(dayAttr) && !Number.isNaN(periodAttr)) {
            setDragOverCell({ day: dayAttr, periodNum: periodAttr });
            return;
          }
        }
        setDragOverCell(null);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const cur = dragMetaRef.current;
      if (cur?.active && onMoveSlot) {
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop-day]');
        if (target) {
          const dayAttr = Number(target.getAttribute('data-drop-day'));
          const periodAttr = Number(target.getAttribute('data-drop-period'));
          const targetPeriod = periods.find((p) => p.periodNumber === periodAttr);
          if (targetPeriod && !targetPeriod.isPaused) {
            onMoveSlot(
              cur.slot,
              dayAttr,
              `${targetPeriod.startTime}-${targetPeriod.endTime}`,
              cur.slot.room._id
            );
          }
        }
      }
      dragMetaRef.current = null;
      setPointerDrag(null);
      setDragOverCell(null);
      onMovingDoctorChange?.(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDraggingCard, onMoveSlot, onMovingDoctorChange, periods]);

  const getCellConflict = (
    day: number,
    period: PeriodConfig
  ): { label: string; detail?: string } | null => {
    if (!activeMoveSlot) return null;
    if (
      activeMoveSlot.dayOfWeek === day &&
      matchesPeriodSlot(activeMoveSlot.timeSlot, period)
    ) {
      return null;
    }

    const pool = (allTimetableSlots || slots).filter(
      (s) => s._id !== activeMoveSlot._id && s.status !== 'CANCELLED'
    );

    const stageClash = pool.find(
      (s) =>
        s.stage?._id === activeMoveSlot.stage?._id &&
        s.dayOfWeek === day &&
        matchesPeriodSlot(s.timeSlot, period)
    );
    if (stageClash) {
      return {
        label: 'الشعبة مشغولة',
        detail: stageClash.course?.name || 'مادة أخرى',
      };
    }

    const doctorClash = pool.find(
      (s) =>
        s.doctor?._id === activeMoveSlot.doctor?._id &&
        s.dayOfWeek === day &&
        matchesPeriodSlot(s.timeSlot, period)
    );
    if (doctorClash) {
      return {
        label: 'الأستاذ مشغول',
        detail: `${doctorClash.stage?.name || ''} • ${doctorClash.stage?.section || ''}`.trim(),
      };
    }

    const roomClash = pool.find(
      (s) =>
        s.room?._id === activeMoveSlot.room?._id &&
        s.dayOfWeek === day &&
        matchesPeriodSlot(s.timeSlot, period)
    );
    if (roomClash) {
      return {
        label: `القاعة ${activeMoveSlot.room?.roomNumber || ''} محجوزة`,
        detail: `${roomClash.stage?.name || ''} • ${roomClash.stage?.section || ''}`.trim(),
      };
    }

    if (movingDoctorAvailability?.length) {
      const unavail = movingDoctorAvailability.find(
        (item) =>
          item.isAvailable === false &&
          item.dayOfWeek === day &&
          matchesPeriodSlot(item.timeSlot, period)
      );
      if (unavail) {
        return {
          label: 'الأستاذ معتذر',
          detail: 'حسب تفرغ الأستاذ',
        };
      }
    }

    return null;
  };

  const findSlot = (day: number, period: PeriodConfig) =>
    slots.find(
      (s) =>
        s.dayOfWeek === day &&
        s.status !== 'CANCELLED' &&
        matchesPeriodSlot(s.timeSlot, period)
    );

  const handleEmptyCellClick = (day: number, period: PeriodConfig) => {
    if (!editable || period.isPaused) return;
    if (tapMoveSlot && onMoveSlot) {
      onMoveSlot(tapMoveSlot, day, `${period.startTime}-${period.endTime}`, tapMoveSlot.room._id);
      updateTapMoveSlot(null);
      return;
    }
    onAddCell?.(day, period);
  };

  return (
    <>
      {/* ─── العرض التفاعلي النظيف للشاشة (/motion-graphic-ui) ─── */}
      <div className="overflow-hidden rounded-2xl bg-surface ring-1 ring-white/[0.06] shadow-[0_12px_40px_rgba(0,0,0,0.45)] sm:rounded-3xl print:hidden">
        {/* الترويسة السياقية للجدول */}
        <div className="flex flex-col gap-3 border-b border-white/[0.06] bg-surface-alt/80 px-4 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-white/20">
              <MtuLogo size={30} />
            </div>
            <div className="min-w-0">
              <p className="break-anywhere text-xs font-bold text-ink">
                {department}
                {branch ? ` — ${branch}` : ''}
              </p>
              <p className="mt-0.5 break-anywhere text-xs leading-relaxed text-ink-muted">
                {stageLabel} • {sectionLabel} • {shiftLabel} • {semesterLabel} ({academicYear})
              </p>
            </div>
          </div>

          {effectiveFrom && (
            <span className="self-start whitespace-nowrap rounded-full bg-elevated px-3.5 py-1.5 text-xs font-semibold text-[#d4d4d8] ring-1 ring-white/[0.08]">
              اعتباراً من {effectiveFrom}
            </span>
          )}
        </div>

        {/* شريط وضع النقل السريع بالنقر */}
        {editable && tapMoveSlot && (
          <div className="flex flex-col gap-2 border-b border-white/[0.08] bg-elevated px-4 py-2.5 text-xs text-ink xs:flex-row xs:items-center xs:justify-between xs:gap-3 sm:px-5 sm:text-sm">
            <span className="break-anywhere">
              جاري نقل <strong>{tapMoveSlot.course?.name}</strong> — انقر على أي فترة فارغة غير موقوفة لنقلها فوراً
            </span>
            <button
              type="button"
              onClick={() => updateTapMoveSlot(null)}
              className="min-h-11 shrink-0 cursor-pointer rounded-full bg-accent px-4 text-xs font-bold text-white shadow-[0_4px_16px_rgba(79,70,229,0.38)] hover:bg-accent-hover"
            >
              إلغاء النقل
            </button>
          </div>
        )}

        {/* الجدول التفاعلي الخالي من التكدس */}
        <div
          className="table-scroll"
          role="region"
          aria-label="مصفوفة الجدول الأسبوعي"
          tabIndex={0}
        >
          <table className="w-full min-w-[960px] table-fixed border-collapse lg:min-w-[820px]">
            <thead>
              <tr className="border-b border-white/[0.06] bg-surface-alt/90">
                <th className="sticky start-0 z-20 w-20 bg-surface-alt px-2.5 py-2.5 text-start text-xs font-bold text-ink-muted">
                  اليوم
                </th>
                {periods.map((period) => {
                  const isPaused = Boolean(period.isPaused);
                  return (
                    <th
                      key={period.periodNumber}
                      className={cn(
                        'reveal-group px-2 py-2.5 text-center align-top transition-colors',
                        isPaused && 'bg-amber-500/[0.06]'
                      )}
                    >
                      <div className="relative flex items-center justify-center gap-1.5">
                        <div className="flex min-w-0 items-center gap-1">
                          <span className="whitespace-nowrap text-[11px] font-bold text-ink" dir="ltr">
                            {period.headerTime}
                          </span>
                          {isPaused && (
                            <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 ring-1 ring-amber-400/25">
                              استراحة
                            </span>
                          )}
                        </div>

                        {editable && (
                          <div className="reveal-target absolute -top-0.5 end-0 flex items-center gap-0.5 rounded-full bg-surface-alt/95 p-0.5 ring-1 ring-white/10 transition-opacity max-md:static max-md:mt-1 max-md:justify-center max-md:bg-transparent max-md:p-0 max-md:ring-0">
                            {onTogglePausePeriod && (
                              <motion.button
                                type="button"
                                whileHover={prefersReduced ? undefined : { scale: 1.08 }}
                                whileTap={prefersReduced ? undefined : { scale: 0.9 }}
                                transition={
                                  prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB
                                }
                                onClick={() => onTogglePausePeriod(period.periodNumber)}
                                title={isPaused ? 'تفعيل الفترة' : 'تحويل إلى استراحة'}
                                aria-label={isPaused ? 'تفعيل الفترة' : 'تحويل إلى استراحة'}
                                className={cn(
                                  'flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors md:h-6 md:w-6',
                                  isPaused
                                    ? 'bg-emerald-500 text-[#111113]'
                                    : 'bg-elevated-hover text-ink-muted hover:bg-amber-400 hover:text-[#111113]'
                                )}
                              >
                                {isPaused ? (
                                  <PlayCircle className="h-3.5 w-3.5 md:h-3 md:w-3" />
                                ) : (
                                  <PauseCircle className="h-3.5 w-3.5 md:h-3 md:w-3" />
                                )}
                              </motion.button>
                            )}
                            {onEditPeriod && (
                              <motion.button
                                type="button"
                                whileHover={prefersReduced ? undefined : { scale: 1.08 }}
                                whileTap={prefersReduced ? undefined : { scale: 0.9 }}
                                transition={
                                  prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB
                                }
                                onClick={() => onEditPeriod(period)}
                                title="تعديل التوقيت"
                                aria-label="تعديل التوقيت"
                                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-elevated-hover text-[#d4d4d8] transition-colors hover:bg-accent hover:text-white md:h-6 md:w-6"
                              >
                                <Pencil className="h-3 w-3 md:h-2.5 md:w-2.5" />
                              </motion.button>
                            )}
                            {onDeletePeriod && (
                              <motion.button
                                type="button"
                                whileHover={prefersReduced ? undefined : { scale: 1.08 }}
                                whileTap={prefersReduced ? undefined : { scale: 0.9 }}
                                transition={
                                  prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB
                                }
                                onClick={() => onDeletePeriod(period.periodNumber)}
                                title="حذف العامود"
                                aria-label="حذف العامود"
                                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-elevated-hover text-[#d4d4d8] transition-colors hover:bg-rose-500 hover:text-white md:h-6 md:w-6"
                              >
                                <Trash2 className="h-3 w-3 md:h-2.5 md:w-2.5" />
                              </motion.button>
                            )}
                          </div>
                        )}
                      </div>

                      {period.subHours?.length > 0 && (
                        <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-[10px] font-medium text-ink-muted">
                          {period.subHours.map((sh, idx) => (
                            <span key={idx} className="break-anywhere">
                              {sh.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.05]">
              {activeDays.map((day) => (
                <tr key={day} className="align-stretch">
                  <td className="sticky start-0 z-10 bg-surface px-2.5 py-2.5 align-middle text-xs font-bold text-ink">
                    {DAYS_AR[day] || ''}
                  </td>

                  {periods.map((period) => {
                    const entry = findSlot(day, period);
                    const isPaused = Boolean(period.isPaused);
                    const isHoverTarget =
                      dragOverCell?.day === day && dragOverCell?.periodNum === period.periodNumber;

                    if (isPaused) {
                      return (
                        <td
                          key={`${day}_${period.periodNumber}`}
                          className="p-1.5 align-middle bg-amber-500/[0.04]"
                        >
                          <div className="h-[78px] rounded-xl border border-dashed border-amber-400/25 bg-amber-500/[0.06] flex flex-col items-center justify-center gap-0.5 text-amber-300 select-none">
                            <Coffee className="w-3.5 h-3.5 text-amber-300" />
                            <span className="text-[11px] font-bold">استراحة</span>
                            <span dir="ltr" className="text-[10px] font-mono text-amber-200/80">
                              {period.headerTime}
                            </span>
                          </div>
                        </td>
                      );
                    }

                    if (!entry) {
                      const conflict = editable && activeMoveSlot ? getCellConflict(day, period) : null;
                      return (
                        <td
                          key={`${day}_${period.periodNumber}`}
                          data-drop-day={day}
                          data-drop-period={period.periodNumber}
                          onClick={() => handleEmptyCellClick(day, period)}
                          className="p-1.5 align-middle"
                        >
                          <div
                            title={conflict ? `${conflict.label}: ${conflict.detail || ''}` : undefined}
                            className={cn(
                              'reveal-group flex h-[78px] items-center justify-center rounded-xl border border-dashed px-2 transition-all',
                              !activeMoveSlot &&
                                (editable
                                  ? 'border-white/[0.08] hover:border-white/25 hover:bg-row-hover cursor-pointer'
                                  : 'border-transparent'),
                              activeMoveSlot &&
                                conflict &&
                                (isHoverTarget
                                  ? 'border-rose-400/75 bg-rose-500/[0.16] ring-2 ring-rose-400/45 cursor-not-allowed'
                                  : 'border-rose-400/30 bg-rose-500/[0.06] cursor-not-allowed'),
                              activeMoveSlot &&
                                !conflict &&
                                (isHoverTarget
                                  ? 'border-emerald-400/75 bg-emerald-500/[0.16] ring-2 ring-emerald-400/45 cursor-pointer'
                                  : 'border-emerald-400/30 bg-emerald-500/[0.06] cursor-pointer')
                            )}
                          >
                            {activeMoveSlot ? (
                              conflict ? (
                                <div className="flex flex-col items-center justify-center text-center gap-0.5 max-w-full">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 ring-1 ring-rose-400/35 text-rose-200 text-[10px] font-bold">
                                    <AlertCircle className="w-3 h-3 text-rose-300 shrink-0" />
                                    <span>{conflict.label}</span>
                                  </span>
                                  {conflict.detail && (
                                    <span className="text-[10px] text-rose-200/90 font-medium leading-tight line-clamp-2">
                                      {conflict.detail}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span
                                  className={cn(
                                    'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition-all',
                                    isHoverTarget
                                      ? 'bg-accent text-white shadow-sm'
                                      : 'bg-emerald-500/20 ring-1 ring-emerald-400/35 text-emerald-200'
                                  )}
                                >
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  <span>{isHoverTarget ? 'نقل إلى هنا' : 'متاح'}</span>
                                </span>
                              )
                            ) : editable ? (
                              <span className="reveal-target inline-flex items-center gap-1 rounded-full bg-elevated px-2.5 py-1 text-[11px] font-bold text-ink ring-1 ring-white/[0.08] transition-all">
                                <Plus className="w-3 h-3" />
                                <span>إضافة</span>
                              </span>
                            ) : (
                              <span className="text-[#4e4e54] text-xs">—</span>
                            )}
                          </div>
                        </td>
                      );
                    }

                    const isSelectedMove = tapMoveSlot?._id === entry._id;
                    const isBeingDragged = Boolean(pointerDrag?.active && pointerDrag.slot._id === entry._id);
                    const isOccupiedHoverConflict = Boolean(
                      isHoverTarget && pointerDrag?.active && pointerDrag.slot._id !== entry._id
                    );

                    return (
                      <td
                        key={`${day}_${period.periodNumber}`}
                        data-drop-day={day}
                        data-drop-period={period.periodNumber}
                        className="p-1.5 align-middle"
                      >
                        <motion.div
                          layout={!prefersReduced && !pointerDrag?.active}
                          transition={
                            prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.STAGE
                          }
                          onPointerDown={(e) => {
                            if (!editable || e.pointerType !== 'mouse' || e.button !== 0) return;
                            if ((e.target as HTMLElement).closest('button')) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            dragMetaRef.current = {
                              slot: entry,
                              startX: e.clientX,
                              startY: e.clientY,
                              active: false,
                            };
                            setPointerDrag({
                              slot: entry,
                              startX: e.clientX,
                              startY: e.clientY,
                              currentX: e.clientX,
                              currentY: e.clientY,
                              offsetX: e.clientX - rect.left,
                              offsetY: e.clientY - rect.top,
                              width: rect.width,
                              active: false,
                            });
                          }}
                          className={cn(
                            'reveal-group group/card relative flex min-h-[78px] select-none flex-col justify-between gap-1.5 rounded-xl bg-row-hover py-2 pe-2.5 ps-3.5 text-start ring-1 ring-white/[0.07] transition-all hover:bg-[#222227]',
                            editable && 'cursor-grab active:cursor-grabbing',
                            isSelectedMove && 'bg-[#26262b] ring-2 ring-white',
                            isBeingDragged && 'scale-[0.97] border border-dashed border-white/25 opacity-30',
                            isOccupiedHoverConflict && 'bg-rose-500/[0.10] ring-2 ring-rose-400/75'
                          )}
                          onClick={() => setTouchActionsSlotId(null)}
                        >
                          {isOccupiedHoverConflict && (
                            <span className="absolute -top-2 end-2 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold shadow-md z-20 pointer-events-none">
                              مشغولة
                            </span>
                          )}
                          <span
                            className={cn(
                              'absolute inset-y-2 start-1.5 w-[3px] rounded-full',
                              entry.type === 'PRACTICAL'
                                ? 'bg-amber-400'
                                : entry.type === 'ACTIVITY'
                                  ? 'bg-[#6e6e78]'
                                  : 'bg-white'
                            )}
                          />

                          <div className="flex min-w-0 items-start gap-1 pe-10 lg:pe-0">
                            {editable && (
                              <GripVertical className="mt-0.5 h-3 w-3 shrink-0 text-[#4e4e54] group-hover/card:text-ink-muted" />
                            )}
                            <p className="line-clamp-2 break-anywhere text-xs font-bold leading-snug text-ink">
                              {entry.course?.name}
                            </p>
                          </div>

                          {editable && (
                            <>
                              {/* زر خيارات اللمس — يظهر على الأجهزة اللمسية فقط */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTouchActionsSlotId((prev) =>
                                    prev === entry._id ? null : entry._id
                                  );
                                }}
                                aria-label="خيارات المحاضرة"
                                aria-expanded={touchActionsSlotId === entry._id}
                                className="absolute end-1 top-1 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-surface/85 text-[#d4d4d8] ring-1 ring-white/10 backdrop-blur-md lg:hidden"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </button>

                              {/* شريط إجراءات اللمس — بديل كامل عن التحويم */}
                              {touchActionsSlotId === entry._id && (
                                <div className="absolute inset-x-1 bottom-1 z-20 flex items-center justify-center gap-1 rounded-full bg-surface/95 p-1 shadow-lg ring-1 ring-white/10 backdrop-blur-md lg:hidden">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      updateTapMoveSlot(isSelectedMove ? null : entry);
                                      setTouchActionsSlotId(null);
                                    }}
                                    title="نقل إلى وقت آخر"
                                    aria-label="نقل إلى وقت آخر"
                                    className="flex h-11 w-11 items-center justify-center rounded-full bg-elevated-hover text-[#d4d4d8] transition-colors hover:bg-accent hover:text-white"
                                  >
                                    <ArrowRightLeft className="h-4 w-4" />
                                  </button>
                                  {onEditRoom && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setTouchActionsSlotId(null);
                                        onEditRoom(entry);
                                      }}
                                      title="تبديل القاعة"
                                      aria-label="تبديل القاعة"
                                      className="flex h-11 w-11 items-center justify-center rounded-full bg-elevated-hover text-[#d4d4d8] transition-colors hover:bg-accent hover:text-white"
                                    >
                                      <Pencil className="h-4 w-4" />
                                    </button>
                                  )}
                                  {onDeleteSlot && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setTouchActionsSlotId(null);
                                        onDeleteSlot(entry._id);
                                      }}
                                      title="إزالة المحاضرة"
                                      aria-label="إزالة المحاضرة"
                                      className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-500/15 text-rose-300 transition-colors hover:bg-rose-500 hover:text-white"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  )}
                                </div>
                              )}

                              {/* أدوات سطح المكتب — تظهر عند التحويم على المؤشر الدقيق */}
                              <div className="reveal-target absolute end-1.5 top-1.5 z-10 hidden items-center gap-0.5 rounded-full bg-surface/90 p-0.5 shadow-md ring-1 ring-white/10 backdrop-blur-md transition-opacity lg:flex">
                                <motion.button
                                  type="button"
                                  whileHover={prefersReduced ? undefined : { scale: 1.08 }}
                                  whileTap={prefersReduced ? undefined : { scale: 0.9 }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    updateTapMoveSlot(isSelectedMove ? null : entry);
                                  }}
                                  title="نقل إلى وقت آخر"
                                  aria-label="نقل إلى وقت آخر"
                                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-elevated-hover text-[#d4d4d8] transition-colors hover:bg-accent hover:text-white"
                                >
                                  <ArrowRightLeft className="h-3.5 w-3.5" />
                                </motion.button>
                                {onEditRoom && (
                                  <motion.button
                                    type="button"
                                    whileHover={prefersReduced ? undefined : { scale: 1.08 }}
                                    whileTap={prefersReduced ? undefined : { scale: 0.9 }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onEditRoom(entry);
                                    }}
                                    title="تبديل القاعة"
                                    aria-label="تبديل القاعة"
                                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-elevated-hover text-[#d4d4d8] transition-colors hover:bg-accent hover:text-white"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </motion.button>
                                )}
                                {onDeleteSlot && (
                                  <motion.button
                                    type="button"
                                    whileHover={prefersReduced ? undefined : { scale: 1.08 }}
                                    whileTap={prefersReduced ? undefined : { scale: 0.9 }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDeleteSlot(entry._id);
                                    }}
                                    title="إزالة المحاضرة"
                                    aria-label="إزالة المحاضرة"
                                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-rose-500/15 text-rose-300 transition-colors hover:bg-rose-500 hover:text-white"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </motion.button>
                                )}
                              </div>
                            </>
                          )}

                          <p
                            className="truncate text-[11px] font-medium text-ink-muted"
                            title={entry.doctor?.fullName}
                          >
                            {entry.doctor?.fullName}
                          </p>

                          <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-white/[0.06] text-[10px]">
                            <span
                              className="inline-flex items-center gap-1 font-bold text-ink truncate"
                              dir="auto"
                            >
                              <MapPin className="w-2.5 h-2.5 text-ink-muted shrink-0" />
                              <span className="truncate">{entry.room?.roomNumber}</span>
                            </span>
                            <span
                              className={cn(
                                'px-1.5 py-0.5 rounded-full font-semibold shrink-0',
                                entry.type === 'PRACTICAL'
                                  ? 'bg-amber-500/15 ring-1 ring-amber-400/20 text-amber-300'
                                  : entry.type === 'ACTIVITY'
                                    ? 'bg-[#27272c] ring-1 ring-white/[0.08] text-[#d4d4d8]'
                                    : 'bg-sky-500/15 ring-1 ring-sky-400/20 text-sky-300'
                              )}
                            >
                              {getCourseTypeLabelAr(entry.type)}
                            </span>
                          </div>
                        </motion.div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─── نسخة البطاقة المرفوعة أثناء السحب الحقيقي (/motion-graphic-ui) ─── */}
      {typeof document !== 'undefined' &&
        pointerDrag?.active &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              left: pointerDrag.currentX - pointerDrag.offsetX,
              top: pointerDrag.currentY - pointerDrag.offsetY,
              width: pointerDrag.width,
              zIndex: 90,
            }}
            className="pointer-events-none select-none"
          >
            <div className="relative min-h-[78px] rounded-xl ring-2 ring-white/50 bg-[#222227] ps-3.5 pe-2.5 py-2 flex flex-col justify-between gap-1.5 text-start shadow-[0_24px_60px_rgba(0,0,0,0.75)] scale-[1.04] rotate-[-0.75deg]">
              <span
                className={cn(
                  'absolute inset-y-2 start-1.5 w-[3px] rounded-full',
                  pointerDrag.slot.type === 'PRACTICAL'
                    ? 'bg-amber-400'
                    : pointerDrag.slot.type === 'ACTIVITY'
                      ? 'bg-[#6e6e78]'
                      : 'bg-white'
                )}
              />
              <div className="flex items-start gap-1 min-w-0">
                <GripVertical className="w-3 h-3 text-ink-muted shrink-0 mt-0.5" />
                <p className="text-xs font-bold text-ink leading-snug line-clamp-2">
                  {pointerDrag.slot.course?.name}
                </p>
              </div>
              <p className="text-[11px] font-medium text-ink-muted truncate">
                {pointerDrag.slot.doctor?.fullName}
              </p>
              <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-white/[0.06] text-[10px]">
                <span className="inline-flex items-center gap-1 font-bold text-ink truncate" dir="auto">
                  <MapPin className="w-2.5 h-2.5 text-ink-muted shrink-0" />
                  <span className="truncate">{pointerDrag.slot.room?.roomNumber}</span>
                </span>
                <span
                  className={cn(
                    'px-1.5 py-0.5 rounded-full font-semibold shrink-0',
                    pointerDrag.slot.type === 'PRACTICAL'
                      ? 'bg-amber-500/15 ring-1 ring-amber-400/20 text-amber-300'
                      : pointerDrag.slot.type === 'ACTIVITY'
                        ? 'bg-[#27272c] ring-1 ring-white/[0.08] text-[#d4d4d8]'
                        : 'bg-sky-500/15 ring-1 ring-sky-400/20 text-sky-300'
                  )}
                >
                  {getCourseTypeLabelAr(pointerDrag.slot.type)}
                </span>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ─── نسخة الطباعة الرسمية الصافية (تظهر عند Print فقط، ورقة A4 أفقية واحدة) ─── */}
      {(() => {
        const hasMultiSubHours = periods.some((p) => (p.subHours?.length || 0) > 1);
        return (
          <div className="hidden print:block bg-white text-black p-0">
            <div className="text-center border-b-2 border-black pb-2 mb-2.5">
              <div className="flex items-center justify-between px-2">
                <MtuLogo size={46} />
                <div className="leading-snug">
                  <p className="text-[11px] font-bold">الجامعة التقنية الوسطى • {department}</p>
                  {branch && <p className="text-[11px]">{branch}</p>}
                  <h2 className="text-sm font-bold mt-0.5">
                    جدول المحاضرات الأسبوعي • {stageLabel} ({sectionLabel}) • {shiftLabel}
                  </h2>
                  <p className="text-[11px] mt-0.5">
                    <span dir="ltr" className="inline-block">{semesterLabel}</span> — العام الدراسي{' '}
                    <span dir="ltr" className="inline-block">{academicYear}</span>
                    {effectiveFrom ? (
                      <>
                        {' '}
                        • اعتباراً من <span dir="ltr" className="inline-block">{effectiveFrom}</span>
                      </>
                    ) : null}
                  </p>
                </div>
                <div className="w-[46px]" />
              </div>
            </div>

            <table className="w-full table-fixed border-collapse text-center text-[11px] leading-tight">
              <thead>
                <tr>
                  <th
                    rowSpan={hasMultiSubHours ? 2 : 1}
                    className="w-16 border border-black px-1.5 py-2 bg-slate-100 font-bold"
                  >
                    اليوم
                  </th>
                  {periods.map((p) => {
                    const subLen = Math.max(1, p.subHours?.length || 1);
                    return (
                      <th
                        key={p.periodNumber}
                        colSpan={hasMultiSubHours ? subLen : 1}
                        className="border border-black px-1.5 py-1.5 bg-slate-100"
                      >
                        <div dir="ltr" className="font-bold whitespace-nowrap">
                          {p.headerTime}
                        </div>
                        {p.isPaused ? (
                          <div className="text-[10px] font-semibold">(استراحة)</div>
                        ) : !hasMultiSubHours && p.subHours?.[0]?.label ? (
                          <div className="text-[10px] font-medium mt-0.5">{p.subHours[0].label}</div>
                        ) : null}
                      </th>
                    );
                  })}
                </tr>
                {hasMultiSubHours && (
                  <tr>
                    {periods.map((p) => {
                      const subs =
                        p.subHours && p.subHours.length > 0
                          ? p.subHours
                          : [{ label: `الحصة ${p.periodNumber}` }];
                      return subs.map((sub, idx) => (
                        <th
                          key={`${p.periodNumber}-sub-${idx}`}
                          className="border border-black px-1 py-1 text-[10px] font-semibold bg-slate-50"
                        >
                          {sub.label}
                        </th>
                      ));
                    })}
                  </tr>
                )}
              </thead>
              <tbody>
                {activeDays.map((day) => (
                  <tr key={`print-${day}`}>
                    <td className="border border-black px-1.5 py-2 font-bold bg-slate-50">
                      {DAYS_AR[day]}
                    </td>
                    {periods.map((p) => {
                      const subLen = Math.max(1, p.subHours?.length || 1);
                      const slot = findSlot(day, p);
                      return (
                        <td
                          key={`print-${day}-${p.periodNumber}`}
                          colSpan={hasMultiSubHours ? subLen : 1}
                          className="border border-black px-1.5 py-2 align-middle"
                        >
                          {p.isPaused ? (
                            <span className="font-semibold">استراحة</span>
                          ) : slot ? (
                            <div className="space-y-0.5">
                              <p className="font-bold leading-snug">{slot.course?.name}</p>
                              <p className="text-[10px]">{slot.doctor?.fullName}</p>
                              <p className="text-[10px] font-semibold">
                                <span dir="auto">{slot.room?.roomNumber}</span> • ({getCourseTypeLabelAr(slot.type)})
                              </p>
                            </div>
                          ) : (
                            <span>—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })()}
    </>
  );
};
