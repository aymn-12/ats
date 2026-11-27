'use client';

import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Search, Power, Layers, RotateCcw } from 'lucide-react';
import { api, ApiErrorResponse } from '@/lib/api';
import { queryKeys, upsertInListCache, removeFromListCache } from '@/lib/queryKeys';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Table, ColumnDef } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useToastStore } from '@/store/useToastStore';

export interface DepartmentTenant {
  _id: string;
  name: string;
  organization?: string;
  code?: string;
  branch?: string;
  description?: string;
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

type ReadinessFilter = 'ALL' | 'PUBLISHED' | 'DRAFT' | 'NO_TIMETABLE' | 'NO_COORDINATOR';
type SortOption = 'READINESS' | 'NAME' | 'STAGES';

export default function AdminDepartmentsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PAUSED'>('ALL');
  const [readinessFilter, setReadinessFilter] = useState<ReadinessFilter>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('READINESS');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentTenant | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DepartmentTenant | null>(null);

  const [form, setForm] = useState({
    name: '',
    code: '',
    branch: '',
    description: '',
    isActive: true,
  });

  const { data: deptsRes, isLoading } = useQuery({
    queryKey: queryKeys.departments,
    queryFn: async () => (await api.get('/departments')).data,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        branch: form.branch.trim(),
        description: form.description.trim(),
        isActive: form.isActive,
      };
      if (editingDept) {
        return (await api.put(`/departments/${editingDept._id}`, payload)).data;
      }
      return (await api.post('/departments', payload)).data;
    },
    onSuccess: (res) => {
      upsertInListCache(queryClient, queryKeys.departments, res?.data, 'end');
      showToast(res.message || 'تم حفظ بيانات القسم بنجاح', 'success');
      setModalOpen(false);
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر حفظ القسم', 'error');
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (dept: DepartmentTenant) =>
      (await api.put(`/departments/${dept._id}`, { isActive: !dept.isActive })).data,
    onMutate: async (dept) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.departments });
      const prev = queryClient.getQueryData(queryKeys.departments);
      upsertInListCache(
        queryClient,
        queryKeys.departments,
        { ...dept, isActive: !dept.isActive },
        'end'
      );
      return { prev };
    },
    onSuccess: (res) => {
      upsertInListCache(queryClient, queryKeys.departments, res?.data, 'end');
      showToast(res.message || 'تم تحديث حالة القسم', 'success');
    },
    onError: (err: ApiErrorResponse, _dept, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(queryKeys.departments, context.prev);
      }
      showToast(err.message || 'تعذر تغيير حالة القسم', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => (await api.delete(`/departments/${id}`)).data,
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.departments });
      const prev = queryClient.getQueryData(queryKeys.departments);
      removeFromListCache(queryClient, queryKeys.departments, id);
      setDeleteTarget(null);
      return { prev };
    },
    onSuccess: (res) => {
      showToast(res.message || 'تم حذف القسم بنجاح', 'success');
    },
    onError: (err: ApiErrorResponse, _id, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(queryKeys.departments, context.prev);
      }
      showToast(err.message || 'تعذر حذف القسم لوجود بيانات مرتبطة به', 'error');
    },
  });

  const openCreate = () => {
    setEditingDept(null);
    setForm({
      name: '',
      code: '',
      branch: '',
      description: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (d: DepartmentTenant) => {
    setEditingDept(d);
    setForm({
      name: d.name,
      code: d.code || '',
      branch: d.branch || '',
      description: d.description || '',
      isActive: d.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showToast('يرجى إدخال اسم القسم العلمي', 'warning');
      return;
    }
    saveMutation.mutate();
  };

  const allDepartments: DepartmentTenant[] = useMemo(() => deptsRes?.data || [], [deptsRes]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== 'ALL' ||
    readinessFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setReadinessFilter('ALL');
  };

  const departments = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = allDepartments.filter((d) => {
      const matchStatus =
        statusFilter === 'ALL' || (statusFilter === 'ACTIVE' ? d.isActive : !d.isActive);

      const pub = d.stats?.publishedTimetables ?? 0;
      const draft = d.stats?.draftTimetables ?? 0;
      const coords = d.stats?.coordinatorsCount ?? 0;
      const matchReadiness =
        readinessFilter === 'ALL' ||
        (readinessFilter === 'PUBLISHED' && pub > 0) ||
        (readinessFilter === 'DRAFT' && draft > 0 && pub === 0) ||
        (readinessFilter === 'NO_TIMETABLE' && pub === 0 && draft === 0) ||
        (readinessFilter === 'NO_COORDINATOR' && coords === 0);

      const matchSearch =
        !q ||
        d.name.toLowerCase().includes(q) ||
        (d.code && d.code.toLowerCase().includes(q)) ||
        (d.branch && d.branch.toLowerCase().includes(q));

      return matchStatus && matchReadiness && matchSearch;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'NAME') {
        return a.name.localeCompare(b.name, 'ar');
      }
      if (sortBy === 'STAGES') {
        return (b.stats?.stagesCount ?? 0) - (a.stats?.stagesCount ?? 0);
      }
      const score = (d: DepartmentTenant) =>
        (d.stats?.publishedTimetables ?? 0) * 100 +
        (d.stats?.draftTimetables ?? 0) * 30 +
        (d.stats?.coordinatorsCount ?? 0) * 10 +
        (d.stats?.stagesCount ?? 0) * 2 +
        (d.stats?.coursesCount ?? 0);
      return score(b) - score(a);
    });
  }, [allDepartments, statusFilter, readinessFilter, search, sortBy]);

  const missingCoordinatorCount = useMemo(
    () => allDepartments.filter((d) => (d.stats?.coordinatorsCount ?? 0) === 0).length,
    [allDepartments]
  );

  const columns: ColumnDef<DepartmentTenant>[] = [
    {
      key: 'name',
      header: 'القسم العلمي',
      render: (d) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-ink break-anywhere">{d.name}</span>
            {d.code && (
              <span className="rounded-full bg-elevated px-2 py-0.5 text-[10px] font-mono text-[#d4d4d8] ring-1 ring-white/[0.08]">
                {d.code}
              </span>
            )}
          </div>
          {d.branch && <p className="text-xs text-ink-muted mt-0.5">{d.branch}</p>}
        </div>
      ),
    },
    {
      key: 'staff',
      header: 'الكادر والشُعب',
      render: (d) => (
        <div className="flex flex-wrap gap-1.5 text-xs tabular-nums">
          <Badge tone={d.stats?.coordinatorsCount ? 'blue' : 'amber'}>
            مقررون: {d.stats?.coordinatorsCount ?? 0}
          </Badge>
          <Badge tone="slate">أساتذة: {d.stats?.doctorsCount ?? 0}</Badge>
          <Badge tone="slate">شُعب: {d.stats?.stagesCount ?? 0}</Badge>
          <Badge tone="slate">مواد: {d.stats?.coursesCount ?? 0}</Badge>
        </div>
      ),
    },
    {
      key: 'timetables',
      header: 'حالة الجداول',
      render: (d) => {
        const pub = d.stats?.publishedTimetables ?? 0;
        const draft = d.stats?.draftTimetables ?? 0;
        if (pub > 0) return <Badge tone="emerald">معتمد ({pub})</Badge>;
        if (draft > 0) return <Badge tone="amber">مسودة ({draft})</Badge>;
        return <Badge tone="slate">لا يوجد جدول</Badge>;
      },
    },
    {
      key: 'isActive',
      header: 'الحالة',
      render: (d) => (
        <Badge tone={d.isActive ? 'emerald' : 'red'}>{d.isActive ? 'نشط' : 'مجمّد'}</Badge>
      ),
    },
    {
      key: 'actions',
      header: 'الإجراءات',
      render: (d) => (
        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => toggleStatusMutation.mutate(d)}
            title={d.isActive ? 'تجميد القسم' : 'تفعيل القسم'}
            aria-label={d.isActive ? 'تجميد القسم' : 'تفعيل القسم'}
            className={
              d.isActive
                ? 'bg-amber-500/10 text-amber-300 hover:bg-amber-500 hover:text-[#111113]'
                : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500 hover:text-[#111113]'
            }
          >
            <Power className="w-3.5 h-3.5" />
          </Button>
          <Button variant="secondary" size="icon" onClick={() => openEdit(d)} aria-label="تعديل القسم">
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDeleteTarget(d)}
            className="text-rose-300 bg-rose-500/10 hover:bg-rose-500 hover:text-white"
            aria-label="حذف القسم"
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
        title="إدارة الأقسام العلمية"
        subtitle="تنظيم الأقسام العلمية ومتابعة كادرها وشُعبها وجاهزية جداولها"
        action={
          <Button onClick={openCreate} className="w-full sm:w-auto">
            <Plus className="w-4 h-4" />
            <span>إضافة قسم جديد</span>
          </Button>
        }
      />

      <Card>
        <CardBody className="border-b border-white/[0.06] space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative lg:col-span-5">
              <Search className="absolute start-3.5 top-3.5 h-4 w-4 text-ink-muted" />
              <input
                type="search"
                suppressHydrationWarning
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث باسم القسم أو الرمز أو الفرع..."
                className="h-11 w-full rounded-full bg-input pe-4 ps-10 text-sm text-ink ring-1 ring-white/[0.08] transition-all placeholder-[#4e4e54] focus:outline-none focus:ring-accent-hover/70"
              />
            </div>

            <div className="lg:col-span-2">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'PAUSED')}
                options={[
                  { value: 'ALL', label: 'جميع الحالات' },
                  { value: 'ACTIVE', label: 'النشطة فقط' },
                  { value: 'PAUSED', label: 'المجمّدة فقط' },
                ]}
              />
            </div>

            <div className="lg:col-span-3">
              <Select
                value={readinessFilter}
                onChange={(e) => setReadinessFilter(e.target.value as ReadinessFilter)}
                options={[
                  { value: 'ALL', label: 'كل حالات الجاهزية' },
                  { value: 'PUBLISHED', label: 'جدول معتمد' },
                  { value: 'DRAFT', label: 'مسودة قيد الإعداد' },
                  { value: 'NO_TIMETABLE', label: 'بدون جدول بعد' },
                  { value: 'NO_COORDINATOR', label: 'بدون مقرّر قسم' },
                ]}
              />
            </div>

            <div className="lg:col-span-2">
              <Select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                options={[
                  { value: 'READINESS', label: 'الترتيب: الأكثر اكتمالاً' },
                  { value: 'STAGES', label: 'الترتيب: الأكثر شُعباً' },
                  { value: 'NAME', label: 'الترتيب: أبجدياً' },
                ]}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-ink-muted">
              <span className="tabular-nums">
                عرض {departments.length} من أصل {allDepartments.length} قسم
              </span>
              {missingCoordinatorCount > 0 && readinessFilter !== 'NO_COORDINATOR' && (
                <button
                  type="button"
                  onClick={() => setReadinessFilter('NO_COORDINATOR')}
                  className="cursor-pointer rounded-full bg-amber-500/10 px-3 py-1 font-semibold text-amber-300 ring-1 ring-amber-400/25 transition-colors hover:bg-amber-500/20"
                >
                  أقسام بدون مقرّر ({missingCoordinatorCount})
                </button>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-elevated px-3 py-1 font-semibold text-[#d4d4d8] ring-1 ring-white/[0.08] transition-colors hover:bg-accent hover:text-white"
              >
                <RotateCcw className="w-3 h-3" />
                <span>إعادة ضبط الفلاتر</span>
              </button>
            )}
          </div>
        </CardBody>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-ink-muted">جاري تحميل الأقسام...</div>
        ) : departments.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <Layers className="w-8 h-8 text-[#4e4e54] mx-auto" />
            <p className="text-sm font-semibold text-ink-muted">لا توجد أقسام مطابقة لمعايير التصفية</p>
          </div>
        ) : (
          <Table columns={columns} data={departments} rowKey={(d) => d._id} />
        )}
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDept ? 'تعديل بيانات القسم العلمي' : 'إضافة قسم علمي جديد'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="اسم القسم العلمي"
            placeholder="مثال: قسم هندسة تقنيات الحاسوب"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="رمز القسم (اختياري)"
              dir="ltr"
              placeholder="CTE"
              value={form.code}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
            />
            <Input
              label="الفرع / التخصص (اختياري)"
              placeholder="الشبكات / البرمجيات"
              value={form.branch}
              onChange={(e) => setForm((p) => ({ ...p, branch: e.target.value }))}
            />
          </div>
          <Input
            label="وصف مختصر (اختياري)"
            placeholder="نبذة عن القسم أو الكلية التابعة"
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
          />
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 pt-1 text-sm font-medium text-[#d4d4d8]">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              className="h-5 w-5 shrink-0 accent-accent-hover"
            />
            <span>القسم نشط ومسموح لمقرّره بالعمل وإصدار الجداول</span>
          </label>
          <div className="flex flex-col-reverse gap-2.5 border-t border-white/[0.06] pt-3 xs:flex-row xs:justify-end">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setModalOpen(false)}
              className="w-full xs:w-auto"
            >
              إلغاء
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending} className="w-full xs:w-auto">
              {editingDept ? 'حفظ التعديلات' : 'إنشاء القسم'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
        title="تأكيد حذف القسم"
        message={`هل تريد حذف قسم "${deleteTarget?.name}"؟ (لن يتم الحذف إذا كانت هناك شُعب أو مواد أو كادر مرتبط به).`}
        confirmLabel="نعم، احذف"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
