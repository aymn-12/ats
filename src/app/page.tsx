'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';

export default function HomePage() {
  const router = useRouter();
  const { isAuthenticated, user, isHydrated, checkTokenValidity } = useAuthStore();

  useEffect(() => {
    if (!isHydrated) return;

    const isValid = checkTokenValidity();
    if (!isValid || !isAuthenticated || !user) {
      router.replace('/login');
      return;
    }

    // توجيه تلقائي بحسب الرتبة الأكاديمية
    switch (user.role) {
      case 'ADMIN':
        router.replace('/admin/dashboard');
        break;
      case 'COORDINATOR':
        router.replace('/coordinator/dashboard');
        break;
      case 'DOCTOR':
        router.replace('/doctor/my-schedule');
        break;
      default:
        router.replace('/login');
    }
  }, [isHydrated, isAuthenticated, user, checkTokenValidity, router]);

  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="neu-circle w-16 h-16 rounded-full flex items-center justify-center animate-pulse">
        <svg
          className="w-8 h-8 text-blue-600 animate-spin"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          ></circle>
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          ></path>
        </svg>
      </div>
    </div>
  );
}
