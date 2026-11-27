import React from 'react';
import { cn } from '@/lib/utils';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  helperText,
  id,
  className,
  ...props
}) => {
  const inputId = id || props.name;
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-[#d4d4d8]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        suppressHydrationWarning
        aria-invalid={Boolean(error)}
        className={cn(
          'h-11 w-full rounded-xl bg-input px-3.5 text-sm text-ink ring-1 transition-all placeholder:text-[#647087] focus:outline-none focus:ring-2',
          error
            ? 'ring-rose-500/50 focus:ring-rose-400'
            : 'ring-white/[0.08] focus:ring-accent-hover/70',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          className
        )}
        {...props}
      />
      {error && <p className="text-xs font-medium text-rose-400">{error}</p>}
      {helperText && !error && <p className="text-xs text-ink-muted">{helperText}</p>}
    </div>
  );
};
