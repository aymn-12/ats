'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2 } from 'lucide-react';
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
import { useToastStore } from '@/store/useToastStore';
import { useAuthStore } from '@/store/useAuthStore';

interface StageRow {
  _id: string;
  name: string;
  stageNumber: number;
  section?: string;
  branch?: string;
  department: string;
  studentCount: number;
  shift: 'MORNING' | 'EVENING';
}

export default function CoordinatorStagesPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastStore();
  const { user } = useAuthStore();
  const userDept = user?.department || 'قسم تقنيات أنظمة الحاسوب';

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStage, setEditingStage] = useState<StageRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StageRow | null>(null);

  const [form, setForm] = useState({
    name: 'المرحلة الثانية',
    stageNumber: '2',
    section: 'الشعبة (1)',
    branch: 'فرع أنظمة الحاسوب',
    department: 'قسم تقنيات أنظمة الحاسوب',
    studentCount: '35',
    shift: 'MORNING' as 'MORNING' | 'EVENING',
  });

  const { data: stagesRes, isLoading } = useQuery({
    queryKey: queryKeys.stages,
    queryFn: async () => (await api.get('/stages')).data,
  });

  const { data: roomsRes } = useQuery({
    queryKey: queryKeys.rooms,
    queryFn: async () => (await api.get('/rooms')).data,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name.trim(),
        stageNumber: Number(form.stageNumber) || 1,
        section: form.section.trim() || 'الشعبة (1)',
        branch: form.branch.trim(),
        department: form.department.trim(),
        studentCount: Math.max(1, Number(form.studentCount) || 30),
        shift: form.shift,
      };
      if (editingStage) {
        return (await api.put(`/stages/${editingStage._id}`, payload)).data;
      }
      return (await api.post('/stages', payload)).data;
    },
    onSuccess: (res) => {
      upsertInListCache(queryClient, queryKeys.stages, res?.data, 'end');
      queryClient.invalidateQueries({ queryKey: ['timetable-readiness'] });
      showToast(res.message || 'تم حفظ المرحلة والشعبة بنجاح', 'success');
      setModalOpen(false);
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر حفظ المرحلة', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => (await api.delete(`/stages/${id}`)).data,
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.stages });
      const prev = queryClient.getQueryData(queryKeys.stages);
      removeFromListCache(queryClient, queryKeys.stages, id);
      setDeleteTarget(null);
      return { prev };
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['timetable-readiness'] });
      showToast(res.message || 'تم حذف المرحلة بنجاح', 'success');
    },
    onError: (err: ApiErrorResponse, _id, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(queryKeys.stages, context.prev);
      }
      showToast(err.message || 'تعذر حذف المرحلة', 'error');
    },
  });

  const openCreate = () => {
    setEditingStage(null);
    setForm({
      name: 'المرحلة الثانية',
      stageNumber: '2',
      section: 'الشعبة (1)',
      branch: '',
      department: userDept,
      studentCount: '35',
      shift: 'MORNING',
    });
    setModalOpen(true);
  };

  const openEdit = (s: StageRow) => {
    setEditingStage(s);
    setForm({
      name: s.name,
      stageNumber: String(s.stageNumber),
      section: s.section || 'الشعبة (1)',
      branch: s.branch || '',
      department: s.department,
      studentCount: String(s.studentCount),
      shift: s.shift,
    });
    setModalOpen(true);
  };

  const stages: StageRow[] = stagesRes?.data || [];
  const availableRooms: Array<{ capacity?: number; isAvailable?: boolean }> = (roomsRes?.data || []).filter(
    (r: { isAvailable?: boolean }) => r.isAvailable !== false
  );
  const maxRoomCapacity = availableRooms.reduce(
    (max, r) => Math.max(max, Number(r.capacity) || 0),
    0
  );
  const oversizedStages =
    maxRoomCapacity > 0 ? stages.filter((s) => s.studentCount > maxRoomCapacity) : [];

  const columns: ColumnDef<StageRow>[] = [
    {
      key: 'name',
      header: 'المرحلة والشعبة',
      render: (s) => (
        <div>
          <p className="font-bold text-ink">
            {s.name} — {s.section || 'الشعبة (1)'}
          </p>
          {s.branch && <p className="text-xs text-ink-muted">{s.branch}</p>}
        </div>
      ),
    },
    { key: 'department', header: 'القسم', render: (s) => <span className="text-[#d4d4d8]">{s.department}</span> },
    {
      key: 'shift',
      header: 'الدراسة',
      render: (s) => (
        <Badge tone={s.shift === 'MORNING' ? 'blue' : 'slate'}>
          {s.shift === 'MORNING' ? 'صباحي' : 'مسائي'}
        </Badge>
      ),
    },
    {
      key: 'studentCount',
      header: 'عدد الطلبة',
      render: (s) => <span className="tabular-nums font-semibold text-ink">{s.studentCount} طالب</span>,
    },
    {
      key: 'actions',
      header: 'الإجراءات',
      render: (s) => (
        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="icon" onClick={() => openEdit(s)} aria-label="تعديل">
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDeleteTarget(s)}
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
        title="المراحل الدراسية والشُعب"
        subtitle="أضف كل شعبة (مثلاً الشعبة 1 والشعبة 2 للمرحلة الثانية) لتظهر جنباً إلى جنب في مصفوفة الجدول"
        action={
          <Button onClick={openCreate} className="w-full sm:w-auto">
            <Plus className="w-4 h-4" />
            <span>إضافة مرحلة / شعبة</span>
          </Button>
        }
      />

      {!isLoading && stages.length === 0 && (
        <ContextualHint tone="info" className="mb-4">
          الخطوة الأولى في بناء جدول قسمك هي تسجيل المراحل والشُعب الدراسية مع عدد طلبتها، لتتمكن بعدها من إضافة المواد وتوزيعها.
        </ContextualHint>
      )}

      {!isLoading && oversizedStages.length > 0 && (
        <ContextualHint tone="warning" className="mb-4">
          عدد الطلبة في {oversizedStages.map((s) => `«${s.name} — ${s.section || 'الشعبة (1)'}»`).join(' و ')} يفوق سعة أكبر قاعة متاحة حالياً ({maxRoomCapacity} طالب)؛ يُنصح بتقسيم الشعبة أو التنسيق مع الإدارة لتوفير قاعة أوسع.
        </ContextualHint>
      )}

      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-ink-muted">جاري تحميل المراحل والشُعب...</div>
        ) : (
          <Table columns={columns} data={stages} rowKey={(s) => s._id} />
        )}
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStage ? 'تعديل المرحلة / الشعبة' : 'إضافة مرحلة وشعبة جديدة'}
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
              label="اسم المرحلة"
              placeholder="المرحلة الثانية"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <Select
              label="رقم المرحلة"
              value={form.stageNumber}
              onChange={(e) => setForm((p) => ({ ...p, stageNumber: e.target.value }))}
              options={[
                { value: '1', label: 'الأولى (1)' },
                { value: '2', label: 'الثانية (2)' },
                { value: '3', label: 'الثالثة (3)' },
                { value: '4', label: 'الرابعة (4)' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="الشعبة"
              placeholder="الشعبة (1) أو الشعبة (2)"
              value={form.section}
              onChange={(e) => setForm((p) => ({ ...p, section: e.target.value }))}
              required
            />
            <Input
              label="الفرع (اختياري)"
              placeholder="فرع أنظمة الحاسوب"
              value={form.branch}
              onChange={(e) => setForm((p) => ({ ...p, branch: e.target.value }))}
            />
          </div>

          <Input
            label="القسم العلمي"
            value={form.department}
            onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="عدد الطلبة في الشعبة"
              type="number"
              min={1}
              value={form.studentCount}
              onChange={(e) => setForm((p) => ({ ...p, studentCount: e.target.value }))}
              required
            />
            <Select
              label="نوع الدراسة"
              value={form.shift}
              onChange={(e) => setForm((p) => ({ ...p, shift: e.target.value as 'MORNING' | 'EVENING' }))}
              options={[
                { value: 'MORNING', label: 'الدراسات الصباحية' },
                { value: 'EVENING', label: 'الدراسات المسائية' },
              ]}
            />
          </div>

          {maxRoomCapacity > 0 && Number(form.studentCount) > maxRoomCapacity && (
            <ContextualHint tone="warning">
              ملاحظة: أكبر قاعة متاحة حالياً في المؤسسة تتسع لـ {maxRoomCapacity} طالب فقط؛ قد يتعذر تسكين هذه الشعبة لاحقاً ما لم يتم تقسيمها أو توفير قاعة أكبر.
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
              {editingStage ? 'حفظ التغييرات' : 'إضافة الشعبة'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
        title="تأكيد الحذف"
        message={`هل أنت متأكد من حذف "${deleteTarget?.name} — ${deleteTarget?.section || 'الشعبة (1)'}"؟`}
        confirmLabel="حذف"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
