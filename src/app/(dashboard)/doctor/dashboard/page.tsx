'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Clock, Bell, BookOpen, MapPin, ArrowUpLeft } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/store/useAuthStore';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatsCard } from '@/components/shared/StatsCard';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DAYS_AR, formatTimeRangeAr, getCourseTypeLabelAr } from '@/lib/utils';
import { useTodayWeekday } from '@/hooks/useTodayWeekday';

interface DoctorSlot {
  _id: string;
  dayOfWeek: number;
  timeSlot: string;
  type: 'THEORY' | 'PRACTICAL' | 'ACTIVITY';
  course?: { name: string; code: string };
  room?: { roomNumber: string; building: string; roomType: string };
  stage?: { name: string; section?: string };
}

export default function DoctorDashboardPage() {
  const { user, isHydrated } = useAuthStore();
  const todayJs = useTodayWeekday(); // 0 = الأحد ... 4 = الخميس

  const { data: schedRes, isLoading } = useQuery({
    queryKey: queryKeys.mySchedule,
    queryFn: async () => (await api.get('/doctors/my-schedule')).data,
  });

  const { data: notifRes } = useQuery({
    queryKey: queryKeys.notifications,
    queryFn: async () => (await api.get('/notifications')).data,
  });

  const slots: DoctorSlot[] = schedRes?.data || [];
  const todaySlots = slots
    .filter((s) => s.dayOfWeek === todayJs)
    .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));

  const practicalHours = slots.filter((s) => s.type === 'PRACTICAL').length;
  const unreadCount = notifRes?.unreadCount || 0;

  return (
    <div>
      <PageHeader
        title={`أهلاً بك، ${(isHydrated && user?.fullName) || 'أستاذنا الفاضل'}`}
        subtitle="ملخص محاضراتك اليومية، النصاب الأسبوعي، وآخر التنبيهات الأكاديمية"
        action={
          <Link href="/doctor/my-schedule">
            <Button>
              <CalendarDays className="w-4 h-4" />
              <span>استعراض جدولي الكامل</span>
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatsCard
          index={0}
          label="إجمالي ساعات الأسبوع"
          value={isLoading ? '—' : slots.length}
          hint="المعتمدة في الجداول المنشورة"
          icon={<BookOpen className="w-5 h-5" />}
          tone="focal"
        />
        <StatsCard
          index={1}
          label="محاضرات اليوم"
          value={todaySlots.length}
          hint={DAYS_AR[todayJs] ? `يوم ${DAYS_AR[todayJs]}` : 'عطلة نهاية الأسبوع'}
          icon={<CalendarDays className="w-5 h-5" />}
          tone="emerald"
        />
        <StatsCard
          index={2}
          label="ساعات المختبر والعملي"
          value={practicalHours}
          hint={`و ${Math.max(0, slots.length - practicalHours)} ساعة نظري / نشاط`}
          icon={<Clock className="w-5 h-5" />}
          tone="amber"
        />
        <StatsCard
          index={3}
          label="تنبيهات غير مقروءة"
          value={unreadCount}
          hint="تحديثات المواعيد والقاعات"
          icon={<Bell className="w-5 h-5" />}
          tone={unreadCount > 0 ? 'amber' : 'blue'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* محاضرات اليوم */}
        <Card className="lg:col-span-2">
          <CardHeader
            title={`جدول محاضرات اليوم (${DAYS_AR[todayJs] || 'الجمعة / السبت'})`}
            subtitle="عرض سريع للمواد والقاعات والشُعب لهذا اليوم"
            action={
              <Link
                href="/doctor/my-schedule"
                className="text-xs font-bold text-ink bg-elevated ring-1 ring-white/[0.08] hover:bg-accent hover:text-white px-3.5 py-1.5 rounded-full transition-colors"
              >
                الجدول الأسبوعي
              </Link>
            }
          />
          <CardBody>
            {todaySlots.length === 0 ? (
              <div className="py-10 text-center text-sm text-ink-muted">
                لا توجد محاضرات مجدولة لك اليوم.
              </div>
            ) : (
              <div className="space-y-3">
                {todaySlots.map((slot) => (
                  <div
                    key={slot._id}
                    className="rounded-2xl bg-input ring-1 ring-white/[0.06] hover:ring-white/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-ink text-sm">{slot.course?.name}</span>
                        <Badge tone={slot.type === 'PRACTICAL' ? 'amber' : 'blue'}>
                          {getCourseTypeLabelAr(slot.type)}
                        </Badge>
                      </div>
                      <p className="text-xs text-ink-muted">
                        {slot.stage?.name} — {slot.stage?.section || 'الشعبة (1)'}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 text-xs font-bold shrink-0">
                      <span className="flex items-center gap-1.5 text-white" dir="ltr">
                        <Clock className="w-3.5 h-3.5 text-ink-muted" />
                        {formatTimeRangeAr(slot.timeSlot)}
                      </span>
                      <span
                        className="flex items-center gap-1 bg-elevated ring-1 ring-white/[0.08] text-ink px-3 py-1 rounded-full"
                        dir="auto"
                      >
                        <MapPin className="w-3.5 h-3.5 text-ink-muted" />
                        {slot.room?.roomNumber}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* وصول سريع */}
        <Card>
          <CardHeader title="الخدمات الشخصية" />
          <CardBody className="space-y-2.5">
            {[
              { href: '/doctor/my-schedule', label: 'استعراض وطباعة جدولي الأسبوعي' },
              { href: '/doctor/availability', label: 'تحديث أوقات التفرغ والاعتذار' },
              { href: '/doctor/notifications', label: 'مراجعة إشعارات تغيير المواعيد' },
            ].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group flex items-center justify-between px-4 py-3 rounded-2xl bg-input ring-1 ring-white/[0.06] hover:ring-white/20 hover:bg-[#242429] text-sm font-semibold text-ink transition-all"
              >
                <span>{link.label}</span>
                <span className="w-8 h-8 rounded-full bg-elevated-hover text-ink-muted group-hover:bg-accent group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                  <ArrowUpLeft className="w-4 h-4" />
                </span>
              </Link>
            ))}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
