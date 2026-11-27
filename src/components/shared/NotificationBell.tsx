'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '@/lib/api';
import {
  queryKeys,
  markNotificationReadInCache,
  markAllNotificationsReadInCache,
} from '@/lib/queryKeys';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';
import { cn } from '@/lib/utils';

export interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  type: 'RESCHEDULE' | 'PUBLISH' | 'REMINDER' | 'SYSTEM';
  isRead: boolean;
  createdAt: string;
}

interface NotificationsApiResponse {
  success: boolean;
  unreadCount: number;
  data: NotificationItem[];
}

export const NotificationBell: React.FC = () => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const prefersReduced = useReducedMotion();

  const { data } = useQuery<NotificationsApiResponse>({
    queryKey: queryKeys.notifications,
    queryFn: async () => (await api.get('/notifications')).data,
    staleTime: 60 * 1000,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.put(`/notifications/${id}/read`);
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.notifications });
      const prev = queryClient.getQueryData(queryKeys.notifications);
      markNotificationReadInCache(queryClient, id);
      return { prev };
    },
    onError: (_err, _id, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(queryKeys.notifications, context.prev);
      }
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      await api.put('/notifications/read-all');
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: queryKeys.notifications });
      const prev = queryClient.getQueryData(queryKeys.notifications);
      markAllNotificationsReadInCache(queryClient);
      return { prev };
    },
    onError: (_err, _vars, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(queryKeys.notifications, context.prev);
      }
    },
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = data?.unreadCount || 0;
  const items = data?.data || [];

  return (
    <div ref={containerRef} className="relative">
      <motion.button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        whileHover={
          prefersReduced
            ? undefined
            : { scale: 1.08, backgroundColor: '#4f46e5', color: '#ffffff' }
        }
        whileTap={prefersReduced ? undefined : { scale: 0.9 }}
        transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB}
        aria-label="مركز الإشعارات"
        title="الإشعارات"
        aria-expanded={open}
        className={cn(
          'relative flex h-11 w-11 items-center justify-center rounded-full transition-colors cursor-pointer',
          open
            ? 'bg-accent text-white shadow-[0_4px_18px_rgba(79,70,229,0.42)]'
            : 'text-ink-muted hover:text-white'
        )}
      >
        <Bell className="w-[18px] h-[18px]" strokeWidth={1.85} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -end-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-[#1c222e]">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: 6, scale: 0.96 }}
            transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.CAPSULE}
            onPointerDown={(e) => e.stopPropagation()}
            className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+4.5rem)] z-[70] overflow-hidden rounded-3xl bg-surface text-ink ring-1 ring-white/[0.08] shadow-[0_24px_64px_rgba(0,0,0,0.8)] sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-3 sm:w-96"
          >
            <div className="px-5 py-3.5 border-b border-white/[0.06] flex items-center justify-between bg-surface-alt">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-ink">الإشعارات</span>
                {unreadCount > 0 && (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-accent text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllMutation.mutate()}
                  disabled={markAllMutation.isPending}
                  className="text-xs font-semibold text-accent-soft hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>قراءة الكل</span>
                </button>
              )}
            </div>

            <div className="max-h-[min(20rem,60dvh)] overflow-y-auto overscroll-contain divide-y divide-white/[0.05]">
              {items.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#7a8499]">
                  لا توجد إشعارات حالياً
                </div>
              ) : (
                items.slice(0, 8).map((n) => (
                  <button
                    key={n._id}
                    type="button"
                    onClick={() => {
                      if (!n.isRead) markReadMutation.mutate(n._id);
                    }}
                    className={cn(
                      'w-full text-start px-5 py-3.5 hover:bg-row-hover transition-colors cursor-pointer flex items-start gap-3',
                      !n.isRead && 'bg-accent/[0.06]'
                    )}
                  >
                    <span
                      className={cn(
                        'w-2 h-2 rounded-full mt-1.5 shrink-0',
                        n.isRead ? 'bg-[#4e586e]' : 'bg-accent-hover'
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-ink" dir="auto">
                        {n.title}
                      </p>
                      <p className="text-xs text-ink-muted mt-0.5 leading-relaxed" dir="auto">
                        {n.message}
                      </p>
                      <p className="text-[10px] text-[#5e5e66] mt-1 tabular-nums">
                        {new Date(n.createdAt).toLocaleString('ar-IQ')}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
