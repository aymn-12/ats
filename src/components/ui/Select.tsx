'use client';

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { INSTANT_TRANSITION, MOTION_GRAPHIC_SPRINGS } from '@/lib/motion-spring';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps
  extends Omit<
    React.SelectHTMLAttributes<HTMLSelectElement>,
    'onChange' | 'value' | 'defaultValue'
  > {
  label?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
  value?: string;
  defaultValue?: string;
  onChange?: React.ChangeEventHandler<HTMLSelectElement>;
  onValueChange?: (value: string) => void;
  searchable?: boolean;
  maxHeightClass?: string;
}

interface MenuCoords {
  top: number;
  left: number;
  width: number;
  placement: 'bottom' | 'top';
}

const emptySubscribe = () => () => {};

export const Select: React.FC<SelectProps> = ({
  label,
  error,
  options,
  placeholder,
  id,
  name,
  value,
  defaultValue = '',
  onChange,
  onValueChange,
  disabled = false,
  required = false,
  searchable,
  maxHeightClass = 'max-h-[min(16rem,45dvh)]',
  className,
  dir,
}) => {
  const generatedId = useId();
  const selectId = id || name || generatedId;
  const listboxId = `${selectId}-listbox`;
  const prefersReduced = useReducedMotion();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const currentValue = isControlled ? value : internalValue;

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [coords, setCoords] = useState<MenuCoords>({
    top: 0,
    left: 0,
    width: 240,
    placement: 'bottom',
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const enableSearch = searchable ?? options.length >= 8;

  const allItems = useMemo<SelectOption[]>(() => {
    if (!placeholder) return options;
    return [{ value: '', label: placeholder }, ...options];
  }, [options, placeholder]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [allItems, searchQuery]);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === currentValue),
    [options, currentValue]
  );

  const displayLabel = selectedOption?.label || placeholder || options[0]?.label || '';
  const isPlaceholderShown = !selectedOption && Boolean(placeholder);

  const updateMenuPosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const gutter = 12;
    const estimatedMenuHeight = Math.min(320, allItems.length * 44 + (enableSearch ? 56 : 16));
    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;
    const placement: 'bottom' | 'top' =
      spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow ? 'top' : 'bottom';

    // ضبط العرض والموضع داخل حدود الشاشة حتى على أصغر الهواتف
    const width = Math.min(Math.max(rect.width, 220), viewportWidth - gutter * 2);
    const left = Math.min(
      Math.max(rect.left, gutter),
      Math.max(gutter, viewportWidth - width - gutter)
    );

    const top =
      placement === 'bottom'
        ? Math.min(rect.bottom + 6, viewportHeight - 12)
        : Math.max(12, rect.top - 6);

    setCoords({
      top,
      left,
      width,
      placement,
    });
  }, [allItems.length, enableSearch]);

  const closeMenu = useCallback(() => {
    setIsOpen(false);
    setSearchQuery('');
    setHighlightedIndex(-1);
  }, []);

  const openMenu = useCallback(() => {
    if (disabled) return;
    updateMenuPosition();
    setIsOpen(true);
    const activeIdx = options.findIndex((o) => o.value === currentValue);
    setHighlightedIndex(activeIdx >= 0 ? activeIdx : 0);
  }, [currentValue, disabled, options, updateMenuPosition]);

  const commitValue = useCallback(
    (nextVal: string) => {
      if (!isControlled) {
        setInternalValue(nextVal);
      }
      if (onChange) {
        const syntheticEvent = {
          target: { value: nextVal, name: name || '' },
          currentTarget: { value: nextVal, name: name || '' },
        } as React.ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }
      onValueChange?.(nextVal);
      closeMenu();
      triggerRef.current?.focus();
    },
    [closeMenu, isControlled, name, onChange, onValueChange]
  );

  // إغلاق القائمة عند النقر خارج الزر والقائمة أو عند تغيير حجم النافذة
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu();
    };

    const handleReposition = () => updateMenuPosition();

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [closeMenu, isOpen, updateMenuPosition]);

  // التركيز التلقائي على حقل البحث إن وُجد عند الفتح
  useEffect(() => {
    if (!isOpen || !enableSearch) return;
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [enableSearch, isOpen]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      closeMenu();
      triggerRef.current?.focus();
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredItems.length === 0 ? -1 : (prev + 1) % filteredItems.length
      );
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredItems.length === 0
          ? -1
          : (prev - 1 + filteredItems.length) % filteredItems.length
      );
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && filteredItems[highlightedIndex]) {
        commitValue(filteredItems[highlightedIndex].value);
      }
    }
  };

  return (
    <div className="space-y-1.5 w-full relative">
      {label && (
        <label htmlFor={selectId} className="block text-xs font-semibold text-[#d4d4d8]">
          {label}
        </label>
      )}

      {/* حقل مخفي متوافق مع تحقق النماذج required */}
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={currentValue}
          onChange={() => {}}
          className="sr-only pointer-events-none"
        />
      )}

      <button
        ref={triggerRef}
        id={selectId}
        type="button"
        role="combobox"
        aria-controls={listboxId}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-invalid={Boolean(error)}
        disabled={disabled}
        dir={dir}
        onClick={() => (isOpen ? closeMenu() : openMenu())}
        onKeyDown={handleKeyDown}
        className={cn(
          'flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-2xl px-3.5 text-start text-sm ring-1 transition-all focus:outline-none',
          isOpen
            ? 'bg-elevated ring-2 ring-accent-hover/70 text-white'
            : 'bg-input hover:bg-[#212838]',
          !isOpen &&
            (error
              ? 'ring-rose-500/50 focus:ring-2 focus:ring-rose-400'
              : 'ring-white/[0.08] focus:ring-2 focus:ring-accent-hover/70'),
          isPlaceholderShown ? 'text-ink-muted' : 'text-ink font-medium',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          className
        )}
      >
        <span className="truncate flex-1">{displayLabel}</span>
        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB}
          className="shrink-0 text-ink-muted flex items-center justify-center"
        >
          <ChevronDown className="w-4 h-4" strokeWidth={1.9} />
        </motion.span>
      </button>

      {error && <p className="text-xs text-rose-400 font-medium">{error}</p>}

      {isClient &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <div
                ref={menuRef}
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={handleKeyDown}
                style={{
                  position: 'fixed',
                  top: coords.placement === 'bottom' ? coords.top : undefined,
                  bottom:
                    coords.placement === 'top' ? window.innerHeight - coords.top : undefined,
                  left: coords.left,
                  width: coords.width,
                  zIndex: 80,
                }}
              >
                <motion.div
                  id={listboxId}
                  role="listbox"
                  initial={
                    prefersReduced
                      ? false
                      : {
                          opacity: 0,
                          y: coords.placement === 'bottom' ? -6 : 6,
                          scale: 0.97,
                        }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    prefersReduced
                      ? undefined
                      : {
                          opacity: 0,
                          y: coords.placement === 'bottom' ? -4 : 4,
                          scale: 0.97,
                        }
                  }
                  transition={
                    prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.CAPSULE
                  }
                  className="rounded-2xl bg-[#161b26]/95 backdrop-blur-2xl ring-1 ring-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.65)] p-1.5 overflow-hidden"
                >
                  {enableSearch && (
                    <div className="relative mb-1.5">
                      <Search className="w-3.5 h-3.5 text-ink-muted absolute start-3 top-2.5 pointer-events-none" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setHighlightedIndex(0);
                        }}
                        placeholder="بحث في القائمة..."
                        className="h-10 w-full rounded-xl bg-[#10141d] pe-3 ps-8 text-sm text-ink ring-1 ring-white/[0.06] placeholder-[#647087] focus:outline-none focus:ring-accent-hover/60"
                      />
                    </div>
                  )}

                  <div className={cn('overflow-y-auto space-y-0.5 pe-0.5', maxHeightClass)}>
                    {filteredItems.length === 0 ? (
                      <div className="py-5 px-3 text-center text-xs text-ink-muted">
                        لا توجد نتائج مطابقة
                      </div>
                    ) : (
                      filteredItems.map((opt, idx) => {
                        const isSelected = opt.value === currentValue;
                        const isHighlighted = idx === highlightedIndex;
                        return (
                          <button
                            key={`${opt.value}_${idx}`}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onMouseEnter={() => setHighlightedIndex(idx)}
                            onClick={() => commitValue(opt.value)}
                            className={cn(
                              'flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-start text-xs transition-colors cursor-pointer sm:text-[13px]',
                              isSelected
                                ? 'bg-accent text-white font-bold shadow-[0_2px_12px_rgba(79,70,229,0.35)]'
                                : isHighlighted
                                  ? 'bg-elevated-hover text-white font-medium'
                                  : 'text-[#d4d4d8] hover:bg-elevated-hover hover:text-white font-medium'
                            )}
                          >
                            <span className="truncate">{opt.label}</span>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-white shrink-0" strokeWidth={2.2} />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
