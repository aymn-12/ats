import React from 'react';
import { cn } from '@/lib/utils';

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

export const Card: React.FC<CardProps> = ({ children, className }) => (
  <div
    className={cn(
      'overflow-hidden rounded-2xl bg-surface text-ink ring-1 ring-white/[0.07] shadow-[0_18px_48px_rgba(0,0,0,0.48)] sm:rounded-3xl',
      className
    )}
  >
    {children}
  </div>
);

export const CardHeader: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, action, className }) => (
  <div
    className={cn(
      'flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-surface-alt/70 px-4 py-3.5 sm:px-6 sm:py-4',
      className
    )}
  >
    <div className="min-w-0">
      <h3 className="break-anywhere text-sm font-bold text-ink sm:text-base">{title}</h3>
      {subtitle && (
        <p className="mt-0.5 break-anywhere text-xs leading-relaxed text-ink-muted">{subtitle}</p>
      )}
    </div>
    {action && <div className="w-full min-w-0 sm:w-auto sm:shrink-0">{action}</div>}
  </div>
);

export const CardBody: React.FC<CardProps> = ({ children, className }) => (
  <div className={cn('p-4 sm:p-6', className)}>{children}</div>
);
