'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarRange, ArrowUpLeft, RotateCcw, Trash2 } from 'lucide-react';
import { api, ApiErrorResponse } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card } from '@/components/ui/Card';
import { Table, ColumnDef } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { getTimetableStatusLabelAr } from '@/lib/utils';
import {
  queryKeys,
  patchTimetableStatus,
  removeTimetableEverywhere,
} from '@/lib/queryKeys';
import { useToastStore } from '@/store/useToastStore';

interface TimetableSummary {
  _id: string;
  department: string;
  branch?: string;
  semester: string;
  academicYear: string;
  effectiveFrom?: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  updatedAt: string;
}

export default function CoordinatorArchivePage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastStore();
  const [deleteTarget, setDeleteTarget] = useState<TimetableSummary | null>(null);

  const { data: timetablesRes, isLoading } = useQuery({
    queryKey: queryKeys.timetables,
    queryFn: async () => (await api.get('/timetables')).data,
  });

  const unpublishMutation = useMutation({
    mutationFn: async (id: string) => (await api.put(`/timetables/${id}/unpublish`)).data,
    onSuccess: (res, id) => {
      patchTimetableStatus(queryClient, id, 'DRAFT', res?.data?.updatedAt);
      showToast(res.message || 'تم إلغاء الاعتماد وإرجاع الجدول إلى مسودة', 'success');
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
      showToast(res.message || 'تم حذف الجدول الدراسي بنجاح', 'success');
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

  const rows: TimetableSummary[] = timetablesRes?.data || [];

  const columns: ColumnDef<TimetableSummary>[] = [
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
              <span>فتح</span>
              <ArrowUpLeft className="w-3.5 h-3.5" />
            </Button>
          </Link>
          {t.status === 'PUBLISHED' && (
            <Button
              variant="outline"
              size="sm"
              isLoading={unpublishMutation.isPending}
              onClick={() => unpublishMutation.mutate(t._id)}
              title="إلغاء الاعتماد وإرجاع لمسودة"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إلغاء الاعتماد</span>
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDeleteTarget(t)}
            className="text-rose-300 bg-rose-500/10 hover:bg-rose-500 hover:text-white"
            aria-label="حذف الجدول"
            title="حذف الجدول"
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
        title="أرشيف وسجل الجداول"
        subtitle="استعراض كافة الجداول المسودة والمعتمدة، وإلغاء اعتمادها أو حذفها"
      />
      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-ink-muted">جاري تحميل الأرشيف...</div>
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
