'use client';

import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Eye, ArrowLeft, UserCheck, Clock3, Globe } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Table, ColumnDef } from '@/components/ui/Table';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { DAYS_AR, cn, getRoleLabelAr } from '@/lib/utils';
import { useAuthStore } from '@/store/useAuthStore';
import { useIsClient } from '@/hooks/useIsClient';

interface AuditRow {
  _id: string;
  userName: string;
  userRole: string;
  action: string;
  entityType: string;
  description: string;
  changes?: { before?: unknown; after?: unknown };
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

const ACTION_LABEL: Record<string, string> = {
  SLOT_RESCHEDULED: 'تعديل موعد محاضرة',
  SLOT_ADDED: 'إضافة محاضرة للجدول',
  SLOT_DELETED: 'حذف محاضرة من الجدول',
  TIMETABLE_PUBLISHED: 'اعتماد ونشر جدول',
  TIMETABLE_UNPUBLISHED: 'إلغاء اعتماد جدول',
  TIMETABLE_DELETED: 'حذف جدول دراسي',
  TIMETABLE_GENERATED: 'توليد جدول آلي',
  ROOM_CREATED: 'إضافة قاعة',
  ROOM_UPDATED: 'تعديل قاعة',
  ROOM_DELETED: 'حذف قاعة',
  DEPARTMENT_CREATED: 'إنشاء قسم علمي',
  DEPARTMENT_UPDATED: 'تحديث قسم علمي',
  DEPARTMENT_DELETED: 'حذف قسم علمي',
  ORGANIZATION_CREATED: 'إضافة مؤسسة للمنصة',
  ORGANIZATION_UPDATED: 'تحديث بيانات مؤسسة',
  ORGANIZATION_DELETED: 'حذف مؤسسة',
  USER_CREATED: 'إنشاء حساب مستخدم',
  USER_UPDATED: 'تحديث حساب مستخدم',
  SETTINGS_UPDATED: 'تحديث إعدادات الدوام',
  USER_LOGIN: 'تسجيل دخول',
};

const FIELD_LABELS_AR: Record<string, string> = {
  fullName: 'الاسم الكامل',
  name: 'الاسم',
  email: 'البريد الإلكتروني',
  role: 'الصلاحية',
  department: 'القسم العلمي',
  branch: 'الفرع',
  code: 'الرمز',
  isActive: 'حالة الحساب / التفعيل',
  isAvailable: 'توفر القاعة',
  roomNumber: 'اسم / رقم القاعة',
  building: 'المبنى',
  capacity: 'السعة الاستيعابية',
  roomType: 'نوع القاعة',
  features: 'التجهيزات',
  maxDepartments: 'الحد الأقصى للأقسام',
  contactEmail: 'بريد التواصل',
  dayOfWeek: 'اليوم',
  timeSlot: 'الفترة الزمنية',
  status: 'الحالة',
  universityName: 'اسم المؤسسة',
  academicYear: 'العام الدراسي',
  defaultSemester: 'الفصل الدراسي',
  workingDays: 'أيام الدوام',
  periods: 'الفترات الزمنية',
};

const HIDDEN_AUDIT_FIELDS = new Set(['_id', '__v', 'createdAt', 'updatedAt', 'password', 'stats', 'organization']);

function formatAuditValue(key: string, val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'مفعّل / متاح' : 'معطّل / غير متاح';
  if (key === 'role' && typeof val === 'string') return getRoleLabelAr(val);
  if (key === 'roomType') return val === 'LAB' ? 'مختبر عملي' : 'قاعة نظرية';
  if (key === 'status') {
    if (val === 'PUBLISHED') return 'معتمد ومنشور';
    if (val === 'DRAFT') return 'مسودة';
    if (val === 'ARCHIVED') return 'مؤرشف';
  }
  if (key === 'dayOfWeek' && typeof val === 'number') return DAYS_AR[val] || String(val);
  if (Array.isArray(val)) {
    if (val.length === 0) return 'لا يوجد';
    if (key === 'workingDays') return val.map((d) => DAYS_AR[Number(d)] ?? d).join('، ');
    if (key === 'periods') return `${val.length} فترة زمنية`;
    return val.map((item) => (typeof item === 'object' ? 'عنصر' : String(item))).join('، ');
  }
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function buildAuditDiffRows(changes?: { before?: unknown; after?: unknown }) {
  const beforeObj =
    changes?.before && typeof changes.before === 'object' && !Array.isArray(changes.before)
      ? (changes.before as Record<string, unknown>)
      : null;
  const afterObj =
    changes?.after && typeof changes.after === 'object' && !Array.isArray(changes.after)
      ? (changes.after as Record<string, unknown>)
      : null;

  if (!beforeObj && !afterObj) return [];

  const keys = Array.from(
    new Set([...Object.keys(beforeObj || {}), ...Object.keys(afterObj || {})])
  ).filter((k) => !HIDDEN_AUDIT_FIELDS.has(k));

  return keys.map((key) => {
    const beforeVal = beforeObj?.[key];
    const afterVal = afterObj?.[key];
    const changed = Boolean(beforeObj && afterObj && JSON.stringify(beforeVal) !== JSON.stringify(afterVal));
    return {
      key,
      label: FIELD_LABELS_AR[key] || key,
      beforeText: beforeObj ? formatAuditValue(key, beforeVal) : null,
      afterText: afterObj ? formatAuditValue(key, afterVal) : null,
      changed,
    };
  });
}

export default function AdminAuditLogsPage() {
  const isClient = useIsClient();
  const { user, isHydrated } = useAuthStore();
  const isSuper = isClient && isHydrated && user?.role === 'SUPER_ADMIN';

  const [entityFilter, setEntityFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [orgFilter, setOrgFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<AuditRow | null>(null);

  const { data: orgsRes } = useQuery({
    queryKey: queryKeys.organizations,
    enabled: isSuper,
    queryFn: async () => (await api.get('/organizations')).data,
  });
  const orgsList: Array<{ _id: string; name: string }> = useMemo(
    () => orgsRes?.data || [],
    [orgsRes]
  );

  const { data: logsRes, isLoading } = useQuery({
    queryKey: queryKeys.auditLogs(page, entityFilter, actionFilter, search, orgFilter),
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (entityFilter) params.set('entityType', entityFilter);
      if (actionFilter) params.set('action', actionFilter);
      if (isSuper && orgFilter) params.set('organizationId', orgFilter);
      if (search.trim()) params.set('q', search.trim());
      return (await api.get(`/audit-logs?${params.toString()}`)).data;
    },
  });

  const logs: AuditRow[] = logsRes?.data || [];
  const total: number = logsRes?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / 20));

  const columns: ColumnDef<AuditRow>[] = [
    {
      key: 'createdAt',
      header: 'التاريخ والوقت',
      render: (r) => (
        <span className="text-xs text-ink-muted tabular-nums whitespace-nowrap">
          {new Date(r.createdAt).toLocaleString('ar-IQ')}
        </span>
      ),
    },
    {
      key: 'userName',
      header: 'المسؤول',
      render: (r) => (
        <div>
          <p className="font-semibold text-ink text-xs sm:text-sm">{r.userName}</p>
          <p className="text-[11px] text-ink-muted">{getRoleLabelAr(r.userRole)}</p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'نوع العملية',
      render: (r) => <Badge tone="focal">{ACTION_LABEL[r.action] || r.action}</Badge>,
    },
    {
      key: 'description',
      header: 'التفاصيل',
      render: (r) => <span className="text-xs sm:text-sm text-[#d4d4d8]">{r.description}</span>,
    },
    {
      key: 'inspect',
      header: 'معاينة',
      render: (r) => (
        <Button
          variant="secondary"
          size="icon"
          onClick={() => setSelectedLog(r)}
          aria-label="معاينة التفاصيل"
          title="معاينة التغييرات والبيانات التقنية"
        >
          <Eye className="w-3.5 h-3.5" />
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="سجل الرقابة والعمليات"
        subtitle={
          isSuper
            ? 'متابعة جميع الأنشطة الحساسة وإدارة المؤسسات والحسابات على مستوى المنصة'
            : 'التتبع الزمني الكامل لكافة التغييرات على الأقسام والجداول والقاعات والحسابات داخل مؤسستك'
        }
      />

      <Card>
        <CardBody className="grid grid-cols-1 gap-3 border-b border-white/[0.06] sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="absolute start-3.5 top-3.5 h-4 w-4 text-ink-muted" />
            <input
              type="search"
              suppressHydrationWarning
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="ابحث بالمسؤول أو الوصف..."
              className="h-11 w-full rounded-full bg-input pe-4 ps-10 text-sm text-ink ring-1 ring-white/[0.08] placeholder-[#4e4e54] focus:outline-none focus:ring-accent-hover/70"
            />
          </div>

          {isSuper && (
            <Select
              value={orgFilter}
              onChange={(e) => {
                setOrgFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: 'جميع المؤسسات' },
                ...orgsList.map((o) => ({ value: o._id, label: o.name })),
              ]}
            />
          )}

          <Select
            value={entityFilter}
            onChange={(e) => {
              setEntityFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'جميع أنواع السجلات' },
              ...(isSuper ? [{ value: 'Organization', label: 'المؤسسات والكليات' }] : []),
              { value: 'User', label: 'الحسابات والمدراء' },
              { value: 'Department', label: 'الأقسام العلمية' },
              { value: 'Timetable', label: 'تغييرات الجداول' },
              { value: 'Room', label: 'إدارة القاعات' },
              { value: 'System', label: 'إعدادات النظام' },
            ]}
          />
          <Select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'جميع الإجراءات' },
              ...Object.entries(ACTION_LABEL).map(([value, label]) => ({ value, label })),
            ]}
          />
          {!isSuper && (
            <div className="flex items-center justify-end text-xs text-ink-muted tabular-nums">
              إجمالي السجلات: {total}
            </div>
          )}
        </CardBody>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-ink-muted">جاري تحميل سجل الرقابة...</div>
        ) : (
          <Table columns={columns} data={logs} rowKey={(r) => r._id} />
        )}

        <div className="flex flex-col gap-3 border-t border-white/[0.06] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="text-xs tabular-nums text-ink-muted">
            صفحة {page} من {totalPages} ({total} سجل)
          </span>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex-1 sm:flex-none"
            >
              السابق
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="flex-1 sm:flex-none"
            >
              التالي
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="تفاصيل حركة الرقابة"
        maxWidthClass="max-w-xl"
      >
        {selectedLog && (() => {
          const diffRows = buildAuditDiffRows(selectedLog.changes);
          const hasBoth = Boolean(selectedLog.changes?.before && selectedLog.changes?.after);
          const visibleRows = hasBoth
            ? diffRows.filter((r) => r.changed).length > 0
              ? diffRows.filter((r) => r.changed)
              : diffRows
            : diffRows;

          return (
            <div className="space-y-4">
              {/* بطاقة الملخص */}
              <div className="rounded-2xl bg-input p-4 ring-1 ring-white/[0.06] space-y-3">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <Badge tone="focal">
                    {ACTION_LABEL[selectedLog.action] || selectedLog.action}
                  </Badge>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted tabular-nums">
                    <Clock3 className="w-3.5 h-3.5" />
                    <span>{new Date(selectedLog.createdAt).toLocaleString('ar-IQ')}</span>
                  </span>
                </div>

                <p className="text-sm font-bold text-ink leading-relaxed">
                  {selectedLog.description}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/[0.06] text-xs">
                  <div className="flex items-center gap-2 text-[#d4d4d8]">
                    <UserCheck className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                    <span className="truncate">
                      {selectedLog.userName}{' '}
                      <span className="text-ink-muted">({getRoleLabelAr(selectedLog.userRole)})</span>
                    </span>
                  </div>
                  {selectedLog.ipAddress && (
                    <div className="flex items-center gap-2 text-ink-muted sm:justify-end">
                      <Globe className="w-3.5 h-3.5 shrink-0" />
                      <span>عنوان الاتصال:</span>
                      <span className="font-mono text-[#d4d4d8]" dir="ltr">
                        {selectedLog.ipAddress}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* مقارنة التغييرات بشكل منسق ومفهوم */}
              {visibleRows.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-ink-muted px-1">
                    {hasBoth
                      ? 'الحقول التي تم تعديلها'
                      : selectedLog.changes?.before
                        ? 'بيانات السجل قبل الحذف'
                        : 'البيانات المسجلة'}
                  </p>
                  <div className="divide-y divide-white/[0.05] rounded-2xl bg-[#1a1a1e] ring-1 ring-white/[0.06] overflow-hidden">
                    {visibleRows.map((row) => (
                      <div
                        key={row.key}
                        className={cn(
                          'flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 text-xs',
                          row.changed && 'bg-white/[0.02]'
                        )}
                      >
                        <span className="font-semibold text-ink-muted shrink-0">{row.label}</span>
                        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                          {row.beforeText !== null && (
                            <span
                              className={cn(
                                'px-2.5 py-1 rounded-full font-semibold',
                                row.changed
                                  ? 'bg-rose-500/10 text-rose-300 ring-1 ring-rose-400/20 line-through opacity-85'
                                  : 'bg-elevated text-[#d4d4d8]'
                              )}
                            >
                              {row.beforeText}
                            </span>
                          )}
                          {row.beforeText !== null && row.afterText !== null && (
                            <ArrowLeft className="w-3.5 h-3.5 text-[#787882] shrink-0" />
                          )}
                          {row.afterText !== null && (
                            <span
                              className={cn(
                                'px-2.5 py-1 rounded-full font-semibold',
                                row.changed
                                  ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/25'
                                  : 'bg-elevated text-ink'
                              )}
                            >
                              {row.afterText}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <Button variant="secondary" size="sm" onClick={() => setSelectedLog(null)}>
                  إغلاق
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
