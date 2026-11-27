'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';

interface StatsCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  tone?: 'navy' | 'emerald' | 'amber' | 'blue' | 'focal';
  index?: number;
}

const TONE_ORB_STYLES: Record<NonNullable<StatsCardProps['tone']>, string> = {
  focal: 'bg-accent text-white shadow-[0_4px_18px_rgba(79,70,229,0.4)]',
  navy: 'bg-elevated text-ink ring-1 ring-white/[0.08]',
  emerald: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/20',
  amber: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/20',
  blue: 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/20',
};

export const StatsCard: React.FC<StatsCardProps> = ({
  label,
  value,
  hint,
  icon,
  tone = 'navy',
  index = 0,
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={prefersReduced ? undefined : { y: -2 }}
      transition={
        prefersReduced
          ? INSTANT_TRANSITION
          : { ...MOTION_GRAPHIC_SPRINGS.STAGE, delay: index * 0.04 }
      }
      className="flex items-start justify-between gap-3 rounded-2xl bg-surface p-4 ring-1 ring-white/[0.07] shadow-[0_18px_48px_rgba(0,0,0,0.45)] sm:gap-4 sm:rounded-3xl sm:p-5"
    >
      <div className="min-w-0">
        <p className="break-anywhere text-xs font-semibold text-ink-muted">{label}</p>
        <p className="text-fluid-value mt-1.5 font-bold tabular-nums tracking-tight text-ink">
          {value}
        </p>
        {hint && (
          <p className="mt-1 break-anywhere text-[11px] leading-relaxed text-[#686872]">{hint}</p>
        )}
      </div>
      <div
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
          TONE_ORB_STYLES[tone]
        )}
      >
        {icon}
      </div>
    </motion.div>
  );
};
