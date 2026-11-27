'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, Sparkles } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { INSTANT_TRANSITION } from '@/lib/motion-spring';

export interface ConflictDetail {
  type: string;
  message: string;
}

interface ConflictAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  conflicts: ConflictDetail[];
  hasAlternatives: boolean;
  onOpenAlternatives: () => void;
}

export const ConflictAlertModal: React.FC<ConflictAlertModalProps> = ({
  isOpen,
  onClose,
  conflicts,
  hasAlternatives,
  onOpenAlternatives,
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="تعذر تثبيت الموعد لوجود تعارض"
      subtitle="تم إيقاف النقل تلقائياً لحماية الجدول من أي تداخل"
      maxWidthClass="max-w-md"
    >
      <motion.div
        initial={prefersReduced ? false : { x: -6 }}
        animate={prefersReduced ? undefined : { x: [0, -6, 6, -4, 4, 0] }}
        transition={prefersReduced ? INSTANT_TRANSITION : { duration: 0.35 }}
        className="space-y-4"
      >
        <div className="rounded-2xl bg-rose-500/10 ring-1 ring-rose-400/25 p-4 space-y-2.5">
          {conflicts.map((conflict, idx) => (
            <div key={`${conflict.type}_${idx}`} className="flex items-start gap-2.5 text-sm text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" strokeWidth={2} />
              <span className="font-medium leading-relaxed">{conflict.message}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            إبقاء الموعد السابق
          </Button>
          {hasAlternatives && (
            <Button
              variant="primary"
              onClick={() => {
                onClose();
                onOpenAlternatives();
              }}
            >
              <Sparkles className="w-4 h-4" />
              <span>عرض البدائل الشاغرة</span>
            </Button>
          )}
        </div>
      </motion.div>
    </Modal>
  );
};
