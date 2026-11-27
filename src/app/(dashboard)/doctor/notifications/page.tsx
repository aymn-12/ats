'use client';

import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Check } from 'lucide-react';
import { api } from '@/lib/api';
import {
  queryKeys,
  markNotificationReadInCache,
  markAllNotificationsReadInCache,
} from '@/lib/queryKeys';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { NotificationItem } from '@/components/shared/NotificationBell';
import { cn } from '@/lib/utils';

export default function DoctorNotificationsPage() {
  const queryClient = useQueryClient();

  const { data: notifRes, isLoading } = useQuery({
    queryKey: queryKeys.notifications,
    queryFn: async () => (await api.get('/notifications')).data,
  });

  const markOneMutation = useMutation({
    mutationFn: async (id: string) => api.put(`/notifications/${id}/read`),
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
    mutationFn: async () => api.put('/notifications/read-all'),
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

  const items: NotificationItem[] = notifRes?.data || [];
  const unreadCount: number = notifRes?.unreadCount || 0;

  return (
    <div>
      <PageHeader
        title="مركز الإشعارات والتنبيهات"
        subtitle="إشعارات نشر الجداول الرسمية وتغييرات مواعيد المحاضرات والقاعات"
        action={
          unreadCount > 0 && (
            <Button
              variant="secondary"
              isLoading={markAllMutation.isPending}
              onClick={() => markAllMutation.mutate()}
            >
              <CheckCheck className="w-4 h-4" />
              <span>تعيين الكل كمقروء</span>
            </Button>
          )
        }
      />

      <Card>
        {isLoading ? (
          <div className="p-10 text-center text-sm text-ink-muted">جاري تحميل الإشعارات...</div>
        ) : items.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <Bell className="w-8 h-8 text-[#4e4e54] mx-auto" />
            <p className="text-sm font-semibold text-ink-muted">لا توجد إشعارات في صندوقك حالياً</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {items.map((n) => (
              <div
                key={n._id}
                className={cn(
                  'p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors',
                  !n.isRead && 'bg-white/[0.04]'
                )}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-ink">{n.title}</span>
                    {!n.isRead && <Badge tone="focal">جديد</Badge>}
                  </div>
                  <p className="text-sm text-[#d4d4d8] leading-relaxed">{n.message}</p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    {new Date(n.createdAt).toLocaleString('ar-IQ')}
                  </p>
                </div>

                {!n.isRead && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => markOneMutation.mutate(n._id)}
                    className="shrink-0 self-start sm:self-center"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>تحديد كمقروء</span>
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
