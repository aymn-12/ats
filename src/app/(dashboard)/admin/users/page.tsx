'use client';

import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Pencil, Search, Power } from 'lucide-react';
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
import { getRoleLabelAr } from '@/lib/utils';
import { useToastStore } from '@/store/useToastStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useIsClient } from '@/hooks/useIsClient';

interface StaffUser {
  _id: string;
  fullName: string;
  email: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'COORDINATOR' | 'DOCTOR';
  organization?: string;
  department?: string;
  phoneNumber?: string;
  isActive: boolean;
}

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastStore();
  const isClient = useIsClient();
  const { user: currentUser, isHydrated } = useAuthStore();
  const isSuper = isClient && isHydrated && currentUser?.role === 'SUPER_ADMIN';

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [orgFilter, setOrgFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'DISABLED'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<StaffUser | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'DOCTOR' as 'SUPER_ADMIN' | 'ADMIN' | 'COORDINATOR' | 'DOCTOR',
    organization: '',
    department: '',
    phoneNumber: '',
    isActive: true,
  });

  const { data: usersRes, isLoading } = useQuery({
    queryKey: isSuper ? [...queryKeys.users, 'managers'] : queryKeys.users,
    queryFn: async () =>
      (await api.get(isSuper ? '/auth/users?role=ADMIN' : '/auth/users')).data,
  });

  const { data: orgsRes } = useQuery({
    queryKey: queryKeys.organizations,
    enabled: isSuper,
    queryFn: async () => (await api.get('/organizations')).data,
  });

  const { data: deptsRes } = useQuery({
    queryKey: queryKeys.departments,
    enabled: !isSuper,
    queryFn: async () => (await api.get('/departments')).data,
  });

  const orgsList: Array<{ _id: string; name: string }> = useMemo(
    () => orgsRes?.data || [],
    [orgsRes]
  );
  const orgNameMap = useMemo(
    () => new Map(orgsList.map((o) => [o._id, o.name])),
    [orgsList]
  );

  const departmentOptions: string[] = useMemo(() => {
    if (isSuper) return [];
    const fromApi = (deptsRes?.data || []).map((d: { name: string }) => d.name);
    const fromUsers = (usersRes?.data || []).map((u: StaffUser) => u.department).filter(Boolean);
    return Array.from(new Set([...fromApi, ...fromUsers])) as string[];
  }, [isSuper, deptsRes, usersRes]);

  const activeUsersKey = useMemo(
    () => (isSuper ? ([...queryKeys.users, 'managers'] as const) : queryKeys.users),
    [isSuper]
  );

  const syncUserCaches = (savedUser: StaffUser | undefined) => {
    upsertInListCache(queryClient, activeUsersKey, savedUser, 'start');
    if (savedUser?.role === 'DOCTOR' && savedUser?.isActive !== false) {
      upsertInListCache(queryClient, queryKeys.doctors, savedUser, 'end');
    } else if (savedUser?._id) {
      removeFromListCache(queryClient, queryKeys.doctors, savedUser._id);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingUser) {
        return (
          await api.put(`/auth/users/${editingUser._id}`, {
            fullName: form.fullName.trim(),
            role: form.role,
            ...(isSuper ? { organization: form.organization || undefined } : {}),
            ...(isSuper ? {} : { department: form.department.trim() }),
            phoneNumber: form.phoneNumber.trim(),
            isActive: form.isActive,
            ...(form.password.trim() ? { password: form.password.trim() } : {}),
          })
        ).data;
      }
      return (
        await api.post('/auth/register', {
          fullName: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
          role: isSuper ? 'ADMIN' : form.role,
          ...(isSuper && form.organization ? { organization: form.organization } : {}),
          ...(isSuper ? {} : { department: form.department.trim() }),
          phoneNumber: form.phoneNumber.trim(),
        })
      ).data;
    },
    onSuccess: (res) => {
      syncUserCaches(res?.data);
      showToast(res.message || 'تم حفظ بيانات الحساب بنجاح', 'success');
      setModalOpen(false);
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر حفظ الحساب', 'error');
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async (u: StaffUser) =>
      (await api.put(`/auth/users/${u._id}`, { isActive: !u.isActive })).data,
    onMutate: async (u) => {
      await queryClient.cancelQueries({ queryKey: activeUsersKey });
      const prev = queryClient.getQueryData(activeUsersKey);
      upsertInListCache(queryClient, activeUsersKey, { ...u, isActive: !u.isActive }, 'start');
      return { prev };
    },
    onSuccess: (res) => {
      syncUserCaches(res?.data);
      showToast(
        res?.data?.isActive ? 'تم تفعيل الحساب بنجاح' : 'تم تعطيل الحساب بنجاح',
        'success'
      );
    },
    onError: (err: ApiErrorResponse, _u, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(activeUsersKey, context.prev);
      }
      showToast(err.message || 'تعذر تغيير حالة الحساب', 'error');
    },
  });

  const openCreate = () => {
    setEditingUser(null);
    setForm({
      fullName: '',
      email: '',
      password: '',
      role: isSuper ? 'ADMIN' : 'DOCTOR',
      organization: orgsList[0]?._id || currentUser?.organization || '',
      department: isSuper ? '' : departmentOptions[0] || '',
      phoneNumber: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (u: StaffUser) => {
    setEditingUser(u);
    setForm({
      fullName: u.fullName,
      email: u.email,
      password: '',
      role: u.role,
      organization: u.organization || '',
      department: u.department || '',
      phoneNumber: u.phoneNumber || '',
      isActive: u.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      showToast('يرجى إدخال الاسم الكامل', 'warning');
      return;
    }
    if (!editingUser && (!form.email.trim() || form.password.length < 6)) {
      showToast('يرجى إدخال بريد إلكتروني صحيح وكلمة مرور من 6 أحرف على الأقل', 'warning');
      return;
    }
    if (editingUser && form.password.trim() && form.password.trim().length < 6) {
      showToast('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل', 'warning');
      return;
    }
    if (isSuper && form.role === 'ADMIN' && !form.organization) {
      showToast('يرجى اختيار المؤسسة أو الكلية التابعة لهذا المدير', 'warning');
      return;
    }
    if (!isSuper && (form.role === 'COORDINATOR' || form.role === 'DOCTOR') && !form.department.trim()) {
      showToast('يرجى اختيار القسم العلمي للمقرّر أو التدريسي', 'warning');
      return;
    }
    saveMutation.mutate();
  };

  const users: StaffUser[] = (usersRes?.data || []).filter((u: StaffUser) => {
    if (!isSuper && (u.role === 'ADMIN' || u.role === 'SUPER_ADMIN')) {
      return false;
    }
    const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
    const matchOrg = orgFilter === 'ALL' || u.organization === orgFilter;
    const matchDept = deptFilter === 'ALL' || u.department === deptFilter;
    const matchStatus =
      statusFilter === 'ALL' || (statusFilter === 'ACTIVE' ? u.isActive : !u.isActive);
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.department && u.department.toLowerCase().includes(q));
    return matchRole && matchOrg && matchDept && matchStatus && matchSearch;
  });

  const columns: ColumnDef<StaffUser>[] = [
    {
      key: 'fullName',
      header: isSuper ? 'اسم المدير' : 'الاسم واللقب العلمي',
      render: (u) => <span className="font-bold text-ink">{u.fullName}</span>,
    },
    {
      key: 'email',
      header: 'البريد الجامعي',
      render: (u) => (
        <span className="text-xs font-mono text-ink-muted" dir="ltr">
          {u.email}
        </span>
      ),
    },
    ...(isSuper
      ? [
          {
            key: 'organization',
            header: 'المؤسسة / الكلية',
            render: (u: StaffUser) => (
              <span className="text-xs font-semibold text-[#d4d4d8]">
                {(u.organization && orgNameMap.get(u.organization)) || 'غير مرتبط بمؤسسة'}
              </span>
            ),
          },
        ]
      : [
          {
            key: 'role',
            header: 'الصلاحية',
            render: (u: StaffUser) => (
              <Badge tone={u.role === 'COORDINATOR' ? 'blue' : 'emerald'}>
                {getRoleLabelAr(u.role)}
              </Badge>
            ),
          },
          {
            key: 'department',
            header: 'القسم العلمي',
            render: (u: StaffUser) => (
              <span className="text-[#d4d4d8]">{u.department || '—'}</span>
            ),
          },
        ]),
    {
      key: 'isActive',
      header: 'حالة الحساب',
      render: (u) => (
        <Badge tone={u.isActive ? 'emerald' : 'red'}>{u.isActive ? 'نشط' : 'معطل'}</Badge>
      ),
    },
    {
      key: 'actions',
      header: 'الإجراءات',
      render: (u) => {
        const isSelf = currentUser?.id === u._id;
        return (
          <div className="flex items-center gap-1.5">
            {!isSelf && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => toggleActiveMutation.mutate(u)}
                title={u.isActive ? 'تعطيل الحساب' : 'تفعيل الحساب'}
                aria-label={u.isActive ? 'تعطيل الحساب' : 'تفعيل الحساب'}
                className={
                  u.isActive
                    ? 'bg-amber-500/10 text-amber-300 hover:bg-amber-500 hover:text-[#111113]'
                    : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500 hover:text-[#111113]'
                }
              >
                <Power className="w-3.5 h-3.5" />
              </Button>
            )}
            <Button variant="secondary" size="icon" onClick={() => openEdit(u)} aria-label="تعديل الحساب">
              <Pencil className="w-3.5 h-3.5" />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title={isSuper ? 'إدارة مدراء المؤسسات' : 'إدارة حسابات الكادر الأكاديمي'}
        subtitle={
          isSuper
            ? 'تعيين مسؤولي الكليات والجامعات وتفعيل حساباتهم وربط كل مدير بمؤسسته'
            : 'إضافة وتعيين مقرري الأقسام والأساتذة وربطهم بأقسامهم العلمية'
        }
        action={
          <Button onClick={openCreate} className="w-full sm:w-auto">
            <UserPlus className="w-4 h-4" />
            <span>{isSuper ? 'إضافة مدير مؤسسة' : 'إضافة عضو كادر'}</span>
          </Button>
        }
      />

      <Card>
        <CardBody
          className={
            isSuper
              ? 'grid grid-cols-1 gap-3 border-b border-white/[0.06] sm:grid-cols-3'
              : 'grid grid-cols-1 gap-3 border-b border-white/[0.06] sm:grid-cols-2 lg:grid-cols-4'
          }
        >
          <div className="relative">
            <Search className="absolute start-3.5 top-3.5 h-4 w-4 text-ink-muted" />
            <input
              type="search"
              suppressHydrationWarning
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو البريد..."
              className="h-11 w-full rounded-full bg-input pe-4 ps-10 text-sm text-ink ring-1 ring-white/[0.08] placeholder-[#4e4e54] focus:outline-none focus:ring-accent-hover/70"
            />
          </div>
          {isSuper ? (
            <Select
              value={orgFilter}
              onChange={(e) => setOrgFilter(e.target.value)}
              options={[
                { value: 'ALL', label: 'جميع المؤسسات' },
                ...orgsList.map((o) => ({ value: o._id, label: o.name })),
              ]}
            />
          ) : (
            <>
              <Select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'جميع الأقسام' },
                  ...departmentOptions.map((name) => ({ value: name, label: name })),
                ]}
              />
              <Select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'المقررون والأساتذة' },
                  { value: 'DOCTOR', label: 'الأساتذة والتدريسيون' },
                  { value: 'COORDINATOR', label: 'مقررو الأقسام' },
                ]}
              />
            </>
          )}
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'DISABLED')}
            options={[
              { value: 'ALL', label: 'جميع الحالات' },
              { value: 'ACTIVE', label: 'الحسابات النشطة' },
              { value: 'DISABLED', label: 'الحسابات المعطلة' },
            ]}
          />
        </CardBody>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-ink-muted">جاري تحميل الحسابات...</div>
        ) : (
          <Table columns={columns} data={users} rowKey={(u) => u._id} />
        )}
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingUser
            ? 'تحديث بيانات الحساب'
            : isSuper
              ? 'تعيين مدير مؤسسة جديد'
              : 'إنشاء حساب كادر جديد'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="الاسم الكامل واللقب العلمي"
            placeholder="مثال: د. أحمد علي"
            value={form.fullName}
            onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
            required
          />
          {!editingUser ? (
            <>
              <Input
                label="البريد الإلكتروني الجامعي"
                type="email"
                dir="ltr"
                placeholder="name@mtu.edu.iq"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                required
              />
              <Input
                label="كلمة المرور الأولية"
                type="password"
                dir="ltr"
                placeholder="6 أحرف على الأقل"
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                required
              />
            </>
          ) : (
            <Input
              label="إعادة تعيين كلمة المرور (اختياري)"
              type="password"
              dir="ltr"
              placeholder="اتركه فارغاً للإبقاء على كلمة المرور الحالية"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
            />
          )}

          {isSuper ? (
            <Select
              label="المؤسسة / الكلية المسؤول عنها"
              value={form.organization}
              onChange={(e) => setForm((p) => ({ ...p, organization: e.target.value }))}
              options={[
                { value: '', label: 'اختر المؤسسة...' },
                ...orgsList.map((o) => ({ value: o._id, label: o.name })),
              ]}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="الدور والصلاحية"
                value={form.role}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    role: e.target.value as 'COORDINATOR' | 'DOCTOR',
                  }))
                }
                options={[
                  { value: 'DOCTOR', label: 'أستاذ / تدريسي' },
                  { value: 'COORDINATOR', label: 'مقرّر القسم' },
                ]}
              />
              {departmentOptions.length > 0 ? (
                <Select
                  label="القسم العلمي"
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                  options={departmentOptions.map((name) => ({ value: name, label: name }))}
                />
              ) : (
                <Input
                  label="القسم العلمي"
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                />
              )}
            </div>
          )}

          <Input
            label="رقم الهاتف (اختياري)"
            dir="ltr"
            placeholder="+964 770 000 0000"
            value={form.phoneNumber}
            onChange={(e) => setForm((p) => ({ ...p, phoneNumber: e.target.value }))}
          />
          {editingUser &&
            (currentUser?.id === editingUser._id ? (
              <div className="rounded-2xl bg-input px-4 py-3 text-xs font-semibold text-accent-soft ring-1 ring-accent/30">
                هذا حسابك النشط حالياً — تعديله أو تعطيله متاح لمدير المنصة فقط.
              </div>
            ) : (
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 pt-1 text-sm font-medium text-[#d4d4d8]">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="h-5 w-5 shrink-0 accent-accent-hover"
                />
                <span className="break-anywhere">الحساب نشط ومسموح له بالدخول</span>
              </label>
            ))}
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
              {editingUser ? 'حفظ التعديلات' : 'إنشاء الحساب'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
