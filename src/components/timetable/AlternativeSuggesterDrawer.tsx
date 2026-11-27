'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, MapPin, CalendarClock } from 'lucide-react';
import { Drawer } from '@/components/ui/Drawer';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatTimeRangeAr } from '@/lib/utils';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';

export interface AlternativeSuggestion {
  dayOfWeek: number;
  dayName: string;
  timeSlot: string;
  roomId: string;
  roomNumber: string;
  roomType: 'LECTURE_HALL' | 'LAB';
  capacity: number;
}

interface AlternativeSuggesterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  suggestions: AlternativeSuggestion[];
  isApplying: boolean;
  onApplySuggestion: (suggestion: AlternativeSuggestion) => void;
}

export const AlternativeSuggesterDrawer: React.FC<AlternativeSuggesterDrawerProps> = ({
  isOpen,
  onClose,
  suggestions,
  isApplying,
  onApplySuggestion,
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title="الأوقات والقاعات البديلة المقترحة"
      subtitle="مواعيد شاغرة تماماً للأستاذ والطلبة والقاعة بنسبة توافق 100%"
    >
      {suggestions.length === 0 ? (
        <div className="rounded-2xl bg-input ring-1 ring-white/[0.06] p-6 text-center text-sm text-ink-muted">
          لم تتوفر بدائل شاغرة تلقائياً لهذا التوزيع، يرجى مراجعة تفرغ الأستاذ أو القاعات المتاحة.
        </div>
      ) : (
        <div className="space-y-3">
          {suggestions.map((alt, idx) => (
            <motion.div
              key={`${alt.dayOfWeek}_${alt.timeSlot}_${alt.roomId}`}
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReduced
                  ? INSTANT_TRANSITION
                  : { ...MOTION_GRAPHIC_SPRINGS.STAGE, delay: idx * 0.05 }
              }
              className="rounded-2xl ring-1 ring-white/[0.08] bg-input p-4 hover:ring-white/25 transition-colors space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge tone="emerald">خيار بديل #{idx + 1}</Badge>
                <Badge tone={alt.roomType === 'LAB' ? 'amber' : 'blue'}>
                  {alt.roomType === 'LAB' ? 'مختبر' : 'قاعة نظرية'}
                </Badge>
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="flex items-center gap-2 font-bold text-ink">
                  <CalendarClock className="w-4 h-4 text-white shrink-0" />
                  <span>
                    {alt.dayName} • {formatTimeRangeAr(alt.timeSlot)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-ink-muted text-xs">
                  <MapPin className="w-4 h-4 text-[#4e4e54] shrink-0" />
                  <span dir="auto">
                    القاعة {alt.roomNumber} (السعة: {alt.capacity} مقعد)
                  </span>
                </div>
              </div>

              <Button
                className="w-full"
                size="sm"
                isLoading={isApplying}
                onClick={() => onApplySuggestion(alt)}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>تطبيق هذا الموعد البديل</span>
              </Button>
            </motion.div>
          ))}
        </div>
      )}
    </Drawer>
  );
};
