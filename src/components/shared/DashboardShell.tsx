'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { useSocket } from '@/hooks/useSocket';
import { useIsClient } from '@/hooks/useIsClient';
import { Header } from './Header';
import { AcademicRole } from '@/lib/validations/auth';

const ROLE_PREFIX_MAP: Record<AcademicRole, string> = {
  SUPER_ADMIN: '/admin',
  ADMIN: '/admin',
  COORDINATOR: '/coordinator',
  DOCTOR: '/doctor',
};

const ROLE_DEFAULT_HOME: Record<AcademicRole, string> = {
  SUPER_ADMIN: '/admin/dashboard',
  ADMIN: '/admin/dashboard',
  COORDINATOR: '/coordinator/dashboard',
  DOCTOR: '/doctor/my-schedule',
};

function inferRoleFromPathname(pathname: string): AcademicRole {
  if (pathname.startsWith('/admin')) return 'ADMIN';
  if (pathname.startsWith('/coordinator')) return 'COORDINATOR';
  return 'DOCTOR';
}

const SUPER_ADMIN_ONLY_PREFIXES = ['/admin/organizations'];
const ADMIN_ONLY_PREFIXES = [
  '/admin/departments',
  '/admin/rooms',
  '/admin/timetables',
  '/admin/settings',
];

function isRoleRestrictedAdminPath(role: AcademicRole | undefined, pathname: string): boolean {
  if (!role) return true;
  if (role !== 'SUPER_ADMIN' && SUPER_ADMIN_ONLY_PREFIXES.some((p) => pathname.startsWith(p))) {
    return true;
  }
  if (role === 'SUPER_ADMIN' && ADMIN_ONLY_PREFIXES.some((p) => pathname.startsWith(p))) {
    return true;
  }
  return false;
}

export const DashboardShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const router = useRouter();
  const pathname = usePathname();
  const isClient = useIsClient();
  const { user, isAuthenticated, isHydrated, checkTokenValidity } = useAuthStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useSocket();

  useEffect(() => {
    if (!isClient || !isHydrated) return;

    const valid = checkTokenValidity();
    if (!valid || !isAuthenticated || !user) {
      router.replace('/login');
      return;
    }

    const allowedPrefix = ROLE_PREFIX_MAP[user.role];
    if (allowedPrefix && !pathname.startsWith(allowedPrefix)) {
      router.replace(ROLE_DEFAULT_HOME[user.role]);
      return;
    }

    if (isRoleRestrictedAdminPath(user.role, pathname)) {
      router.replace('/admin/dashboard');
    }
  }, [isClient, isHydrated, isAuthenticated, user, pathname, checkTokenValidity, router]);

  const isAuthorizedForRoute =
    isClient &&
    isHydrated &&
    isAuthenticated &&
    Boolean(user) &&
    Boolean(user && pathname.startsWith(ROLE_PREFIX_MAP[user.role])) &&
    !isRoleRestrictedAdminPath(user?.role, pathname);

  const displayRole: AcademicRole =
    isClient && isHydrated && user ? user.role : inferRoleFromPathname(pathname);

  return (
    <div className="relative flex min-h-dvh w-full flex-col overflow-x-clip bg-canvas text-ink print:min-h-0 print:overflow-visible print:bg-white print:text-black">
      <Header
        role={displayRole}
        isOpenMobile={mobileMenuOpen}
        onOpenMobile={() => setMobileMenuOpen(true)}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />
      <main className="page-gutter mx-auto w-full max-w-[1440px] flex-1 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-5 3xl:max-w-[1680px] print:m-0 print:max-w-none print:p-0">
        {children}
      </main>

      {!isAuthorizedForRoute && (
        <div
          aria-busy="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-canvas"
        >
          <div className="inline-flex items-center gap-3 px-5 py-3 rounded-full bg-elevated/95 ring-1 ring-white/[0.07] shadow-[0_18px_48px_rgba(0,0,0,0.65)]">
            <div className="w-4 h-4 border-2 border-accent-hover border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-semibold text-ink">جاري التحقق من الجلسة...</span>
          </div>
        </div>
      )}
    </div>
  );
};
