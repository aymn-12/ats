'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Search, Power, Building2 } from 'lucide-react';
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

export interface OrganizationTenant {
  _id: string;
  name: string;
  code?: string;
  contactEmail?: string;
  maxDepartments?: number;
  notes?: string;
  isActive: boolean;
  stats?: {
    departmentsCount: number;
    adminsCount: number;
    usersCount: number;
    roomsCount: number;
    timetablesCount: number;
  };
}

export default function SuperAdminOrganizationsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PAUSED'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<OrganizationTenant | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OrganizationTenant | null>(null);

  const [form, setForm] = useState({
    name: '',
    code: '',
    contactEmail: '',
    maxDepartments: '20',
    notes: '',
    isActive: true,
    adminName: '',
    adminEmail: '',
    adminPassword: '',
  });

  const { data: orgsRes, isLoading } = useQuery({
    queryKey: queryKeys.organizations,
    queryFn: async () => (await api.get('/organizations')).data,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingOrg) {
        return (
          await api.put(`/organizations/${editingOrg._id}`, {
            name: form.name.trim(),
            code: form.code.trim().toUpperCase(),
            contactEmail: form.contactEmail.trim().toLowerCase(),
            maxDepartments: Math.max(1, Number(form.maxDepartments) || 20),
            notes: form.notes.trim(),
            isActive: form.isActive,
          })
        ).data;
      }
      return (
        await api.post('/organizations', {
          name: form.name.trim(),
          code: form.code.trim().toUpperCase(),
          contactEmail: form.contactEmail.trim().toLowerCase(),
          maxDepartments: Math.max(1, Number(form.maxDepartments) || 20),
          notes: form.notes.trim(),
          isActive: form.isActive,
          ...(form.adminEmail.trim()
            ? {
                adminName: form.adminName.trim() || `مدير ${form.name.trim()}`,
                adminEmail: form.adminEmail.trim().toLowerCase(),
                adminPassword: form.adminPassword,
              }
            : {}),
        })
      ).data;
    },
    onSuccess: (res) => {
      upsertInListCache(queryClient, queryKeys.organizations, res?.data, 'start');
      showToast(res.message || 'تم حفظ بيانات المؤسسة بنجاح', 'success');
      setModalOpen(false);
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر حفظ المؤسسة', 'error');
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (org: OrganizationTenant) =>
      (await api.put(`/organizations/${org._id}`, { isActive: !org.isActive })).data,
    onMutate: async (org) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.organizations });
      const prev = queryClient.getQueryData(queryKeys.organizations);
      upsertInListCache(queryClient, queryKeys.organizations, { ...org, isActive: !org.isActive }, 'start');
      return { prev };
    },
    onSuccess: (res) => {
      upsertInListCache(queryClient, queryKeys.organizations, res?.data, 'start');
      showToast(
        res?.data?.isActive ? 'تم تفعيل المؤسسة بنجاح' : 'تم تعليق اشتراك المؤسسة مؤقتاً',
        'info'
      );
    },
    onError: (err: ApiErrorResponse, _org, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(queryKeys.organizations, context.prev);
      }
      showToast(err.message || 'تعذر تغيير حالة المؤسسة', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => (await api.delete(`/organizations/${id}`)).data,
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.organizations });
      const prev = queryClient.getQueryData(queryKeys.organizations);
      removeFromListCache(queryClient, queryKeys.organizations, id);
      setDeleteTarget(null);
      return { prev };
    },
    onSuccess: (res) => {
      showToast(res.message || 'تم حذف المؤسسة بنجاح', 'success');
    },
    onError: (err: ApiErrorResponse, _id, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(queryKeys.organizations, context.prev);
      }
      showToast(err.message || 'تعذر حذف المؤسسة', 'error');
    },
  });

  const openCreate = () => {
    setEditingOrg(null);
    setForm({
      name: '',
      code: '',
      contactEmail: '',
      maxDepartments: '20',
      notes: '',
      isActive: true,
      adminName: '',
      adminEmail: '',
      adminPassword: '',
    });
    setModalOpen(true);
  };

  const openEdit = (org: OrganizationTenant) => {
    setEditingOrg(org);
    setForm({
      name: org.name,
      code: org.code || '',
      contactEmail: org.contactEmail || '',
      maxDepartments: String(org.maxDepartments || 20),
      notes: org.notes || '',
      isActive: org.isActive,
      adminName: '',
      adminEmail: '',
      adminPassword: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showToast('يرجى إدخال اسم الكلية أو الجامعة', 'warning');
      return;
    }
    if (!editingOrg && form.adminEmail.trim() && form.adminPassword.length < 6) {
      showToast('كلمة مرور مدير المؤسسة يجب أن تكون 6 أحرف على الأقل', 'warning');
      return;
    }
    saveMutation.mutate();
  };

  const orgs: OrganizationTenant[] = (orgsRes?.data || []).filter((o: OrganizationTenant) => {
    const matchStatus =
      statusFilter === 'ALL' || (statusFilter === 'ACTIVE' ? o.isActive : !o.isActive);
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q || o.name.toLowerCase().includes(q) || (o.code && o.code.toLowerCase().includes(q));
    return matchStatus && matchSearch;
  });

  const columns: ColumnDef<OrganizationTenant>[] = [
    {
      key: 'name',
      header: 'المؤسسة / الكلية',
      render: (o) => (
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-ink break-anywhere">{o.name}</span>
            {o.code && (
              <span className="rounded-full bg-elevated px-2 py-0.5 text-[10px] font-mono text-[#d4d4d8] ring-1 ring-white/[0.08]">
                {o.code}
              </span>
            )}
          </div>
          {o.contactEmail && (
            <p className="text-xs font-mono text-ink-muted mt-0.5" dir="ltr">
              {o.contactEmail}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'stats',
      header: 'الاستهلاك والموارد',
      render: (o) => (
        <div className="flex flex-wrap gap-1.5 text-xs tabular-nums">
          <Badge tone={o.stats?.adminsCount ? 'blue' : 'amber'}>
            مدراء: {o.stats?.adminsCount ?? 0}
          </Badge>
          <Badge tone="slate">أقسام: {o.stats?.departmentsCount ?? 0}</Badge>
          <Badge tone="slate">كادر: {o.stats?.usersCount ?? 0}</Badge>
          <Badge tone="slate">قاعات: {o.stats?.roomsCount ?? 0}</Badge>
          <Badge tone="emerald">جداول: {o.stats?.timetablesCount ?? 0}</Badge>
        </div>
      ),
    },
    {
      key: 'isActive',
      header: 'حالة الاشتراك',
      render: (o) => (
        <Badge tone={o.isActive ? 'emerald' : 'red'}>{o.isActive ? 'نشط' : 'معلّق'}</Badge>
      ),
    },
    {
      key: 'actions',
      header: 'الإجراءات',
      render: (o) => (
        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => toggleStatusMutation.mutate(o)}
            title={o.isActive ? 'تعليق اشتراك المؤسسة' : 'تفعيل المؤسسة'}
            aria-label={o.isActive ? 'تعليق اشتراك المؤسسة' : 'تفعيل المؤسسة'}
            className={
              o.isActive
                ? 'bg-amber-500/10 text-amber-300 hover:bg-amber-500 hover:text-[#111113]'
                : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500 hover:text-[#111113]'
            }
          >
            <Power className="w-3.5 h-3.5" />
          </Button>
          <Button variant="secondary" size="icon" onClick={() => openEdit(o)} aria-label="تعديل المؤسسة">
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDeleteTarget(o)}
            className="text-rose-300 bg-rose-500/10 hover:bg-rose-500 hover:text-white"
            aria-label="حذف المؤسسة"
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
        title="إدارة المؤسسات والكليات"
        subtitle="تسجيل الكليات والجامعات وتعيين مسؤوليها وإدارة تفعيل اشتراكاتها"
        action={
          <Button onClick={openCreate} className="w-full sm:w-auto">
            <Plus className="w-4 h-4" />
            <span>إضافة مؤسسة / كلية جديدة</span>
          </Button>
        }
      />

      <Card>
        <CardBody className="border-b border-white/[0.06] flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute start-3.5 top-3.5 h-4 w-4 text-ink-muted" />
            <input
              type="search"
              suppressHydrationWarning
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم المؤسسة أو الرمز..."
              className="h-11 w-full rounded-full bg-input pe-4 ps-10 text-sm text-ink ring-1 ring-white/[0.08] placeholder-[#4e4e54] focus:outline-none focus:ring-accent-hover/70"
            />
          </div>
          <div className="w-full sm:w-56">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'PAUSED')}
              options={[
                { value: 'ALL', label: 'جميع المؤسسات' },
                { value: 'ACTIVE', label: 'المؤسسات النشطة' },
                { value: 'PAUSED', label: 'المؤسسات المعلّقة' },
              ]}
            />
          </div>
        </CardBody>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-ink-muted">جاري تحميل المؤسسات...</div>
        ) : orgs.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <Building2 className="w-8 h-8 text-[#4e4e54] mx-auto" />
            <p className="text-sm font-semibold text-ink-muted">لا توجد مؤسسات مطابقة</p>
          </div>
        ) : (
          <Table columns={columns} data={orgs} rowKey={(o) => o._id} />
        )}
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingOrg ? 'تحديث بيانات المؤسسة' : 'تسجيل مؤسسة / كلية جديدة في المنصة'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="اسم الجامعة أو الكلية"
            placeholder="مثال: كلية الهندسة — جامعة بغداد"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="الرمز المختصر للمؤسسة"
              dir="ltr"
              placeholder="ENG-BGW"
              value={form.code}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
            />
            <Input
              label="الحد الأقصى للأقسام"
              type="number"
              min={1}
              value={form.maxDepartments}
              onChange={(e) => setForm((p) => ({ ...p, maxDepartments: e.target.value }))}
            />
          </div>
          <Input
            label="بريد التواصل الرسمي (اختياري)"
            type="email"
            dir="ltr"
            placeholder="dean@college.edu.iq"
            value={form.contactEmail}
            onChange={(e) => setForm((p) => ({ ...p, contactEmail: e.target.value }))}
          />

          {!editingOrg && (
            <div className="rounded-2xl bg-input p-4 space-y-3 ring-1 ring-white/[0.06]">
              <p className="text-xs font-bold text-ink">
                إنشاء حساب مدير للمؤسسة مباشرة (اختياري)
              </p>
              <Input
                label="اسم مدير المؤسسة"
                placeholder="مثال: د. أحمد علي"
                value={form.adminName}
                onChange={(e) => setForm((p) => ({ ...p, adminName: e.target.value }))}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="البريد الإلكتروني للدخول"
                  type="email"
                  dir="ltr"
                  placeholder="admin@college.edu.iq"
                  value={form.adminEmail}
                  onChange={(e) => setForm((p) => ({ ...p, adminEmail: e.target.value }))}
                />
                <Input
                  label="كلمة المرور"
                  type="password"
                  dir="ltr"
                  placeholder="6 أحرف على الأقل"
                  value={form.adminPassword}
                  onChange={(e) => setForm((p) => ({ ...p, adminPassword: e.target.value }))}
                />
              </div>
            </div>
          )}

          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 pt-1 text-sm font-medium text-[#d4d4d8]">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              className="h-5 w-5 shrink-0 accent-accent-hover"
            />
            <span>اشتراك المؤسسة نشط (يسمح بدخول مدرائها وأقسامها)</span>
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
              {editingOrg ? 'حفظ التعديلات' : 'إنشاء المؤسسة'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
        title="تأكيد حذف المؤسسة"
        message={`هل تريد حذف "${deleteTarget?.name}"؟ (لن يتم الحذف إذا كانت تحتوي على أقسام أو حسابات).`}
        confirmLabel="نعم، احذف"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
