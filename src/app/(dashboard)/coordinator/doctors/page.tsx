'use client';

import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Save, UserPlus, Pencil, Search, Power, Clock } from 'lucide-react';
import { api, ApiErrorResponse } from '@/lib/api';
import { queryKeys, upsertInListCache, removeFromListCache } from '@/lib/queryKeys';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Table, ColumnDef } from '@/components/ui/Table';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Tabs } from '@/components/ui/Tabs';
import { ContextualHint } from '@/components/shared/ReadinessPanel';
import {
  DoctorAvailabilityPicker,
  AvailabilitySlotItem,
} from '@/components/timetable/DoctorAvailabilityPicker';
import { DEFAULT_MTU_TIME_SLOTS, WORK_DAYS } from '@/lib/utils';
import { useToastStore } from '@/store/useToastStore';
import { useAuthStore } from '@/store/useAuthStore';

interface DeptDoctor {
  _id: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  department?: string;
  isActive: boolean;
}

export default function CoordinatorDoctorsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastStore();
  const { user: currentUser } = useAuthStore();

  const [activeTab, setActiveTab] = useState<'manage' | 'availability'>('manage');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'DISABLED'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<DeptDoctor | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phoneNumber: '',
    isActive: true,
  });

  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [draftAvailability, setDraftAvailability] = useState<AvailabilitySlotItem[] | null>(null);

  const { data: settingsRes } = useQuery({
    queryKey: queryKeys.settings,
    queryFn: async () => (await api.get('/settings')).data,
  });

  const { data: manageDoctorsRes, isLoading: doctorsLoading } = useQuery({
    queryKey: queryKeys.doctorsManage,
    queryFn: async () => (await api.get('/doctors?includeInactive=true')).data,
  });

  const { data: coursesRes } = useQuery({
    queryKey: queryKeys.courses,
    queryFn: async () => (await api.get('/courses')).data,
  });

  const doctorHoursMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of coursesRes?.data || []) {
      const docId = c?.assignedDoctor?._id || c?.assignedDoctor;
      if (docId) {
        const key = String(docId);
        map.set(key, (map.get(key) || 0) + (Number(c.creditHours) || 0));
      }
    }
    return map;
  }, [coursesRes]);

  const allDoctors: DeptDoctor[] = useMemo(() => manageDoctorsRes?.data || [], [manageDoctorsRes]);
  const activeDoctors = useMemo(() => allDoctors.filter((d) => d.isActive !== false), [allDoctors]);

  const activeDoctorId =
    (activeDoctors.some((d) => d._id === selectedDoctorId) ? selectedDoctorId : '') ||
    activeDoctors[0]?._id ||
    '';
  const semester = settingsRes?.data?.defaultSemester || 'Fall-2026';

  const timeSlots: string[] =
    settingsRes?.data?.timeSlots?.length > 0
      ? settingsRes.data.timeSlots
      : [...DEFAULT_MTU_TIME_SLOTS];

  const workingDays: number[] =
    settingsRes?.data?.workingDays?.length > 0 ? settingsRes.data.workingDays : [...WORK_DAYS];

  const { data: availRes, isLoading: availLoading } = useQuery({
    queryKey: queryKeys.doctorAvailability(activeDoctorId, semester),
    enabled: Boolean(activeDoctorId),
    queryFn: async () =>
      (await api.get(`/doctors/${activeDoctorId}/availability?semester=${encodeURIComponent(semester)}`)).data,
  });

  const currentAvailability: AvailabilitySlotItem[] = draftAvailability ?? availRes?.data ?? [];

  const syncDoctorCaches = (savedDoctor: DeptDoctor | undefined) => {
    upsertInListCache(queryClient, queryKeys.doctorsManage, savedDoctor, 'start');
    if (savedDoctor?.isActive !== false) {
      upsertInListCache(queryClient, queryKeys.doctors, savedDoctor, 'end');
    } else if (savedDoctor?._id) {
      removeFromListCache(queryClient, queryKeys.doctors, savedDoctor._id);
    }
    queryClient.invalidateQueries({ queryKey: ['timetable-readiness'] });
  };

  const saveDoctorMutation = useMutation({
    mutationFn: async () => {
      if (editingDoctor) {
        return (
          await api.put(`/auth/users/${editingDoctor._id}`, {
            fullName: form.fullName.trim(),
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
          role: 'DOCTOR',
          department: currentUser?.department || '',
          phoneNumber: form.phoneNumber.trim(),
        })
      ).data;
    },
    onSuccess: (res) => {
      syncDoctorCaches(res?.data);
      showToast(res.message || 'تم حفظ بيانات الأستاذ بنجاح', 'success');
      setModalOpen(false);
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر حفظ بيانات الأستاذ', 'error');
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async (doc: DeptDoctor) =>
      (await api.put(`/auth/users/${doc._id}`, { isActive: !doc.isActive })).data,
    onMutate: async (doc) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.doctorsManage });
      const prev = queryClient.getQueryData(queryKeys.doctorsManage);
      upsertInListCache(queryClient, queryKeys.doctorsManage, { ...doc, isActive: !doc.isActive }, 'start');
      return { prev };
    },
    onSuccess: (res) => {
      syncDoctorCaches(res?.data);
      showToast(
        res?.data?.isActive ? 'تم تفعيل حساب الأستاذ بنجاح' : 'تم تعطيل حساب الأستاذ بنجاح',
        'success'
      );
    },
    onError: (err: ApiErrorResponse, _doc, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(queryKeys.doctorsManage, context.prev);
      }
      showToast(err.message || 'تعذر تغيير حالة الحساب', 'error');
    },
  });

  const saveAvailabilityMutation = useMutation({
    mutationFn: async () =>
      (
        await api.post('/doctors/availability', {
          doctorId: activeDoctorId,
          semester,
          availability: currentAvailability,
        })
      ).data,
    onSuccess: (res) => {
      const nextAvailability = res?.data?.availability ?? currentAvailability;
      setDraftAvailability(null);
      queryClient.setQueryData(queryKeys.doctorAvailability(activeDoctorId, semester), {
        success: true,
        data: nextAvailability,
        meta: res?.meta,
      });
      queryClient.invalidateQueries({ queryKey: ['timetable-readiness'] });
      showToast(res.message || 'تم تحديث تفرغ الأستاذ بنجاح', 'success');
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر حفظ التفرغ', 'error');
    },
  });

  const openCreate = () => {
    setEditingDoctor(null);
    setForm({
      fullName: '',
      email: '',
      password: '',
      phoneNumber: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (doc: DeptDoctor) => {
    setEditingDoctor(doc);
    setForm({
      fullName: doc.fullName,
      email: doc.email,
      password: '',
      phoneNumber: doc.phoneNumber || '',
      isActive: doc.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmitDoctor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      showToast('يرجى إدخال اسم الأستاذ ولقبه العلمي', 'warning');
      return;
    }
    if (!editingDoctor && (!form.email.trim() || form.password.length < 6)) {
      showToast('يرجى إدخال بريد إلكتروني صحيح وكلمة مرور من 6 أحرف على الأقل', 'warning');
      return;
    }
    if (editingDoctor && form.password.trim() && form.password.trim().length < 6) {
      showToast('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل', 'warning');
      return;
    }
    saveDoctorMutation.mutate();
  };

  const filteredDoctors = allDoctors.filter((d) => {
    const matchStatus =
      statusFilter === 'ALL' || (statusFilter === 'ACTIVE' ? d.isActive : !d.isActive);
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q || d.fullName.toLowerCase().includes(q) || d.email.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const columns: ColumnDef<DeptDoctor>[] = [
    {
      key: 'fullName',
      header: 'الاسم واللقب العلمي',
      render: (d) => <span className="font-bold text-ink">{d.fullName}</span>,
    },
    {
      key: 'email',
      header: 'البريد الجامعي',
      render: (d) => (
        <span className="text-xs font-mono text-ink-muted" dir="ltr">
          {d.email}
        </span>
      ),
    },
    {
      key: 'phoneNumber',
      header: 'رقم الهاتف',
      render: (d) => (
        <span className="text-xs text-[#d4d4d8] tabular-nums" dir="ltr">
          {d.phoneNumber || '—'}
        </span>
      ),
    },
    {
      key: 'isActive',
      header: 'الحالة',
      render: (d) => {
        const assignedHours = doctorHoursMap.get(d._id) || 0;
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={d.isActive ? 'emerald' : 'red'}>{d.isActive ? 'نشط' : 'معطل'}</Badge>
            {!d.isActive && assignedHours > 0 && (
              <Badge tone="amber">مرتبط بمواد ({assignedHours} س)</Badge>
            )}
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'الإجراءات',
      render: (d) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          {d.isActive && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSelectedDoctorId(d._id);
                setDraftAvailability(null);
                setActiveTab('availability');
              }}
              title="ضبط أوقات التفرغ والاعتذار"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>التفرغ</span>
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => toggleActiveMutation.mutate(d)}
            title={d.isActive ? 'تعطيل حساب الأستاذ' : 'تفعيل حساب الأستاذ'}
            aria-label={d.isActive ? 'تعطيل حساب الأستاذ' : 'تفعيل حساب الأستاذ'}
            className={
              d.isActive
                ? 'bg-amber-500/10 text-amber-300 hover:bg-amber-500 hover:text-[#111113]'
                : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500 hover:text-[#111113]'
            }
          >
            <Power className="w-3.5 h-3.5" />
          </Button>
          <Button variant="secondary" size="icon" onClick={() => openEdit(d)} aria-label="تعديل بيانات الأستاذ">
            <Pencil className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="أساتذة القسم وأوقات التفرغ"
        subtitle="إضافة وتعديل أساتذة القسم العلمي وضبط أوقات الإتاحة والاعتذار الأسبوعية"
        action={
          activeTab === 'manage' ? (
            <Button onClick={openCreate} className="w-full sm:w-auto">
              <UserPlus className="w-4 h-4" />
              <span>إضافة أستاذ للقسم</span>
            </Button>
          ) : (
            <Button
              disabled={!activeDoctorId}
              isLoading={saveAvailabilityMutation.isPending}
              onClick={() => saveAvailabilityMutation.mutate()}
              className="w-full sm:w-auto"
            >
              <Save className="w-4 h-4" />
              <span>حفظ التفرغ</span>
            </Button>
          )
        }
      />

      <div className="flex justify-start">
        <Tabs
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as 'manage' | 'availability')}
          layoutGroupId="coordinator-doctors-tabs"
          items={[
            { id: 'manage', label: 'أساتذة القسم', count: allDoctors.length },
            { id: 'availability', label: 'مصفوفة التفرغ والاعتذار' },
          ]}
        />
      </div>

      {activeTab === 'manage' ? (
        <div className="space-y-4">
          {!doctorsLoading && activeDoctors.length === 0 && (
            <ContextualHint tone="warning">
              لا يوجد أساتذة نشطون في القسم حالياً؛ أضف أستاذاً أو فعّل حسابه لتتمكن من إسناد المواد إليه وبناء الجدول.
            </ContextualHint>
          )}
          <Card>
          <CardBody className="grid grid-cols-1 gap-3 border-b border-white/[0.06] sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="absolute start-3.5 top-3.5 h-4 w-4 text-ink-muted" />
              <input
                type="search"
                suppressHydrationWarning
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث باسم الأستاذ أو البريد الجامعي..."
                className="h-11 w-full rounded-full bg-input pe-4 ps-10 text-sm text-ink ring-1 ring-white/[0.08] placeholder-[#4e4e54] focus:outline-none focus:ring-accent-hover/70"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'DISABLED')}
              options={[
                { value: 'ALL', label: 'جميع الأساتذة' },
                { value: 'ACTIVE', label: 'النشطون فقط' },
                { value: 'DISABLED', label: 'المعطّلون فقط' },
              ]}
            />
          </CardBody>

          {doctorsLoading ? (
            <div className="p-8 text-center text-sm text-ink-muted">جاري تحميل أساتذة القسم...</div>
          ) : (
            <Table columns={columns} data={filteredDoctors} rowKey={(d) => d._id} />
          )}
        </Card>
        </div>
      ) : (
        <Card>
          <CardHeader
            title="اختيار الأستاذ"
            subtitle="انقر على أي فترة لتبديلها بين متاح ومعتذر"
            action={
              <div className="w-full sm:w-64">
                <Select
                  value={activeDoctorId}
                  onChange={(e) => {
                    setSelectedDoctorId(e.target.value);
                    setDraftAvailability(null);
                  }}
                  options={activeDoctors.map((d) => ({
                    value: d._id,
                    label: d.fullName,
                  }))}
                />
              </div>
            }
          />
          <CardBody className="space-y-4">
            {activeDoctorId && (() => {
              const assignedHours = doctorHoursMap.get(activeDoctorId) || 0;
              const unavailableCount = workingDays.reduce((sum, day) => {
                return (
                  sum +
                  timeSlots.filter((slot) => {
                    const found = currentAvailability.find(
                      (item) => item.dayOfWeek === day && item.timeSlot === slot
                    );
                    return found ? found.isAvailable === false : false;
                  }).length
                );
              }, 0);
              const totalWeekSlots = workingDays.length * timeSlots.length;
              const liveAvailableSlots = Math.max(0, totalWeekSlots - unavailableCount);

              if (assignedHours > 0 && liveAvailableSlots < assignedHours) {
                return (
                  <ContextualHint tone="error">
                    الأوقات المتاحة حالياً ({liveAvailableSlots} فترة) لا تكفي لتغطية ساعات المواد المسندة لهذا الأستاذ ({assignedHours} ساعات أسبوعياً)؛ يُرجى إتاحة فترات إضافية قبل الحفظ.
                  </ContextualHint>
                );
              }
              if (assignedHours > 0) {
                return (
                  <ContextualHint tone="info">
                    هذا الأستاذ مكلّف بـ {assignedHours} ساعات تدريس أسبوعياً، ولديه حالياً {liveAvailableSlots} فترة متاحة من أصل {totalWeekSlots}.
                  </ContextualHint>
                );
              }
              return null;
            })()}
            {availLoading ? (
              <div className="py-10 text-center text-sm text-ink-muted">جاري تحميل مصفوفة التفرغ...</div>
            ) : (
              <DoctorAvailabilityPicker
                timeSlots={timeSlots}
                value={currentAvailability}
                onChange={setDraftAvailability}
              />
            )}
          </CardBody>
        </Card>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDoctor ? 'تحديث بيانات الأستاذ' : 'إضافة أستاذ جديد للقسم'}
      >
        <form onSubmit={handleSubmitDoctor} className="space-y-4">
          <Input
            label="الاسم الكامل واللقب العلمي"
            placeholder="مثال: د. هيفاء الشمري"
            value={form.fullName}
            onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
            required
          />
          {!editingDoctor ? (
            <>
              <Input
                label="البريد الإلكتروني الجامعي"
                type="email"
                dir="ltr"
                placeholder="doctor@mtu.edu.iq"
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

          <Input
            label="رقم الهاتف (اختياري)"
            dir="ltr"
            placeholder="+964 770 000 0000"
            value={form.phoneNumber}
            onChange={(e) => setForm((p) => ({ ...p, phoneNumber: e.target.value }))}
          />

          {editingDoctor && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 pt-1 text-sm font-medium text-[#d4d4d8]">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="h-5 w-5 shrink-0 accent-accent-hover"
              />
              <span className="break-anywhere">الحساب نشط ومسموح له بالتدريس والدخول</span>
            </label>
          )}

          <div className="flex flex-col-reverse gap-2.5 border-t border-white/[0.06] pt-3 xs:flex-row xs:justify-end">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setModalOpen(false)}
              className="w-full xs:w-auto"
            >
              إلغاء
            </Button>
            <Button type="submit" isLoading={saveDoctorMutation.isPending} className="w-full xs:w-auto">
              {editingDoctor ? 'حفظ التعديلات' : 'إضافة الأستاذ'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
