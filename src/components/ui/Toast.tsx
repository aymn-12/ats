'use client';

import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useToastStore, ToastType } from '@/store/useToastStore';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';

const ICON_MAP: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" strokeWidth={2} />,
  error: <AlertCircle className="w-4 h-4 text-red-400 shrink-0" strokeWidth={2} />,
  warning: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" strokeWidth={2} />,
  info: <Info className="w-4 h-4 text-blue-400 shrink-0" strokeWidth={2} />,
};

/**
 * إشعارات كبسولية عائمة بتصميم Motion Graphic UI
 */
export const ToastViewport: React.FC = () => {
  const { toasts, dismissToast } = useToastStore();
  const prefersReduced = useReducedMotion();

  return (
    <div
      dir="rtl"
      aria-live="polite"
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-[70] flex w-full max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col items-center gap-2 px-2 pointer-events-none sm:max-w-md"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={prefersReduced ? false : { opacity: 0, y: 24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: 12, scale: 0.94 }}
            transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.CAPSULE}
            className="pointer-events-auto inline-flex max-w-full items-center gap-2.5 rounded-2xl bg-elevated/95 px-4 py-2 text-ink ring-1 ring-white/[0.08] shadow-[0_18px_48px_rgba(0,0,0,0.48)] sm:rounded-full"
          >
            {ICON_MAP[toast.type]}
            <span className="break-anywhere text-xs font-medium leading-snug sm:text-[13px]" dir="auto">
              {toast.message}
            </span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="إغلاق التنبيه"
              className="-me-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:text-white"
            >
              <X className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
