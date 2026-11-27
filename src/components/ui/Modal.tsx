'use client';

import React, { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';

const emptySubscribe = () => () => {};
const useIsClient = () => useSyncExternalStore(emptySubscribe, () => true, () => false);

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  theme?: 'matte' | 'light';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-lg',
  theme = 'matte',
}) => {
  const isClient = useIsClient();
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  // منع تمرير الخلفية أثناء فتح النافذة
  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  if (!isClient) return null;

  const isLight = theme === 'light';

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label={title || 'نافذة حوارية'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={prefersReduced ? INSTANT_TRANSITION : { duration: 0.18 }}
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          className="pt-safe fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-canvas/92 px-0 pb-0 backdrop-blur-2xl sm:items-center sm:p-4"
        >
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, scale: 0.97, y: 12 }}
            transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.CAPSULE}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'flex max-h-[calc(100dvh-0.75rem)] w-full flex-col overflow-hidden rounded-t-3xl shadow-[0_24px_64px_rgba(0,0,0,0.75)] sm:max-h-[90dvh] sm:rounded-3xl',
              isLight
                ? 'bg-white text-slate-900 border border-slate-200'
                : 'bg-surface text-ink ring-1 ring-white/[0.08]',
              maxWidthClass
            )}
          >
            {(title || subtitle) && (
              <div
                className={cn(
                  'flex items-start justify-between gap-4 border-b px-4 py-3.5 sm:px-6 sm:py-4',
                  isLight ? 'border-slate-100 bg-slate-50/70' : 'border-white/[0.06] bg-surface-alt/85'
                )}
              >
                <div className="min-w-0">
                  {title && (
                    <h2
                      className={cn(
                        'break-anywhere text-base font-bold',
                        isLight ? 'text-slate-900' : 'text-ink'
                      )}
                    >
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <p
                      className={cn(
                        'mt-0.5 break-anywhere text-xs leading-relaxed',
                        isLight ? 'text-slate-600' : 'text-ink-muted'
                      )}
                    >
                      {subtitle}
                    </p>
                  )}
                </div>
                <motion.button
                  type="button"
                  onClick={onClose}
                  whileHover={
                    prefersReduced
                      ? undefined
                      : isLight
                        ? { scale: 1.08 }
                        : { scale: 1.08, backgroundColor: '#4f46e5', color: '#ffffff' }
                  }
                  whileTap={prefersReduced ? undefined : { scale: 0.9 }}
                  transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB}
                  aria-label="إغلاق"
                  className={cn(
                    'flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors',
                    isLight
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                      : 'bg-elevated text-ink-muted ring-1 ring-white/[0.07]'
                  )}
                >
                  <X className="w-4 h-4" strokeWidth={2} />
                </motion.button>
              </div>
            )}
            <div className="overscroll-contain overflow-y-auto p-4 pb-safe sm:p-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
