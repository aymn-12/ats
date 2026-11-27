import React from 'react';
import { cn } from '@/lib/utils';

export type BadgeTone = 'navy' | 'blue' | 'amber' | 'emerald' | 'red' | 'slate' | 'rose' | 'focal';

interface BadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const TONE_MAP: Record<BadgeTone, string> = {
  focal: 'bg-accent/20 text-accent-soft ring-1 ring-accent-hover/35',
  navy: 'bg-elevated text-ink ring-1 ring-white/[0.09]',
  blue: 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/20',
  amber: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/20',
  emerald: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/20',
  red: 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/25',
  rose: 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/25',
  slate: 'bg-elevated text-ink-muted ring-1 ring-white/[0.07]',
};

export const Badge: React.FC<BadgeProps> = ({ children, tone = 'slate', className }) => {
  return (
    <span
      className={cn(
        'inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap tabular-nums',
        TONE_MAP[tone],
        className
      )}
    >
      {children}
    </span>
  );
};
