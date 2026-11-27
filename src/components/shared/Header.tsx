'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { createPortal } from 'react-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  Settings,
  ClipboardList,
  Layers,
  BookOpen,
  UserCheck,
  Sparkles,
  CalendarRange,
  Archive,
  CalendarDays,
  Clock,
  Bell,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { AcademicRole } from '@/lib/validations/auth';
import { MtuLogo } from '@/components/ui/MtuLogo';
import { NotificationBell } from './NotificationBell';
import { useAuthStore } from '@/store/useAuthStore';
import { useIsClient } from '@/hooks/useIsClient';
import { cn, getRoleLabelAr } from '@/lib/utils';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';

export interface NavLinkItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

export const ROLE_NAV_MAP: Record<AcademicRole, NavLinkItem[]> = {
  SUPER_ADMIN: [
    { href: '/admin/dashboard', label: 'المنصة', icon: LayoutDashboard },
    { href: '/admin/organizations', label: 'المؤسسات', icon: Building2 },
    { href: '/admin/users', label: 'مدراء المؤسسات', icon: Users },
    { href: '/admin/audit-logs', label: 'الرقابة', icon: ClipboardList },
  ],
  ADMIN: [
    { href: '/admin/dashboard', label: 'الرئيسية', icon: LayoutDashboard },
    { href: '/admin/departments', label: 'الأقسام', icon: Layers },
    { href: '/admin/rooms', label: 'القاعات', icon: Building2 },
    { href: '/admin/users', label: 'الكادر', icon: Users },
    { href: '/admin/timetables', label: 'الجداول', icon: CalendarRange },
    { href: '/admin/settings', label: 'الإعدادات', icon: Settings },
    { href: '/admin/audit-logs', label: 'الرقابة', icon: ClipboardList },
  ],
  COORDINATOR: [
    { href: '/coordinator/dashboard', label: 'القسم', icon: LayoutDashboard },
    { href: '/coordinator/stages', label: 'الشُعب', icon: Layers },
    { href: '/coordinator/courses', label: 'المواد', icon: BookOpen },
    { href: '/coordinator/doctors', label: 'الأساتذة', icon: UserCheck },
    { href: '/coordinator/timetable/editor', label: 'الجدول التفاعلي', icon: CalendarRange },
    { href: '/coordinator/timetable/generate', label: 'التوليد الآلي', icon: Sparkles },
    { href: '/coordinator/timetable/archive', label: 'الأرشيف', icon: Archive },
  ],
  DOCTOR: [
    { href: '/doctor/dashboard', label: 'اليوم', icon: LayoutDashboard },
    { href: '/doctor/my-schedule', label: 'جدولي الأسبوعي', icon: CalendarDays },
    { href: '/doctor/availability', label: 'التفرغ', icon: Clock },
    { href: '/doctor/notifications', label: 'الإشعارات', icon: Bell },
  ],
};

interface FloatingNavbarProps {
  role: AcademicRole;
  isOpenMobile: boolean;
  onOpenMobile: () => void;
  onCloseMobile: () => void;
}

/**
 * شريط التنقل الكبسولي العائم وفق معيار /motion-graphic-ui
 * كبسولة مركزية غير لامعة (#222225) بنقطة تركيز بيضاء صلبة (#ffffff) وحركة نوابض فيزيائية.
 */
export const Header: React.FC<FloatingNavbarProps> = ({
  role,
  isOpenMobile,
  onOpenMobile,
  onCloseMobile,
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const prefersReduced = useReducedMotion();
  const isClient = useIsClient();
  const { user, isHydrated, logout } = useAuthStore();

  const links = ROLE_NAV_MAP[role] || [];
  const showUser = isClient && isHydrated;
  const displayName = showUser && user?.fullName ? user.fullName : 'الكادر الأكاديمي';
  const roleLabel = getRoleLabelAr(showUser && user?.role ? user.role : role);

  const handleLogout = () => {
    onCloseMobile();
    logout();
    queryClient.clear();
    router.replace('/login');
  };

  useEffect(() => {
    if (!isOpenMobile) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpenMobile, onCloseMobile]);

  return (
    <>
      <header className="pt-safe pointer-events-none sticky top-0 z-30 w-full px-2.5 pb-2 sm:px-6 print:hidden">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-1.5 sm:gap-2 3xl:max-w-[1680px]">
          {/* كبسولة الهوية الجامعية */}
          <div className="pointer-events-auto inline-flex max-w-[min(15rem,calc(100vw-9rem))] min-w-0 items-center gap-2.5 rounded-full bg-elevated/95 p-1.5 pe-3.5 ring-1 ring-white/[0.07] shadow-[0_14px_38px_rgba(0,0,0,0.3)] sm:max-w-xs sm:pe-4">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white">
              <MtuLogo size={26} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-ink" dir="auto">
                {displayName}
              </p>
              <p className="truncate text-[10px] text-ink-muted">{roleLabel} • MTU</p>
            </div>
          </div>

          {/* كبسولة التنقل المركزية لسطح المكتب */}
          <nav
            aria-label="التنقل الرئيسي"
            className="pointer-events-auto hidden items-center gap-0.5 rounded-full bg-elevated/95 p-1.5 ring-1 ring-white/[0.07] shadow-[0_18px_48px_rgba(0,0,0,0.36)] xl:inline-flex"
          >
            {links.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'relative flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors 2xl:px-3.5',
                    isActive ? 'text-white' : 'text-ink-muted hover:text-white'
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="top-capsule-active-pill"
                      transition={
                        prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.CAPSULE
                      }
                      className="absolute inset-0 rounded-full bg-accent shadow-[0_4px_18px_rgba(79,70,229,0.45)]"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* مجموعة أزرار الإجراءات الدائرية */}
          <div className="pointer-events-auto inline-flex shrink-0 items-center gap-0.5 rounded-full bg-elevated/95 p-1 ring-1 ring-white/[0.07] shadow-[0_14px_38px_rgba(0,0,0,0.3)] sm:gap-1.5 sm:p-1.5">
            <NotificationBell />

            <motion.button
              type="button"
              onClick={handleLogout}
              whileHover={
                prefersReduced
                  ? undefined
                  : { scale: 1.08, backgroundColor: '#4f46e5', color: '#ffffff' }
              }
              whileTap={prefersReduced ? undefined : { scale: 0.9 }}
              transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB}
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
              className="hidden h-11 w-11 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors sm:flex"
            >
              <LogOut className="h-[18px] w-[18px]" strokeWidth={1.85} />
            </motion.button>

            <motion.button
              type="button"
              onClick={onOpenMobile}
              whileHover={
                prefersReduced
                  ? undefined
                  : { scale: 1.08, backgroundColor: '#6366f1', color: '#ffffff' }
              }
              whileTap={prefersReduced ? undefined : { scale: 0.9 }}
              transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB}
              aria-label="فتح قائمة التنقل"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-accent text-white shadow-[0_4px_14px_rgba(79,70,229,0.4)] xl:hidden"
            >
              <Menu className="h-[18px] w-[18px]" strokeWidth={2} />
            </motion.button>
          </div>
        </div>
      </header>

      {/* قائمة الجوال والتابلت المعزولة بالـ Portal */}
      {isClient &&
        createPortal(
          <AnimatePresence>
            {isOpenMobile && (
              <motion.div
                dir="rtl"
                role="dialog"
                aria-modal="true"
                aria-label="قائمة التنقل"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={prefersReduced ? INSTANT_TRANSITION : { duration: 0.2 }}
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseMobile();
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onContextMenu={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
                className="pt-safe pb-safe fixed inset-0 z-50 flex h-[100dvh] flex-col overflow-y-auto overscroll-contain bg-canvas/95 px-4 backdrop-blur-2xl xl:hidden"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="mx-auto mt-2 w-full max-w-md space-y-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="inline-flex min-w-0 items-center gap-2.5 rounded-full bg-elevated/95 p-1.5 pe-4 ring-1 ring-white/[0.07]">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white">
                        <MtuLogo size={24} />
                      </div>
                      <span className="truncate text-xs font-bold text-ink">
                        الجامعة التقنية الوسطى
                      </span>
                    </div>

                    <motion.button
                      type="button"
                      onClick={onCloseMobile}
                      whileHover={prefersReduced ? undefined : { scale: 1.08 }}
                      whileTap={prefersReduced ? undefined : { scale: 0.9 }}
                      transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB}
                      aria-label="إغلاق"
                      className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-elevated/95 text-ink ring-1 ring-white/[0.07]"
                    >
                      <X className="h-5 w-5" />
                    </motion.button>
                  </div>

                  <motion.div
                    initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? undefined : { opacity: 0, y: 8 }}
                    transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.CAPSULE}
                    className="space-y-1.5 rounded-3xl bg-elevated/95 p-3 ring-1 ring-white/[0.07] shadow-[0_18px_48px_rgba(0,0,0,0.65)]"
                  >
                    <div className="mb-2 flex items-center gap-3 rounded-2xl bg-surface px-4 py-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                        <UserCheck className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink" dir="auto">
                          {displayName}
                        </p>
                        <p className="truncate text-[11px] text-ink-muted">{roleLabel}</p>
                      </div>
                    </div>

                    {links.map((item) => {
                      const Icon = item.icon;
                      const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={onCloseMobile}
                          className={cn(
                            'flex min-h-12 items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition-colors',
                            isActive
                              ? 'bg-accent text-white shadow-[0_4px_16px_rgba(79,70,229,0.35)]'
                              : 'text-ink-muted hover:bg-white/5 hover:text-white'
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="mt-2 flex min-h-12 w-full items-center gap-3 rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-200 ring-1 ring-rose-400/20 transition-colors hover:bg-rose-500 hover:text-white"
                    >
                      <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                      <span>تسجيل الخروج من الحساب</span>
                    </button>
                  </motion.div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
