'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarRange, ArrowUpLeft, RotateCcw, Send, Trash2, Search } from 'lucide-react';
import { api, ApiErrorResponse } from '@/lib/api';
import {
  queryKeys,
  patchTimetableStatus,
  removeTimetableEverywhere,
} from '@/lib/queryKeys';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatsCard } from '@/components/shared/StatsCard';
import { Card, CardBody } from '@/components/ui/Card';
import { Table, ColumnDef } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { getTimetableStatusLabelAr } from '@/lib/utils';
import { useToastStore } from '@/store/useToastStore';

interface AdminTimetableRow {
  _id: string;
  department: string;
  branch?: string;
  semester: string;
  academicYear: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  updatedAt: string;
}

export default function AdminTimetablesPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastStore();

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deleteTarget, setDeleteTarget] = useState<AdminTimetableRow | null>(null);

  const { data: timetablesRes, isLoading } = useQuery({
    queryKey: queryKeys.timetables,
    queryFn: async () => (await api.get('/timetables')).data,
  });

  const { data: deptsRes } = useQuery({
    queryKey: queryKeys.departments,
    queryFn: async () => (await api.get('/departments')).data,
  });

  const publishMutation = useMutation({
    mutationFn: async (id: string) => (await api.put(`/timetables/${id}/publish`)).data,
    onSuccess: (res, id) => {
      patchTimetableStatus(queryClient, id, 'PUBLISHED', res?.data?.updatedAt);
      showToast(res.message || 'تم اعتماد الجدول بنجاح', 'success');
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر اعتماد الجدول', 'error');
    },
  });

  const unpublishMutation = useMutation({
    mutationFn: async (id: string) => (await api.put(`/timetables/${id}/unpublish`)).data,
    onSuccess: (res, id) => {
      patchTimetableStatus(queryClient, id, 'DRAFT', res?.data?.updatedAt);
      showToast(res.message || 'تم إرجاع الجدول إلى حالة المسودة', 'success');
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر إلغاء الاعتماد', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => (await api.delete(`/timetables/${id}`)).data,
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.timetables });
      const prevTimetables = queryClient.getQueryData(queryKeys.timetables);
      const prevTimetable = queryClient.getQueryData(queryKeys.timetable(id));
      removeTimetableEverywhere(queryClient, id);
      setDeleteTarget(null);
      return { id, prevTimetables, prevTimetable };
    },
    onSuccess: (res) => {
      showToast(res.message || 'تم حذف الجدول بنجاح', 'success');
    },
    onError: (err: ApiErrorResponse, _id, context) => {
      if (context?.prevTimetables !== undefined) {
        queryClient.setQueryData(queryKeys.timetables, context.prevTimetables);
      }
      if (context?.prevTimetable !== undefined) {
        queryClient.setQueryData(queryKeys.timetable(context.id), context.prevTimetable);
      }
      showToast(err.message || 'تعذر حذف الجدول', 'error');
    },
  });

  const allRows: AdminTimetableRow[] = useMemo(() => timetablesRes?.data || [], [timetablesRes]);
  const deptNames: string[] = useMemo(() => {
    const fromDepts = (deptsRes?.data || []).map((d: { name: string }) => d.name);
    const fromRows = allRows.map((r) => r.department);
    return Array.from(new Set([...fromDepts, ...fromRows])).filter(Boolean);
  }, [deptsRes, allRows]);

  const rows = allRows.filter((t) => {
    const matchDept = deptFilter === 'ALL' || t.department === deptFilter;
    const matchStatus = statusFilter === 'ALL' || t.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      t.department.toLowerCase().includes(q) ||
      t.semester.toLowerCase().includes(q) ||
      t.academicYear.toLowerCase().includes(q);
    return matchDept && matchStatus && matchSearch;
  });

  const publishedCount = allRows.filter((r) => r.status === 'PUBLISHED').length;
  const draftCount = allRows.filter((r) => r.status === 'DRAFT').length;

  const columns: ColumnDef<AdminTimetableRow>[] = [
    {
      key: 'department',
      header: 'القسم والفرع',
      render: (t) => (
        <div>
          <p className="font-bold text-ink">{t.department}</p>
          {t.branch && <p className="text-xs text-ink-muted">{t.branch}</p>}
        </div>
      ),
    },
    {
      key: 'semester',
      header: 'الفصل والعام الدراسي',
      render: (t) => (
        <span className="text-xs sm:text-sm font-medium text-[#d4d4d8]">
          {t.semester} ({t.academicYear})
        </span>
      ),
    },
    {
      key: 'status',
      header: 'الحالة',
      render: (t) => (
        <Badge tone={t.status === 'PUBLISHED' ? 'emerald' : t.status === 'ARCHIVED' ? 'slate' : 'amber'}>
          {getTimetableStatusLabelAr(t.status)}
        </Badge>
      ),
    },
    {
      key: 'updatedAt',
      header: 'آخر تحديث',
      render: (t) => (
        <span className="text-xs text-ink-muted tabular-nums">
          {new Date(t.updatedAt).toLocaleDateString('ar-IQ')}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'الإجراءات',
      render: (t) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <Link href={`/coordinator/timetable/editor?id=${t._id}`}>
            <Button variant="secondary" size="sm">
              <CalendarRange className="w-3.5 h-3.5" />
              <span>معاينة</span>
              <ArrowUpLeft className="w-3.5 h-3.5" />
            </Button>
          </Link>
          {t.status === 'PUBLISHED' ? (
            <Button
              variant="outline"
              size="sm"
              isLoading={unpublishMutation.isPending}
              onClick={() => unpublishMutation.mutate(t._id)}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إلغاء الاعتماد</span>
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              isLoading={publishMutation.isPending}
              onClick={() => publishMutation.mutate(t._id)}
            >
              <Send className="w-3.5 h-3.5" />
              <span>اعتماد</span>
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDeleteTarget(t)}
            className="text-rose-300 bg-rose-500/10 hover:bg-rose-500 hover:text-white"
            aria-label="حذف الجدول"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="مراقبة الجداول عبر الأقسام"
        subtitle="متابعة مركزية لحالة الجداول المسودة والمعتمدة لجميع أقسام الكلية والجامعة"
      />

      <div className="mb-6 grid grid-cols-1 gap-3 xs:grid-cols-3 sm:gap-4">
        <StatsCard
          index={0}
          label="إجمالي الجداول"
          value={allRows.length}
          icon={<CalendarRange className="w-5 h-5" />}
          tone="focal"
        />
        <StatsCard
          index={1}
          label="المعتمدة والمنشورة"
          value={publishedCount}
          icon={<Send className="w-5 h-5" />}
          tone="emerald"
        />
        <StatsCard
          index={2}
          label="قيد الإعداد (مسودة)"
          value={draftCount}
          icon={<RotateCcw className="w-5 h-5" />}
          tone="amber"
        />
      </div>

      <Card>
        <CardBody className="border-b border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="absolute start-3.5 top-3.5 h-4 w-4 text-ink-muted" />
            <input
              type="search"
              suppressHydrationWarning
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالقسم أو الفصل..."
              className="h-11 w-full rounded-full bg-input pe-4 ps-10 text-sm text-ink ring-1 ring-white/[0.08] placeholder-[#4e4e54] focus:outline-none focus:ring-accent-hover/70"
            />
          </div>
          <Select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'جميع الأقسام' },
              ...deptNames.map((name) => ({ value: name, label: name })),
            ]}
          />
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'جميع الحالات' },
              { value: 'PUBLISHED', label: 'المعتمدة والمنشورة فقط' },
              { value: 'DRAFT', label: 'المسودات فقط' },
            ]}
          />
        </CardBody>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-ink-muted">جاري تحميل الجداول...</div>
        ) : (
          <Table columns={columns} data={rows} rowKey={(t) => t._id} />
        )}
      </Card>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
        title="تأكيد حذف الجدول"
        message={`هل أنت متأكد من حذف جدول "${deleteTarget?.department}" (${deleteTarget?.semester}) نهائياً؟`}
        confirmLabel="نعم، احذف الجدول"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
