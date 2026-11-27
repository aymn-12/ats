'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Building2, Users, CalendarCheck2, Layers, ShieldCheck, ArrowUpLeft } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatsCard } from '@/components/shared/StatsCard';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/store/useAuthStore';
import { useIsClient } from '@/hooks/useIsClient';

interface DeptSummary {
  _id: string;
  name: string;
  code?: string;
  isActive: boolean;
  stats?: {
    coordinatorsCount: number;
    doctorsCount: number;
    stagesCount: number;
    coursesCount: number;
    publishedTimetables: number;
    draftTimetables: number;
  };
}

interface OrgSummary {
  _id: string;
  name: string;
  code?: string;
  isActive: boolean;
  stats?: {
    departmentsCount: number;
    adminsCount: number;
    usersCount: number;
    roomsCount: number;
    timetablesCount: number;
  };
}

export default function AdminDashboardPage() {
  const isClient = useIsClient();
  const { user, isHydrated } = useAuthStore();
  const isSuper = isClient && isHydrated && user?.role === 'SUPER_ADMIN';

  const { data: orgsRes, isLoading: orgsLoading } = useQuery({
    queryKey: queryKeys.organizations,
    enabled: isSuper,
    queryFn: async () => (await api.get('/organizations')).data,
  });

  const { data: deptsRes, isLoading: deptsLoading } = useQuery({
    queryKey: queryKeys.departments,
    enabled: !isSuper,
    queryFn: async () => (await api.get('/departments')).data,
  });

  const { data: roomsRes, isLoading: roomsLoading } = useQuery({
    queryKey: queryKeys.rooms,
    enabled: !isSuper,
    queryFn: async () => (await api.get('/rooms')).data,
  });

  const { data: usersRes, isLoading: usersLoading } = useQuery({
    queryKey: queryKeys.users,
    enabled: !isSuper,
    queryFn: async () => (await api.get('/auth/users')).data,
  });

  const { data: timetablesRes } = useQuery({
    queryKey: queryKeys.timetables,
    enabled: !isSuper,
    queryFn: async () => (await api.get('/timetables')).data,
  });

  const { data: logsRes } = useQuery({
    queryKey: queryKeys.auditLogs(1, '', '', '', ''),
    queryFn: async () => (await api.get('/audit-logs?limit=6&page=1')).data,
  });

  const { data: healthRes } = useQuery({
    queryKey: queryKeys.systemHealth,
    queryFn: async () => (await api.get('/health')).data,
  });

  const isHealthy = healthRes?.status === 'UP';

  // حسابات مدير المنصة (Super Admin)
  const organizations: OrgSummary[] = orgsRes?.data || [];
  const activeOrgsCount = organizations.filter((o) => o.isActive).length;
  const totalOrgAdmins = organizations.reduce((s, o) => s + (o.stats?.adminsCount ?? 0), 0);
  const totalOrgDepts = organizations.reduce((s, o) => s + (o.stats?.departmentsCount ?? 0), 0);
  const totalOrgTimetables = organizations.reduce((s, o) => s + (o.stats?.timetablesCount ?? 0), 0);

  // حسابات مدير المؤسسة (Institution Admin)
  const departments: DeptSummary[] = deptsRes?.data || [];
  const activeDeptsCount = departments.filter((d) => d.isActive).length;
  const roomsCount = roomsRes?.count ?? roomsRes?.data?.length ?? 0;
  const labsCount = (roomsRes?.data || []).filter((r: { roomType: string }) => r.roomType === 'LAB').length;
  const usersCount = usersRes?.count ?? usersRes?.data?.length ?? 0;
  const publishedCount = (timetablesRes?.data || []).filter(
    (t: { status: string }) => t.status === 'PUBLISHED'
  ).length;

  const quickActions = isSuper
    ? [
        { href: '/admin/organizations', label: 'إدارة المؤسسات والكليات المشتركة' },
        { href: '/admin/users', label: 'إدارة مدراء المؤسسات والصلاحيات' },
        { href: '/admin/audit-logs', label: 'مراجعة سجل الرقابة والأمان على المنصة' },
      ]
    : [
        { href: '/admin/departments', label: 'إدارة الأقسام العلمية' },
        { href: '/admin/rooms', label: 'إدارة القاعات والمختبرات وسعاتها' },
        { href: '/admin/users', label: 'إضافة وتفعيل حسابات المقررين والأساتذة' },
        { href: '/admin/timetables', label: 'مراقبة الجداول عبر أقسام المؤسسة' },
        { href: '/admin/settings', label: 'تخصيص ساعات الدوام والفترات الزمنية' },
        { href: '/admin/audit-logs', label: 'استعراض سجل الرقابة والعمليات' },
      ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={isSuper ? 'لوحة قيادة المنصة' : 'لوحة معلومات مدير المؤسسة'}
        subtitle={
          isSuper
            ? 'إدارة المؤسسات والكليات المشتركة وتعيين مدرائها ومتابعة استقرار المنظومة'
            : 'إشراف مركزي على أقسام مؤسستك، القاعات، الكادر، وجاهزية الجداول'
        }
        action={
          <Badge tone={isHealthy ? 'emerald' : 'amber'}>
            {isHealthy ? 'الخادم والخدمات متصلان' : 'فحص الحالة...'}
          </Badge>
        }
      />

      {/* مؤشرات الأداء */}
      {isSuper ? (
        <div className="grid grid-cols-1 gap-3 xs:grid-cols-2 sm:gap-4 xl:grid-cols-4">
          <StatsCard
            index={0}
            label="المؤسسات والكليات"
            value={orgsLoading ? '—' : organizations.length}
            hint={`${activeOrgsCount} مؤسسة نشطة حالياً`}
            icon={<Building2 className="w-5 h-5" />}
            tone="focal"
          />
          <StatsCard
            index={1}
            label="مدراء المؤسسات"
            value={orgsLoading ? '—' : totalOrgAdmins}
            hint="مسؤولو إدارة الكليات والجامعات"
            icon={<Users className="w-5 h-5" />}
            tone="blue"
          />
          <StatsCard
            index={2}
            label="الأقسام والجداول بالمنصة"
            value={orgsLoading ? '—' : totalOrgDepts}
            hint={`تضم ${totalOrgTimetables} جدولاً دراسياً`}
            icon={<Layers className="w-5 h-5" />}
            tone="navy"
          />
          <StatsCard
            index={3}
            label="جاهزية خدمات المنصة"
            value={isHealthy ? 'مستقر' : 'قيد الفحص'}
            hint="قاعدة البيانات ومحرك الجدولة"
            icon={<ShieldCheck className="w-5 h-5" />}
            tone={isHealthy ? 'emerald' : 'amber'}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 xs:grid-cols-2 sm:gap-4 xl:grid-cols-4">
          <StatsCard
            index={0}
            label="الأقسام العلمية"
            value={deptsLoading ? '—' : departments.length}
            hint={`${activeDeptsCount} قسم نشط ومستقل`}
            icon={<Layers className="w-5 h-5" />}
            tone="focal"
          />
          <StatsCard
            index={1}
            label="القاعات والمختبرات"
            value={roomsLoading ? '—' : roomsCount}
            hint={`منها ${labsCount} مختبر تخصصي`}
            icon={<Building2 className="w-5 h-5" />}
            tone="blue"
          />
          <StatsCard
            index={2}
            label="حسابات الكادر المسجلة"
            value={usersLoading ? '—' : usersCount}
            hint="مقررون وأساتذة المؤسسة"
            icon={<Users className="w-5 h-5" />}
            tone="navy"
          />
          <StatsCard
            index={3}
            label="الجداول المعتمدة والمنشورة"
            value={publishedCount}
            hint={`من أصل ${timetablesRes?.count ?? 0} جدول مسجل`}
            icon={<CalendarCheck2 className="w-5 h-5" />}
            tone="emerald"
          />
        </div>
      )}

      {/* النظرة التنفيذية (المؤسسات لمدير المنصة / الأقسام لمدير المؤسسة) */}
      {isSuper ? (
        <Card>
          <CardHeader
            title="المؤسسات والكليات المشتركة"
            subtitle="متابعة حالة الاشتراك والمدراء وحجم الاستخدام لكل مؤسسة"
            action={
              <Link
                href="/admin/organizations"
                className="text-xs font-bold text-ink bg-elevated ring-1 ring-white/[0.08] hover:bg-accent hover:text-white px-3.5 py-1.5 rounded-full transition-colors"
              >
                إدارة المؤسسات
              </Link>
            }
          />
          <CardBody className="p-0">
            {orgsLoading ? (
              <div className="p-5 space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : organizations.length === 0 ? (
              <p className="py-10 text-center text-sm text-ink-muted">لا توجد مؤسسات مضافة بعد</p>
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {organizations.map((org) => {
                  const hasAdmin = (org.stats?.adminsCount ?? 0) > 0;
                  return (
                    <div
                      key={org._id}
                      className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-ink break-anywhere">
                            {org.name}
                          </span>
                          {org.code && (
                            <span className="rounded-full bg-elevated px-2 py-0.5 text-[10px] font-mono text-[#d4d4d8] ring-1 ring-white/[0.08]">
                              {org.code}
                            </span>
                          )}
                          {!hasAdmin && <Badge tone="amber">ينقصها مدير مؤسسة</Badge>}
                        </div>
                        <p className="mt-1 text-xs text-ink-muted tabular-nums">
                          مدراء: {org.stats?.adminsCount ?? 0} • أقسام: {org.stats?.departmentsCount ?? 0} • كادر:{' '}
                          {org.stats?.usersCount ?? 0} • جداول: {org.stats?.timetablesCount ?? 0}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge tone={org.isActive ? 'emerald' : 'red'}>
                          {org.isActive ? 'اشتراك نشط' : 'معلّق'}
                        </Badge>
                        <Link href="/admin/organizations">
                          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-elevated text-[#d4d4d8] ring-1 ring-white/[0.08] hover:bg-accent hover:text-white transition-colors">
                            <ArrowUpLeft className="w-4 h-4" />
                          </span>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHeader
            title="جاهزية الأقسام العلمية"
            subtitle="تحقق فوري من توفر مقرّر وأساتذة وجدول معتمد لكل قسم"
            action={
              <Link
                href="/admin/departments"
                className="text-xs font-bold text-ink bg-elevated ring-1 ring-white/[0.08] hover:bg-accent hover:text-white px-3.5 py-1.5 rounded-full transition-colors"
              >
                إدارة الأقسام
              </Link>
            }
          />
          <CardBody className="p-0">
            {deptsLoading ? (
              <div className="p-5 space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : departments.length === 0 ? (
              <p className="py-10 text-center text-sm text-ink-muted">لا توجد أقسام مضافة بعد</p>
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {departments.map((dept) => {
                  const stats = dept.stats;
                  const hasCoord = (stats?.coordinatorsCount ?? 0) > 0;
                  const hasPub = (stats?.publishedTimetables ?? 0) > 0;
                  return (
                    <div
                      key={dept._id}
                      className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-ink break-anywhere">
                            {dept.name}
                          </span>
                          {!dept.isActive && <Badge tone="red">مجمّد</Badge>}
                          {!hasCoord && <Badge tone="amber">ينقصه مقرّر قسم</Badge>}
                        </div>
                        <p className="mt-1 text-xs text-ink-muted tabular-nums">
                          مقررون: {stats?.coordinatorsCount ?? 0} • أساتذة: {stats?.doctorsCount ?? 0} • شُعب:{' '}
                          {stats?.stagesCount ?? 0} • مواد: {stats?.coursesCount ?? 0}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge tone={hasPub ? 'emerald' : 'slate'}>
                          {hasPub ? `منشور (${stats?.publishedTimetables})` : 'غير منشور'}
                        </Badge>
                        <Link href="/admin/timetables">
                          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-elevated text-[#d4d4d8] ring-1 ring-white/[0.08] hover:bg-accent hover:text-white transition-colors">
                            <ArrowUpLeft className="w-4 h-4" />
                          </span>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
        {/* روابط سريعة */}
        <Card className="lg:col-span-1">
          <CardHeader title="إجراءات الإدارة السريعة" subtitle="الوصول المباشر لوحدات التهيئة" />
          <CardBody className="space-y-2.5">
            {quickActions.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-input px-4 py-3 text-sm font-semibold text-ink ring-1 ring-white/[0.06] transition-all hover:bg-[#242429] hover:ring-white/20"
              >
                <span className="break-anywhere">{item.label}</span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-elevated-hover text-ink-muted transition-colors group-hover:bg-accent group-hover:text-white">
                  <ArrowUpLeft className="w-4 h-4" />
                </span>
              </Link>
            ))}
          </CardBody>
        </Card>

        {/* أحدث حركات الرقابة */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="أحدث حركات سجل الرقابة"
            subtitle="تتبع التعديلات الإدارية والأكاديمية الأخيرة"
            action={
              <Link
                href="/admin/audit-logs"
                className="text-xs font-bold text-ink bg-elevated ring-1 ring-white/[0.08] hover:bg-accent hover:text-white px-3.5 py-1.5 rounded-full transition-colors"
              >
                عرض السجل الكامل
              </Link>
            }
          />
          <CardBody className="p-0">
            {!logsRes ? (
              <div className="p-5 space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : logsRes.data?.length === 0 ? (
              <p className="py-10 text-center text-sm text-ink-muted">لا توجد حركات مسجلة حتى الآن</p>
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {logsRes.data.map(
                  (log: {
                    _id: string;
                    userName: string;
                    description: string;
                    createdAt: string;
                    entityType: string;
                  }) => (
                    <div
                      key={log._id}
                      className="flex items-start justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-row-hover sm:items-center sm:gap-4 sm:px-5"
                    >
                      <div className="min-w-0">
                        <p className="break-anywhere text-sm font-semibold text-ink">
                          {log.description}
                        </p>
                        <p className="mt-0.5 break-anywhere text-xs leading-relaxed text-ink-muted">
                          بواسطة: {log.userName} • {new Date(log.createdAt).toLocaleString('ar-IQ')}
                        </p>
                      </div>
                      <Badge tone="slate" className="shrink-0">
                        {log.entityType === 'Organization'
                          ? 'مؤسسة'
                          : log.entityType === 'Timetable'
                            ? 'جدول'
                            : log.entityType === 'Room'
                              ? 'قاعة'
                              : log.entityType === 'Department'
                                ? 'قسم'
                                : log.entityType === 'User'
                                  ? 'حساب'
                                  : 'النظام'}
                      </Badge>
                    </div>
                  )
                )}
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
