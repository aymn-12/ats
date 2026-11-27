'use client';

import { useSyncExternalStore } from 'react';

const emptySubscribe = () => () => {};

/**
 * يرجع false أثناء الـ SSR وأول تمريرة Hydration، ثم true مباشرة على المتصفح،
 * لمنع أي تعارض بين مخرجات السيرفر وحالة localStorage (مثل صلاحيات المستخدم).
 */
export const useIsClient = () =>
  useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
