'use client';

import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiErrorResponse } from '@/lib/api';

export default function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 60 * 1000, // 5 دقائق: بيانات طازجة لا تستدعي طلبات متكررة
            gcTime: 15 * 60 * 1000, // 15 دقيقة: الحفاظ على البيانات في كاش الذاكرة
            retry: (failureCount, error) => {
              const apiError = error as unknown as ApiErrorResponse;
              // عدم تكرار الطلبات الخاطئة من جهة العميل أو الصلاحيات
              if (
                apiError?.statusCode === 401 ||
                apiError?.statusCode === 403 ||
                apiError?.statusCode === 400 ||
                apiError?.statusCode === 404
              ) {
                return false;
              }
              return failureCount < 2;
            },
            refetchOnWindowFocus: false, // منع استنزاف السيرفر عند التنقل بين النوافذ
            refetchOnReconnect: true, // إعادة التزامن تلقائياً عند عودة الإنترنت
          },
          mutations: {
            retry: false,
          },
        },
      })
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
