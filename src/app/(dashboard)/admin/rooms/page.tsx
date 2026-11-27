'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Search, CopyPlus, Power } from 'lucide-react';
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
import { cn } from '@/lib/utils';

interface RoomRow {
  _id: string;
  roomNumber: string;
  building: string;
  capacity: number;
  roomType: 'LECTURE_HALL' | 'LAB';
  features?: string[];
  isAvailable: boolean;
}

const FEATURE_PRESETS = ['بروجكتر', 'سبورة ذكية', 'أجهزة حاسوب', 'تبريد مركزي', 'شبكة داخلية'];

export default function AdminRoomsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastStore();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<RoomRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoomRow | null>(null);

  const [form, setForm] = useState({
    roomNumber: '',
    building: 'المبنى الرئيسي',
    capacity: '40',
    roomType: 'LECTURE_HALL' as 'LECTURE_HALL' | 'LAB',
    features: [] as string[],
    isAvailable: true,
  });

  const [bulkForm, setBulkForm] = useState({
    prefix: 'قاعة',
    startNumber: '1',
    count: '5',
    building: 'المبنى الرئيسي',
    capacity: '40',
    roomType: 'LECTURE_HALL' as 'LECTURE_HALL' | 'LAB',
  });

  const { data: roomsRes, isLoading } = useQuery({
    queryKey: queryKeys.rooms,
    queryFn: async () => (await api.get('/rooms')).data,
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: Omit<RoomRow, '_id'>) => {
      if (editingRoom) {
        return (await api.put(`/rooms/${editingRoom._id}`, payload)).data;
      }
      return (await api.post('/rooms', payload)).data;
    },
    onSuccess: (res) => {
      upsertInListCache(queryClient, queryKeys.rooms, res?.data, 'end');
      showToast(res.message || 'تم حفظ بيانات القاعة بنجاح', 'success');
      setModalOpen(false);
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر حفظ القاعة', 'error');
    },
  });

  const bulkCreateMutation = useMutation({
    mutationFn: async () =>
      (
        await api.post('/rooms/bulk', {
          prefix: bulkForm.prefix.trim(),
          startNumber: Math.max(1, Number(bulkForm.startNumber) || 1),
          count: Math.min(30, Math.max(1, Number(bulkForm.count) || 1)),
          building: bulkForm.building.trim(),
          capacity: Math.max(1, Number(bulkForm.capacity) || 40),
          roomType: bulkForm.roomType,
        })
      ).data,
    onSuccess: (res) => {
      const created: RoomRow[] = res?.data || [];
      for (const room of created) {
        upsertInListCache(queryClient, queryKeys.rooms, room, 'end');
      }
      showToast(res.message || `تمت إضافة ${created.length} قاعة بنجاح`, 'success');
      setBulkModalOpen(false);
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر إضافة القاعات', 'error');
    },
  });

  const toggleAvailabilityMutation = useMutation({
    mutationFn: async (room: RoomRow) =>
      (await api.put(`/rooms/${room._id}`, { isAvailable: !room.isAvailable })).data,
    onMutate: async (room) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.rooms });
      const prev = queryClient.getQueryData(queryKeys.rooms);
      upsertInListCache(queryClient, queryKeys.rooms, { ...room, isAvailable: !room.isAvailable }, 'end');
      return { prev };
    },
    onSuccess: (res) => {
      upsertInListCache(queryClient, queryKeys.rooms, res?.data, 'end');
      showToast(res?.data?.isAvailable ? 'تم تفعيل القاعة' : 'تم وضع القاعة في الصيانة', 'info');
    },
    onError: (err: ApiErrorResponse, _room, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(queryKeys.rooms, context.prev);
      }
      showToast(err.message || 'تعذر تغيير حالة القاعة', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => (await api.delete(`/rooms/${id}`)).data,
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.rooms });
      const prev = queryClient.getQueryData(queryKeys.rooms);
      removeFromListCache(queryClient, queryKeys.rooms, id);
      setDeleteTarget(null);
      return { prev };
    },
    onSuccess: (res) => {
      showToast(res.message || 'تم حذف القاعة بنجاح', 'success');
    },
    onError: (err: ApiErrorResponse, _id, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(queryKeys.rooms, context.prev);
      }
      showToast(err.message || 'تعذر حذف القاعة', 'error');
    },
  });

  const openCreateModal = () => {
    setEditingRoom(null);
    setForm({
      roomNumber: '',
      building: 'المبنى الرئيسي',
      capacity: '40',
      roomType: 'LECTURE_HALL',
      features: [],
      isAvailable: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (room: RoomRow) => {
    setEditingRoom(room);
    setForm({
      roomNumber: room.roomNumber,
      building: room.building,
      capacity: String(room.capacity),
      roomType: room.roomType,
      features: room.features || [],
      isAvailable: room.isAvailable,
    });
    setModalOpen(true);
  };

  const toggleFeature = (feat: string) => {
    setForm((p) => ({
      ...p,
      features: p.features.includes(feat)
        ? p.features.filter((f) => f !== feat)
        : [...p.features, feat],
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.roomNumber.trim() || !form.building.trim()) {
      showToast('يرجى إدخال اسم/رقم القاعة والمبنى', 'warning');
      return;
    }
    saveMutation.mutate({
      roomNumber: form.roomNumber.trim(),
      building: form.building.trim(),
      capacity: Math.max(1, Number(form.capacity) || 30),
      roomType: form.roomType,
      features: form.features,
      isAvailable: form.isAvailable,
    });
  };

  const rooms: RoomRow[] = (roomsRes?.data || []).filter((r: RoomRow) => {
    const matchType = typeFilter === 'ALL' || r.roomType === typeFilter;
    const matchSearch =
      !search.trim() ||
      r.roomNumber.toLowerCase().includes(search.toLowerCase()) ||
      r.building.toLowerCase().includes(search.toLowerCase());
    return matchType && matchSearch;
  });

  const columns: ColumnDef<RoomRow>[] = [
    {
      key: 'roomNumber',
      header: 'اسم / رقم القاعة',
      render: (r) => (
        <div>
          <span className="font-bold text-ink" dir="auto">
            {r.roomNumber}
          </span>
          {r.features && r.features.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {r.features.map((f) => (
                <span
                  key={f}
                  className="rounded-full bg-elevated px-2 py-0.5 text-[10px] text-ink-muted ring-1 ring-white/[0.06]"
                >
                  {f}
                </span>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'building',
      header: 'المبنى',
      render: (r) => <span className="text-[#d4d4d8]">{r.building}</span>,
    },
    {
      key: 'roomType',
      header: 'النوع',
      render: (r) => (
        <Badge tone={r.roomType === 'LAB' ? 'amber' : 'blue'}>
          {r.roomType === 'LAB' ? 'مختبر عملي' : 'قاعة نظرية'}
        </Badge>
      ),
    },
    {
      key: 'capacity',
      header: 'السعة',
      render: (r) => <span className="tabular-nums font-semibold text-ink">{r.capacity} مقعد</span>,
    },
    {
      key: 'isAvailable',
      header: 'الحالة',
      render: (r) => (
        <Badge tone={r.isAvailable ? 'emerald' : 'red'}>
          {r.isAvailable ? 'متاحة للتدريس' : 'مغلقة / صيانة'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'الإجراءات',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => toggleAvailabilityMutation.mutate(r)}
            title={r.isAvailable ? 'تحويل لصيانة' : 'إتاحة للتدريس'}
            aria-label={r.isAvailable ? 'تحويل لصيانة' : 'إتاحة للتدريس'}
            className={
              r.isAvailable
                ? 'bg-amber-500/10 text-amber-300 hover:bg-amber-500 hover:text-[#111113]'
                : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500 hover:text-[#111113]'
            }
          >
            <Power className="w-3.5 h-3.5" />
          </Button>
          <Button variant="secondary" size="icon" onClick={() => openEditModal(r)} aria-label="تعديل">
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDeleteTarget(r)}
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
        title="إدارة القاعات والمختبرات"
        subtitle="إضافة وتحديث القاعات الدراسية والمختبرات وسعاتها والتجهيزات المعتمدة"
        action={
          <div className="flex flex-col xs:flex-row gap-2 w-full sm:w-auto">
            <Button variant="secondary" onClick={() => setBulkModalOpen(true)} className="w-full xs:w-auto">
              <CopyPlus className="w-4 h-4" />
              <span>إضافة دفعة</span>
            </Button>
            <Button onClick={openCreateModal} className="w-full xs:w-auto">
              <Plus className="w-4 h-4" />
              <span>إضافة قاعة</span>
            </Button>
          </div>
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
              placeholder="ابحث برقم القاعة أو اسم المبنى..."
              className="h-11 w-full rounded-full bg-input pe-4 ps-10 text-sm text-ink ring-1 ring-white/[0.08] transition-all placeholder-[#4e4e54] focus:outline-none focus:ring-accent-hover/70"
            />
          </div>
          <div className="w-full sm:w-56">
            <Select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              options={[
                { value: 'ALL', label: 'جميع القاعات والمختبرات' },
                { value: 'LECTURE_HALL', label: 'القاعات النظرية فقط' },
                { value: 'LAB', label: 'المختبرات العملية فقط' },
              ]}
            />
          </div>
        </CardBody>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-ink-muted">جاري تحميل القاعات...</div>
        ) : (
          <Table columns={columns} data={rooms} rowKey={(r) => r._id} />
        )}
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRoom ? 'تعديل بيانات القاعة' : 'إضافة قاعة أو مختبر جديد'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="رقم / اسم القاعة"
            placeholder="مثال: 1 أو Lab 1"
            value={form.roomNumber}
            onChange={(e) => setForm((p) => ({ ...p, roomNumber: e.target.value }))}
            required
          />
          <Input
            label="المبنى / الجناح"
            placeholder="المبنى الرئيسي"
            value={form.building}
            onChange={(e) => setForm((p) => ({ ...p, building: e.target.value }))}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="نوع القاعة"
              value={form.roomType}
              onChange={(e) =>
                setForm((p) => ({ ...p, roomType: e.target.value as 'LECTURE_HALL' | 'LAB' }))
              }
              options={[
                { value: 'LECTURE_HALL', label: 'قاعة محاضرات نظرية' },
                { value: 'LAB', label: 'مختبر عملي' },
              ]}
            />
            <Input
              label="السعة (عدد المقاعد)"
              type="number"
              min={1}
              value={form.capacity}
              onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))}
              required
            />
          </div>

          <div>
            <p className="text-xs sm:text-sm font-semibold text-[#d4d4d8] mb-2">التجهيزات المتوفرة</p>
            <div className="flex flex-wrap gap-2">
              {FEATURE_PRESETS.map((feat) => {
                const active = form.features.includes(feat);
                return (
                  <button
                    key={feat}
                    type="button"
                    onClick={() => toggleFeature(feat)}
                    className={cn(
                      'min-h-10 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all',
                      active
                        ? 'bg-accent text-white'
                        : 'bg-input text-ink-muted ring-1 ring-white/[0.08] hover:text-white'
                    )}
                  >
                    {feat}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 pt-1 text-sm font-medium text-[#d4d4d8]">
            <input
              type="checkbox"
              checked={form.isAvailable}
              onChange={(e) => setForm((p) => ({ ...p, isAvailable: e.target.checked }))}
              className="h-5 w-5 shrink-0 accent-accent-hover"
            />
            <span className="break-anywhere">القاعة جاهزة ومتاحة للاستخدام في الجداول</span>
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
              {editingRoom ? 'حفظ التعديلات' : 'إضافة القاعة'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        title="إضافة دفعة قاعات متسلسلة"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            bulkCreateMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="البادئة"
              placeholder="قاعة"
              value={bulkForm.prefix}
              onChange={(e) => setBulkForm((p) => ({ ...p, prefix: e.target.value }))}
            />
            <Input
              label="تبدأ من رقم"
              type="number"
              min={1}
              value={bulkForm.startNumber}
              onChange={(e) => setBulkForm((p) => ({ ...p, startNumber: e.target.value }))}
              required
            />
            <Input
              label="العدد"
              type="number"
              min={1}
              max={30}
              value={bulkForm.count}
              onChange={(e) => setBulkForm((p) => ({ ...p, count: e.target.value }))}
              required
            />
          </div>
          <Input
            label="المبنى"
            value={bulkForm.building}
            onChange={(e) => setBulkForm((p) => ({ ...p, building: e.target.value }))}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="نوع القاعات"
              value={bulkForm.roomType}
              onChange={(e) =>
                setBulkForm((p) => ({ ...p, roomType: e.target.value as 'LECTURE_HALL' | 'LAB' }))
              }
              options={[
                { value: 'LECTURE_HALL', label: 'قاعات محاضرات نظرية' },
                { value: 'LAB', label: 'مختبرات عملية' },
              ]}
            />
            <Input
              label="السعة لكل قاعة"
              type="number"
              min={1}
              value={bulkForm.capacity}
              onChange={(e) => setBulkForm((p) => ({ ...p, capacity: e.target.value }))}
              required
            />
          </div>
          <div className="flex flex-col-reverse gap-2.5 border-t border-white/[0.06] pt-3 xs:flex-row xs:justify-end">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setBulkModalOpen(false)}
              className="w-full xs:w-auto"
            >
              إلغاء
            </Button>
            <Button type="submit" isLoading={bulkCreateMutation.isPending} className="w-full xs:w-auto">
              إنشاء الدفعة
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
        title="تأكيد حذف القاعة"
        message={`هل أنت متأكد من حذف القاعة "${deleteTarget?.roomNumber}"؟`}
        confirmLabel="نعم، احذف"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
