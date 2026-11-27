'use client';

import { useSyncExternalStore } from 'react';

const emptySubscribe = () => () => {};

/**
 * إرجاع رقم اليوم الحالي في المتصفح (0 = الأحد .. 6 = السبت)
 * وإرجاع -1 أثناء البناء/التحميل الأولي لتجنب أخطاء التزامن والتنقل الفوري في Next.js 16
 */
export function useTodayWeekday(): number {
  return useSyncExternalStore(
    emptySubscribe,
    () => new Date().getDay(),
    () => -1
  );
}
