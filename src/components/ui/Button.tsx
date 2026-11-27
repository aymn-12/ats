'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost' | 'capsuleFocal' | 'navy';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  isLoading?: boolean;
  loadingText?: string;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  loadingText,
  disabled,
  className,
  type = 'button',
  ...props
}) => {
  const prefersReduced = useReducedMotion();

  const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
    // 10% اللون اللافت (Academic Indigo) لأهم إجراءات الشاشة
    primary:
      'bg-accent text-white hover:bg-accent-hover shadow-[0_6px_22px_rgba(79,70,229,0.34)] border border-transparent',
    capsuleFocal:
      'bg-accent text-white hover:bg-accent-hover shadow-[0_6px_20px_rgba(79,70,229,0.38)] border border-transparent',
    // 30% السطح الثانوي والأزرار المساندة
    secondary:
      'bg-elevated text-ink hover:bg-elevated-hover ring-1 ring-white/[0.08] border border-transparent',
    outline:
      'bg-surface text-[#e4e4e7] hover:bg-elevated hover:text-white ring-1 ring-white/[0.08] border border-transparent',
    ghost:
      'bg-transparent text-ink-muted hover:text-white hover:bg-elevated/80 border border-transparent',
    danger:
      'bg-rose-600/90 text-white hover:bg-rose-500 ring-1 ring-rose-400/20 border border-transparent',
    // خيار خاص لصفحة تسجيل الدخول المؤسسية الفاتحة
    navy:
      'bg-[#002B49] text-white hover:bg-[#001F35] active:bg-[#001524] border border-transparent shadow-xs',
  };

  const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'h-11 px-4 text-xs rounded-full gap-1.5',
    md: 'h-11 px-4 text-xs sm:text-sm rounded-full gap-2',
    lg: 'h-12 px-5 text-sm rounded-full gap-2',
    icon: 'w-11 h-11 rounded-full p-0',
  };

  const isDisabled = disabled || isLoading;
  const springConfig =
    size === 'icon' ? MOTION_GRAPHIC_SPRINGS.ORB : MOTION_GRAPHIC_SPRINGS.CAPSULE;

  return (
    <motion.button
      type={type}
      disabled={isDisabled}
      whileHover={
        !isDisabled && !prefersReduced
          ? { scale: size === 'icon' ? 1.08 : 1.02 }
          : undefined
      }
      whileTap={
        !isDisabled && !prefersReduced
          ? { scale: size === 'icon' ? 0.9 : 0.96 }
          : undefined
      }
      transition={prefersReduced ? INSTANT_TRANSITION : springConfig}
      className={cn(
        'inline-flex max-w-full items-center justify-center font-semibold transition-colors cursor-pointer select-none focus:outline-none disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...(props as Record<string, unknown>)}
    >
      {isLoading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
          {loadingText ? <span>{loadingText}</span> : children}
        </>
      ) : (
        children
      )}
    </motion.button>
  );
};
