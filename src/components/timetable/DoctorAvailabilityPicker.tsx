'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check, Ban } from 'lucide-react';
import { DAYS_AR, WORK_DAYS, formatTimeRangeAr, cn } from '@/lib/utils';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';

export interface AvailabilitySlotItem {
  dayOfWeek: number;
  timeSlot: string;
  isAvailable: boolean;
}

interface DoctorAvailabilityPickerProps {
  timeSlots: string[];
  value: AvailabilitySlotItem[];
  onChange: (next: AvailabilitySlotItem[]) => void;
  readOnly?: boolean;
}

export const DoctorAvailabilityPicker: React.FC<DoctorAvailabilityPickerProps> = ({
  timeSlots,
  value,
  onChange,
  readOnly = false,
}) => {
  const prefersReduced = useReducedMotion();

  const isSlotAvailable = (day: number, slot: string): boolean => {
    const found = value.find((v) => v.dayOfWeek === day && v.timeSlot === slot);
    return found ? found.isAvailable : true;
  };

  const toggleSlot = (day: number, slot: string) => {
    if (readOnly) return;
    const current = isSlotAvailable(day, slot);
    const filtered = value.filter((v) => !(v.dayOfWeek === day && v.timeSlot === slot));
    onChange([...filtered, { dayOfWeek: day, timeSlot: slot, isAvailable: !current }]);
  };

  const toggleWholeDay = (day: number) => {
    if (readOnly) return;
    const allAvailable = timeSlots.every((slot) => isSlotAvailable(day, slot));
    const filtered = value.filter((v) => v.dayOfWeek !== day);
    const toggledDay = timeSlots.map((slot) => ({
      dayOfWeek: day,
      timeSlot: slot,
      isAvailable: !allAvailable,
    }));
    onChange([...filtered, ...toggledDay]);
  };

  return (
    <div className="w-full overflow-x-auto rounded-2xl ring-1 ring-white/[0.06] bg-surface">
      <table className="w-full border-collapse min-w-[640px]">
        <thead>
          <tr className="bg-surface-alt/90 border-b border-white/[0.06]">
            <th className="py-3.5 px-4 text-start text-xs font-bold text-ink-muted w-32">
              اليوم / الفترة
            </th>
            {timeSlots.map((slot) => (
              <th key={slot} className="py-3.5 px-2 text-center text-xs font-bold text-ink">
                <span dir="ltr">{formatTimeRangeAr(slot)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05]">
          {WORK_DAYS.map((day) => (
            <tr key={day}>
              <td className="py-3 px-4 bg-surface-alt/50">
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => toggleWholeDay(day)}
                  title={readOnly ? undefined : 'انقر لتبديل اليوم كاملاً'}
                  className={cn(
                    'text-sm font-bold text-ink transition-colors',
                    !readOnly && 'hover:text-white cursor-pointer'
                  )}
                >
                  {DAYS_AR[day]}
                </button>
              </td>
              {timeSlots.map((slot) => {
                const avail = isSlotAvailable(day, slot);
                return (
                  <td key={slot} className="p-2 text-center">
                    <motion.button
                      type="button"
                      disabled={readOnly}
                      whileHover={prefersReduced || readOnly ? undefined : { scale: 1.03 }}
                      whileTap={prefersReduced || readOnly ? undefined : { scale: 0.94 }}
                      transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB}
                      onClick={() => toggleSlot(day, slot)}
                      className={cn(
                        'w-full py-2.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors',
                        avail
                          ? 'bg-emerald-500/15 ring-1 ring-emerald-400/25 text-emerald-300 hover:bg-emerald-500/25'
                          : 'bg-rose-500/15 ring-1 ring-rose-400/25 text-rose-300 hover:bg-rose-500/25',
                        readOnly ? 'cursor-default' : 'cursor-pointer'
                      )}
                    >
                      {avail ? (
                        <>
                          <Check className="w-3.5 h-3.5" strokeWidth={2} />
                          <span>متاح</span>
                        </>
                      ) : (
                        <>
                          <Ban className="w-3.5 h-3.5" strokeWidth={2} />
                          <span>معتذر</span>
                        </>
                      )}
                    </motion.button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
