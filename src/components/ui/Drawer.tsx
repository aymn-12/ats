'use client';

import React, { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';

const emptySubscribe = () => () => {};
const useIsClient = () => useSyncExternalStore(emptySubscribe, () => true, () => false);

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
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

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  if (!isClient) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={prefersReduced ? INSTANT_TRANSITION : { duration: 0.2 }}
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-canvas/92 backdrop-blur-2xl"
        >
          <motion.aside
            initial={prefersReduced ? false : { x: '-100%' }}
            animate={{ x: 0 }}
            exit={prefersReduced ? undefined : { x: '-100%' }}
            transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.CAPSULE}
            onClick={(e) => e.stopPropagation()}
            className="flex h-[100dvh] w-full max-w-md flex-col border-s border-white/[0.08] bg-surface text-ink shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] bg-surface-alt/90 px-4 pb-3.5 pt-safe sm:px-6">
              <div className="min-w-0">
                <h2 className="break-anywhere text-base font-bold text-ink">{title}</h2>
                {subtitle && (
                  <p className="mt-0.5 break-anywhere text-xs leading-relaxed text-ink-muted">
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
                    : { scale: 1.08, backgroundColor: '#4f46e5', color: '#ffffff' }
                }
                whileTap={prefersReduced ? undefined : { scale: 0.9 }}
                transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB}
                aria-label="إغلاق الدرج"
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-elevated text-ink-muted ring-1 ring-white/[0.07] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={2} />
              </motion.button>
            </div>
            <div className="flex-1 overscroll-contain overflow-y-auto p-4 pb-safe sm:p-6">
              {children}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
