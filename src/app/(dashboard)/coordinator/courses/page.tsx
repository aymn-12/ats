'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, ArrowUpLeft } from 'lucide-react';
import { api, ApiErrorResponse } from '@/lib/api';
import { queryKeys, upsertInListCache, removeFromListCache } from '@/lib/queryKeys';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card } from '@/components/ui/Card';
import { Table, ColumnDef } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ContextualHint } from '@/components/shared/ReadinessPanel';
import { getCourseTypeLabelAr } from '@/lib/utils';
import { useToastStore } from '@/store/useToastStore';
import { useAuthStore } from '@/store/useAuthStore';

interface CourseRow {
  _id: string;
  name: string;
  code: string;
  department: string;
  creditHours: number;
  type: 'THEORY' | 'PRACTICAL' | 'ACTIVITY';
  stage?: { _id: string; name: string; stageNumber: number; section?: string };
  assignedDoctor?: { _id: string; fullName: string };
}

export default function CoordinatorCoursesPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastStore();
  const { user } = useAuthStore();
  const userDept = user?.department || 'قسم تقنيات أنظمة الحاسوب';

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CourseRow | null>(null);

  const [form, setForm] = useState({
    name: '',
    code: '',
    department: 'قسم تقنيات أنظمة الحاسوب',
    creditHours: '2',
    type: 'THEORY' as 'THEORY' | 'PRACTICAL' | 'ACTIVITY',
    stage: '',
    assignedDoctor: '',
  });

  const { data: coursesRes, isLoading } = useQuery({
    queryKey: queryKeys.courses,
    queryFn: async () => (await api.get('/courses')).data,
  });
  const { data: stagesRes } = useQuery({
    queryKey: queryKeys.stages,
    queryFn: async () => (await api.get('/stages')).data,
  });
  const { data: doctorsRes } = useQuery({
    queryKey: queryKeys.doctors,
    queryFn: async () => (await api.get('/doctors')).data,
  });
  const { data: roomsRes } = useQuery({
    queryKey: queryKeys.rooms,
    queryFn: async () => (await api.get('/rooms')).data,
  });
  const { data: settingsRes } = useQuery({
    queryKey: queryKeys.settings,
    queryFn: async () => (await api.get('/settings')).data,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        department: form.department.trim(),
        creditHours: Math.max(1, Number(form.creditHours) || 2),
        type: form.type,
        stage: form.stage,
        ...(form.assignedDoctor ? { assignedDoctor: form.assignedDoctor } : { assignedDoctor: null }),
      };
      if (editingCourse) {
        return (await api.put(`/courses/${editingCourse._id}`, payload)).data;
      }
      return (await api.post('/courses', payload)).data;
    },
    onSuccess: (res) => {
      upsertInListCache(queryClient, queryKeys.courses, res?.data, 'end');
      queryClient.invalidateQueries({ queryKey: ['timetable-readiness'] });
      showToast(res.message || 'تم حفظ المادة بنجاح', 'success');
      setModalOpen(false);
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر حفظ المادة', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => (await api.delete(`/courses/${id}`)).data,
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.courses });
      const prev = queryClient.getQueryData(queryKeys.courses);
      removeFromListCache(queryClient, queryKeys.courses, id);
      setDeleteTarget(null);
      return { prev };
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['timetable-readiness'] });
      showToast(res.message || 'تم حذف المادة بنجاح', 'success');
    },
    onError: (err: ApiErrorResponse, _id, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(queryKeys.courses, context.prev);
      }
      showToast(err.message || 'تعذر حذف المادة', 'error');
    },
  });

  const stages: Array<{ _id: string; name: string; section?: string; studentCount?: number }> = stagesRes?.data || [];
  const doctors = doctorsRes?.data || [];
  const courses: CourseRow[] = coursesRes?.data || [];
  const availableRooms: Array<{ roomType?: string; capacity?: number; isAvailable?: boolean }> = (
    roomsRes?.data || []
  ).filter((r: { isAvailable?: boolean }) => r.isAvailable !== false);
  const availableLabs = availableRooms.filter((r) => r.roomType === 'LAB');
  const maxLabCapacity = availableLabs.reduce((m, r) => Math.max(m, Number(r.capacity) || 0), 0);
  const unassignedCount = courses.filter((c) => !c.assignedDoctor).length;

  const workingDaysCount = settingsRes?.data?.workingDays?.length || 5;
  const slotsPerDayCount =
    settingsRes?.data?.periods?.filter((p: { isPaused?: boolean }) => !p.isPaused).length ||
    settingsRes?.data?.timeSlots?.length ||
    3;
  const weeklyCapacity = workingDaysCount * slotsPerDayCount;

  const selectedStage = stages.find((s) => s._id === form.stage);
  const selectedDoctorExistingHours = form.assignedDoctor
    ? courses
        .filter((c) => c.assignedDoctor?._id === form.assignedDoctor && c._id !== editingCourse?._id)
        .reduce((sum, c) => sum + (Number(c.creditHours) || 0), 0)
    : 0;
  const selectedDoctorProjectedHours =
    selectedDoctorExistingHours + Math.max(1, Number(form.creditHours) || 2);

  const openCreate = () => {
    setEditingCourse(null);
    setForm({
      name: '',
      code: '',
      department: userDept,
      creditHours: '2',
      type: 'THEORY',
      stage: stages[0]?._id || '',
      assignedDoctor: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: CourseRow) => {
    setEditingCourse(c);
    setForm({
      name: c.name,
      code: c.code,
      department: c.department,
      creditHours: String(c.creditHours),
      type: c.type,
      stage: c.stage?._id || '',
      assignedDoctor: c.assignedDoctor?._id || '',
    });
    setModalOpen(true);
  };

  const columns: ColumnDef<CourseRow>[] = [
    {
      key: 'name',
      header: 'المادة الدراسية',
      render: (c) => (
        <div>
          <p className="font-bold text-ink">{c.name}</p>
          <p className="text-[11px] font-mono text-ink-muted" dir="ltr">
            {c.code}
          </p>
        </div>
      ),
    },
    {
      key: 'stage',
      header: 'المرحلة والشعبة',
      render: (c) => (
        <span className="text-xs font-semibold text-[#d4d4d8]">
          {c.stage ? `${c.stage.name} — ${c.stage.section || 'الشعبة (1)'}` : '—'}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'التصنيف',
      render: (c) => (
        <Badge tone={c.type === 'PRACTICAL' ? 'amber' : c.type === 'ACTIVITY' ? 'slate' : 'blue'}>
          {getCourseTypeLabelAr(c.type)}
        </Badge>
      ),
    },
    {
      key: 'creditHours',
      header: 'الساعات الأسبوعية',
      render: (c) => <span className="tabular-nums font-bold text-ink">{c.creditHours} ساعة</span>,
    },
    {
      key: 'doctor',
      header: 'المدرس المسند إليه',
      render: (c) =>
        c.assignedDoctor ? (
          <span className="font-semibold text-ink">{c.assignedDoctor.fullName}</span>
        ) : (
          <Badge tone="red">غير مسندة</Badge>
        ),
    },
    {
      key: 'actions',
      header: 'الإجراءات',
      render: (c) => (
        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="icon" onClick={() => openEdit(c)} aria-label="تعديل">
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDeleteTarget(c)}
            className="text-rose-300 bg-rose-500/10 hover:bg-rose-500 hover:text-white"
            aria-label="حذف"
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
        title="المواد الدراسية وتوزيع الأساتذة"
        subtitle="إضافة المواد النظرية والعملية والأنشطة وتحديد عدد ساعاتها وأستاذ كل شعبة"
        action={
          <Button onClick={openCreate} disabled={stages.length === 0} className="w-full sm:w-auto">
            <Plus className="w-4 h-4" />
            <span>إضافة مادة دراسية</span>
          </Button>
        }
      />

      {stages.length === 0 ? (
        <ContextualHint
          tone="error"
          className="mb-4"
          action={
            <Link
              href="/coordinator/stages"
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3.5 py-1.5 text-xs font-bold text-rose-100 ring-1 ring-rose-400/30 transition-colors hover:bg-rose-500 hover:text-white"
            >
              <span>إضافة الشُعب أولاً</span>
              <ArrowUpLeft className="h-3.5 w-3.5" />
            </Link>
          }
        >
          تحتاج أولاً إلى تسجيل مرحلة وشعبة دراسية واحدة على الأقل في قسمك قبل البدء بإدخال المواد.
        </ContextualHint>
      ) : unassignedCount > 0 ? (
        <ContextualHint tone="warning" className="mb-4">
          {unassignedCount === 1
            ? 'توجد مادة واحدة لم يُحدَّد لها أستاذ بعد؛ تذكّر تعيين أستاذ لها قبل الانتقال إلى توليد الجدول.'
            : `توجد ${unassignedCount} مواد لم يُحدَّد لها أستاذ بعد؛ سيحتاج النظام إلى إسناد أستاذ لكل مادة قبل إتاحة توليد الجدول.`}
        </ContextualHint>
      ) : null}

      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-ink-muted">جاري تحميل المواد...</div>
        ) : (
          <Table columns={columns} data={courses} rowKey={(c) => c._id} />
        )}
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCourse ? 'تعديل مادة دراسية' : 'إضافة مادة دراسية جديدة'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="اسم المادة"
              placeholder="مثال: برمجة كائنية التوجه"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <Input
              label="رمز المادة"
              dir="ltr"
              placeholder="CS201"
              value={form.code}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="المرحلة والشعبة"
              placeholder="اختر الشعبة..."
              value={form.stage}
              onChange={(e) => setForm((p) => ({ ...p, stage: e.target.value }))}
              options={stages.map((s: { _id: string; name: string; section?: string }) => ({
                value: s._id,
                label: `${s.name} — ${s.section || 'الشعبة (1)'}`,
              }))}
              required
            />
            <Select
              label="الأستاذ / المدرس"
              placeholder="اختر الأستاذ..."
              value={form.assignedDoctor}
              onChange={(e) => setForm((p) => ({ ...p, assignedDoctor: e.target.value }))}
              options={doctors.map((d: { _id: string; fullName: string }) => ({
                value: d._id,
                label: d.fullName,
              }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="النوع (ن / ع)"
              value={form.type}
              onChange={(e) =>
                setForm((p) => ({ ...p, type: e.target.value as 'THEORY' | 'PRACTICAL' | 'ACTIVITY' }))
              }
              options={[
                { value: 'THEORY', label: 'نظري (ن)' },
                { value: 'PRACTICAL', label: 'عملي / مختبر (ع)' },
                { value: 'ACTIVITY', label: 'نشاط / إرشاد (-)' },
              ]}
            />
            <Input
              label="عدد الساعات الأسبوعية"
              type="number"
              min={1}
              max={10}
              value={form.creditHours}
              onChange={(e) => setForm((p) => ({ ...p, creditHours: e.target.value }))}
              required
            />
          </div>

          {!form.assignedDoctor && (
            <ContextualHint tone="info">
              يفضّل اختيار أستاذ للمادة الآن؛ لأن ترك المادة بدون أستاذ يمنع بناء الجدول الآلي لاحقاً.
            </ContextualHint>
          )}

          {form.type === 'PRACTICAL' &&
            availableRooms.length > 0 &&
            (availableLabs.length === 0 ||
              (selectedStage?.studentCount && selectedStage.studentCount > maxLabCapacity)) && (
              <ContextualHint tone="warning">
                {availableLabs.length === 0
                  ? 'لا توجد مختبرات عملية مفعّلة في المؤسسة حالياً؛ يُنصح بالتنسيق مع مدير المؤسسة لتوفير مختبر قبل توليد الجدول.'
                  : `عدد طلبة هذه الشعبة (${selectedStage?.studentCount} طالب) يفوق سعة أكبر مختبر متاح حالياً (${maxLabCapacity} طالب)؛ قد يتعذر جدولة هذه المادة العملية بدون تقسيم الشعبة أو توفير مختبر أوسع.`}
              </ContextualHint>
            )}

          {form.assignedDoctor && selectedDoctorProjectedHours > weeklyCapacity && (
            <ContextualHint tone="warning">
              مجموع الساعات المسندة لهذا الأستاذ سيصل إلى {selectedDoctorProjectedHours} ساعات، وهو أكثر من فترات الدوام الأسبوعية المتاحة ({weeklyCapacity} فترة).
            </ContextualHint>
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
            <Button type="submit" isLoading={saveMutation.isPending} className="w-full xs:w-auto">
              {editingCourse ? 'حفظ التعديل' : 'إضافة المادة'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
        title="تأكيد حذف المادة"
        message={`هل تريد حذف مادة "${deleteTarget?.name}"؟`}
        confirmLabel="حذف"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
