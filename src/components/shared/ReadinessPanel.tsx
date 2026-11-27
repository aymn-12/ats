'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, AlertCircle, Info, ArrowUpLeft, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ReadinessAlert {
  stepId: string;
  severity: 'blocker' | 'warning';
  message: string;
  actionLabel?: string;
  actionHref?: string | null;
}

export interface ReadinessStep {
  id: 'infrastructure' | 'stages' | 'doctors' | 'courses';
  stepNumber: number;
  title: string;
  subtitle: string;
  status: 'completed' | 'warning' | 'blocked';
  href: string | null;
}

export interface TimetableReadinessData {
  department: string;
  semester: string;
  academicYear: string;
  canGenerate: boolean;
  completedStepsCount: number;
  totalStepsCount: number;
  summary: {
    roomsCount: number;
    labsCount: number;
    maxRoomCapacity: number;
    maxLabCapacity: number;
    stagesCount: number;
    activeDoctorsCount: number;
    coursesCount: number;
    assignedCoursesCount: number;
    weeklyCapacity: number;
  };
  steps: ReadinessStep[];
  blockers: ReadinessAlert[];
  warnings: ReadinessAlert[];
}

interface ContextualHintProps {
  tone?: 'error' | 'warning' | 'info' | 'success';
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

const HINT_STYLES = {
  error: 'bg-rose-500/12 ring-1 ring-rose-400/25 text-rose-200',
  warning: 'bg-amber-500/12 ring-1 ring-amber-400/25 text-amber-200',
  info: 'bg-sky-500/12 ring-1 ring-sky-400/25 text-sky-200',
  success: 'bg-emerald-500/12 ring-1 ring-emerald-400/25 text-emerald-200',
};

const HINT_ICON_COLOR = {
  error: 'text-rose-300',
  warning: 'text-amber-300',
  info: 'text-sky-300',
  success: 'text-emerald-300',
};

export const ContextualHint: React.FC<ContextualHintProps> = ({
  tone = 'warning',
  title,
  children,
  action,
  className,
}) => {
  const Icon =
    tone === 'error'
      ? AlertTriangle
      : tone === 'warning'
        ? AlertCircle
        : tone === 'success'
          ? CheckCircle2
          : Info;

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-2xl px-4 py-3.5 text-xs leading-relaxed sm:flex-row sm:items-center sm:justify-between',
        HINT_STYLES[tone],
        className
      )}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', HINT_ICON_COLOR[tone])} />
        <div className="space-y-0.5">
          {title && <p className="font-bold text-ink">{title}</p>}
          <div className="break-anywhere">{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};

interface ReadinessAlertsListProps {
  blockers?: ReadinessAlert[];
  warnings?: ReadinessAlert[];
  className?: string;
}

export const ReadinessAlertsList: React.FC<ReadinessAlertsListProps> = ({
  blockers = [],
  warnings = [],
  className,
}) => {
  if (blockers.length === 0 && warnings.length === 0) return null;

  return (
    <div className={cn('space-y-2.5', className)}>
      {blockers.map((item, idx) => (
        <ContextualHint
          key={`b-${item.stepId}-${idx}`}
          tone="error"
          action={
            item.actionHref && item.actionLabel ? (
              <Link
                href={item.actionHref}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3.5 py-1.5 text-xs font-bold text-rose-100 ring-1 ring-rose-400/30 transition-colors hover:bg-rose-500 hover:text-white"
              >
                <span>{item.actionLabel}</span>
                <ArrowUpLeft className="h-3.5 w-3.5" />
              </Link>
            ) : undefined
          }
        >
          {item.message}
        </ContextualHint>
      ))}

      {warnings.map((item, idx) => (
        <ContextualHint
          key={`w-${item.stepId}-${idx}`}
          tone="warning"
          action={
            item.actionHref && item.actionLabel ? (
              <Link
                href={item.actionHref}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3.5 py-1.5 text-xs font-bold text-amber-100 ring-1 ring-amber-400/30 transition-colors hover:bg-amber-500 hover:text-[#111113]"
              >
                <span>{item.actionLabel}</span>
                <ArrowUpLeft className="h-3.5 w-3.5" />
              </Link>
            ) : undefined
          }
        >
          {item.message}
        </ContextualHint>
      ))}
    </div>
  );
};
