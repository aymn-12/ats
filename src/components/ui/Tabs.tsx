'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  variant?: 'institutional' | 'capsule';
  layoutGroupId?: string;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  activeId,
  onChange,
  layoutGroupId = 'tabs-focal-pill',
  className,
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <div
      className={cn(
        'inline-flex max-w-full flex-wrap items-center justify-center gap-1 rounded-full bg-elevated/95 p-1.5 ring-1 ring-white/[0.07] shadow-[0_14px_38px_rgba(0,0,0,0.48)]',
        className
      )}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={cn(
              'relative z-10 flex h-11 max-w-full items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer',
              isActive ? 'text-white' : 'text-ink-muted hover:text-white'
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutGroupId}
                transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.CAPSULE}
                className="absolute inset-0 bg-accent rounded-full -z-10 shadow-[0_4px_16px_rgba(79,70,229,0.4)]"
              />
            )}
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span className="text-[11px] font-mono opacity-80 tabular-nums">({item.count})</span>
            )}
          </button>
        );
      })}
    </div>
  );
};
