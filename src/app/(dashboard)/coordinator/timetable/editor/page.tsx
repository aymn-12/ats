'use client';

import React, { useState, useMemo, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Printer,
  Send,
  Sparkles,
  Columns,
  Rows,
  Layers,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { api, ApiErrorResponse } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { TimetableCanvas, PopulatedSlot } from '@/components/timetable/TimetableCanvas';
import { AddSlotModal } from '@/components/timetable/AddSlotModal';
import { ConflictAlertModal, ConflictDetail } from '@/components/timetable/ConflictAlertModal';
import {
  AlternativeSuggesterDrawer,
  AlternativeSuggestion,
} from '@/components/timetable/AlternativeSuggesterDrawer';
import {
  DEFAULT_PERIODS,
  ALL_ACADEMIC_DAYS,
  DAYS_AR,
  PeriodConfig,
  matchesPeriodSlot,
  getTimetableStatusLabelAr,
  cn,
} from '@/lib/utils';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';
import {
  queryKeys,
  upsertInListCache,
  patchTimetableSynced,
  patchTimetableStatus,
  patchSlotDeleted,
  patchSlotUpdated,
  removeTimetableEverywhere,
} from '@/lib/queryKeys';
import { useToastStore } from '@/store/useToastStore';

function TimetableEditorContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryId = searchParams.get('id') || '';
  const queryClient = useQueryClient();
  const { showToast } = useToastStore();
  const prefersReduced = useReducedMotion();

  // الفلاتر السياقية مثل سير عمل المقرّر في uams-f
  const [selectedTimetableOverride, setSelectedTimetableOverride] = useState('');
  const [selectedStageNumOverride, setSelectedStageNumOverride] = useState<number | null>(null);
  const [selectedShift, setSelectedShift] = useState<'MORNING' | 'EVENING'>('MORNING');
  const [selectedSectionIdOverride, setSelectedSectionIdOverride] = useState('');

  // نوافذ تخصيص الشُعب والأعمدة والصفوف وتبديل القاعة
  const [addSectionModal, setAddSectionModal] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const [newSectionCount, setNewSectionCount] = useState('35');

  const [addPeriodModal, setAddPeriodModal] = useState(false);
  const [newPeriodStart, setNewPeriodStart] = useState('14:00');
  const [newPeriodEnd, setNewPeriodEnd] = useState('15:40');

  const [editPeriodModal, setEditPeriodModal] = useState<PeriodConfig | null>(null);
  const [editPeriodStart, setEditPeriodStart] = useState('');
  const [editPeriodEnd, setEditPeriodEnd] = useState('');
  const [editPeriodPaused, setEditPeriodPaused] = useState(false);

  const [manageDaysModal, setManageDaysModal] = useState(false);
  const [periodToDelete, setPeriodToDelete] = useState<number | null>(null);
  const [editRoomSlot, setEditRoomSlot] = useState<PopulatedSlot | null>(null);
  const [nextRoomId, setNextRoomId] = useState('');

  // نافذة إضافة محاضرة وكشف التعارض والبدائل والنشر
  const [addModalState, setAddModalState] = useState<{
    open: boolean;
    dayOfWeek: number;
    period: PeriodConfig;
  }>({ open: false, dayOfWeek: 0, period: DEFAULT_PERIODS[0] });

  const [conflictModal, setConflictModal] = useState<{
    open: boolean;
    conflicts: ConflictDetail[];
    suggestions: AlternativeSuggestion[];
    pendingMoveSlotId: string | null;
  }>({ open: false, conflicts: [], suggestions: [], pendingMoveSlotId: null });
  const [suggesterOpen, setSuggesterOpen] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [deleteTimetableConfirmOpen, setDeleteTimetableConfirmOpen] = useState(false);
  const [movingDoctorId, setMovingDoctorId] = useState<string | null>(null);

  // الاستعلامات (Cached عبر React Query)
  const { data: settingsRes } = useQuery({
    queryKey: queryKeys.settings,
    queryFn: async () => (await api.get('/settings')).data,
  });
  const { data: timetablesRes } = useQuery({
    queryKey: queryKeys.timetables,
    queryFn: async () => (await api.get('/timetables')).data,
  });
  const { data: stagesRes } = useQuery({
    queryKey: queryKeys.stages,
    queryFn: async () => (await api.get('/stages')).data,
  });
  const { data: coursesRes } = useQuery({
    queryKey: queryKeys.courses,
    queryFn: async () => (await api.get('/courses')).data,
  });
  const { data: doctorsRes } = useQuery({
    queryKey: queryKeys.doctors,
    queryFn: async () => (await api.get('/doctors')).data,
  });
  const { data: roomsRes } = useQuery({
    queryKey: queryKeys.rooms,
    queryFn: async () => (await api.get('/rooms')).data,
  });

  const timetablesList = useMemo(() => timetablesRes?.data || [], [timetablesRes]);
  const validQueryId =
    queryId &&
    (!timetablesRes || timetablesList.some((t: { _id: string }) => t._id === queryId))
      ? queryId
      : '';
  const selectedTimetableId = selectedTimetableOverride || validQueryId || timetablesList[0]?._id || '';

  const { data: activeTimetableRes, isLoading: ttLoading } = useQuery({
    queryKey: queryKeys.timetable(selectedTimetableId),
    enabled: Boolean(selectedTimetableId),
    queryFn: async () => (await api.get(`/timetables/${selectedTimetableId}`)).data,
  });

  const activeTimetable = activeTimetableRes?.data;

  const { data: movingDocAvailRes } = useQuery({
    queryKey: queryKeys.doctorAvailability(movingDoctorId || '', activeTimetable?.semester),
    enabled: Boolean(movingDoctorId && activeTimetable?.semester),
    queryFn: async () =>
      (
        await api.get(
          `/doctors/${movingDoctorId}/availability?semester=${encodeURIComponent(activeTimetable.semester)}`
        )
      ).data,
  });
  const periods: PeriodConfig[] =
    settingsRes?.data?.periods?.length > 0 ? settingsRes.data.periods : DEFAULT_PERIODS;
  const activeDays: number[] =
    settingsRes?.data?.workingDays?.length > 0
      ? settingsRes.data.workingDays
      : [0, 1, 2, 3, 4];

  // تصفية الشُعب التابعة لقسم الجدول المحدد والمرحلة ونوع الدراسة
  const allStages = useMemo(() => stagesRes?.data || [], [stagesRes]);
  const targetDepartment = activeTimetable?.department || allStages[0]?.department || '';
  const selectedStageNum = selectedStageNumOverride ?? allStages[0]?.stageNumber ?? 1;
  const stageSections = useMemo(
    () =>
      allStages.filter(
        (s: { stageNumber: number; shift?: string; department?: string }) =>
          (!targetDepartment || s.department === targetDepartment) &&
          Number(s.stageNumber) === Number(selectedStageNum) &&
          (!s.shift || s.shift === selectedShift)
      ),
    [allStages, targetDepartment, selectedStageNum, selectedShift]
  );

  const activeSection =
    stageSections.find((s: { _id: string }) => s._id === selectedSectionIdOverride) ||
    stageSections[0] ||
    null;

  // تصفية المحاضرات الظاهرة للشعبة المحددة فقط (مثل جدول uams-f!)
  const sectionSlots: PopulatedSlot[] = useMemo(() => {
    const allSlots: PopulatedSlot[] = activeTimetable?.slots || [];
    if (!activeSection) return [];
    return allSlots.filter(
      (s) => s.stage?._id === activeSection._id && s.status !== 'CANCELLED'
    );
  }, [activeTimetable, activeSection]);

  // مزامنة تعديلات الهيكل (الفترات / الأيام) مع الخادم
  const syncSettingsMutation = useMutation({
    mutationFn: async (payload: { periods?: PeriodConfig[]; workingDays?: number[] }) =>
      (await api.put('/settings', payload)).data,
    onSuccess: (res) => {
      if (res?.data) {
        queryClient.setQueryData(queryKeys.settings, (old: { success?: boolean } | undefined) => ({
          ...(old || { success: true }),
          data: res.data,
        }));
      }
      showToast(res.message || 'تم تحديث ومزامنة هيكل الجدول بنجاح', 'success');
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر حفظ التعديلات', 'error');
    },
  });

  // إنشاء شعبة جديدة مباشرة من المحرر
  const addSectionMutation = useMutation({
    mutationFn: async () =>
      (
        await api.post('/stages', {
          name: `المرحلة ${selectedStageNum}`,
          stageNumber: selectedStageNum,
          section: newSectionName.trim(),
          department: activeTimetable?.department || 'قسم تقنيات أنظمة الحاسوب',
          branch: activeTimetable?.branch || '',
          studentCount: Math.max(1, Number(newSectionCount) || 35),
          shift: selectedShift,
        })
      ).data,
    onSuccess: (res) => {
      upsertInListCache(queryClient, queryKeys.stages, res?.data, 'end');
      if (res?.data?._id) setSelectedSectionIdOverride(res.data._id);
      setNewSectionName('');
      setAddSectionModal(false);
      showToast('تمت إضافة الشُعبة الجديدة للمرحلة بنجاح', 'success');
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر إضافة الشُعبة', 'error');
    },
  });

  // إضافة محاضرة مع فحص التعارض الكامل عبر كل الشُعب والقاعات والأساتذة
  const addSlotMutation = useMutation({
    mutationFn: async (payload: {
      courseId: string;
      stageId: string;
      doctorId: string;
      roomId: string;
      dayOfWeek: number;
      timeSlot: string;
      type: 'THEORY' | 'PRACTICAL' | 'ACTIVITY';
    }) => (await api.post(`/timetables/${selectedTimetableId}/slots`, payload)).data,
    onSuccess: (res) => {
      patchTimetableSynced(queryClient, res?.data);
      showToast(res.message || 'تم تثبيت المحاضرة دون أي تعارض', 'success');
      setAddModalState((prev) => ({ ...prev, open: false }));
    },
    onError: (
      err: ApiErrorResponse & {
        conflicts?: ConflictDetail[];
        suggestedAlternatives?: AlternativeSuggestion[];
      }
    ) => {
      if (err.conflicts && err.conflicts.length > 0) {
        setConflictModal({
          open: true,
          conflicts: err.conflicts,
          suggestions: err.suggestedAlternatives || [],
          pendingMoveSlotId: null,
        });
      } else {
        showToast(err.message || 'تعذر إضافة المحاضرة', 'error');
      }
    },
  });

  // تحديث أو نقل محاضرة أو تغيير قاعتها
  const updateSlotMutation = useMutation({
    mutationFn: async ({
      slotId,
      dayOfWeek,
      timeSlot,
      roomId,
    }: {
      slotId: string;
      dayOfWeek: number;
      timeSlot: string;
      roomId: string;
    }) =>
      (
        await api.put(`/timetables/${selectedTimetableId}/slots/${slotId}`, {
          dayOfWeek,
          timeSlot,
          roomId,
        })
      ).data,
    onSuccess: (res) => {
      patchSlotUpdated(queryClient, selectedTimetableId, res?.data);
      showToast(res.message || 'تم تحديث الموعد وإشعار الأستاذ بنجاح', 'success');
      setSuggesterOpen(false);
      setEditRoomSlot(null);
    },
    onError: (err: ApiErrorResponse & { conflicts?: ConflictDetail[] }) => {
      if (err.conflicts && err.conflicts.length > 0) {
        setConflictModal({
          open: true,
          conflicts: err.conflicts,
          suggestions: [],
          pendingMoveSlotId: null,
        });
      } else {
        showToast(err.message || 'تعذر تحديث المحاضرة', 'error');
      }
    },
  });

  const deleteSlotMutation = useMutation({
    mutationFn: async (slotId: string) =>
      (await api.delete(`/timetables/${selectedTimetableId}/slots/${slotId}`)).data,
    onMutate: async (slotId: string) => {
      const targetTid = selectedTimetableId;
      await queryClient.cancelQueries({ queryKey: queryKeys.timetable(targetTid) });
      const prevTimetable = queryClient.getQueryData(queryKeys.timetable(targetTid));
      patchSlotDeleted(queryClient, targetTid, slotId);
      return { targetTid, prevTimetable };
    },
    onSuccess: (res) => {
      showToast(res.message || 'تم إزالة المحاضرة وتفريغ القاعة', 'info');
    },
    onError: (err: ApiErrorResponse, _slotId, context) => {
      if (context?.prevTimetable !== undefined) {
        queryClient.setQueryData(queryKeys.timetable(context.targetTid), context.prevTimetable);
      }
      showToast(err.message || 'تعذر حذف المحاضرة', 'error');
    },
  });

  const publishMutation = useMutation({
    mutationFn: async () => (await api.put(`/timetables/${selectedTimetableId}/publish`)).data,
    onSuccess: (res) => {
      patchTimetableStatus(queryClient, selectedTimetableId, 'PUBLISHED', res?.data?.updatedAt);
      showToast(res.message || 'تم اعتماد ونشر الجدول لجميع الأساتذة', 'success');
      setPublishConfirmOpen(false);
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر اعتماد الجدول', 'error');
    },
  });

  const unpublishMutation = useMutation({
    mutationFn: async () => (await api.put(`/timetables/${selectedTimetableId}/unpublish`)).data,
    onSuccess: (res) => {
      patchTimetableStatus(queryClient, selectedTimetableId, 'DRAFT', res?.data?.updatedAt);
      showToast(res.message || 'تم إلغاء الاعتماد وإرجاع الجدول إلى مسودة', 'success');
    },
    onError: (err: ApiErrorResponse) => {
      showToast(err.message || 'تعذر إلغاء اعتماد الجدول', 'error');
    },
  });

  const deleteTimetableMutation = useMutation({
    mutationFn: async (timetableId: string) =>
      (await api.delete(`/timetables/${timetableId}`)).data,
    onMutate: async (timetableId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.timetables });
      const prevTimetables = queryClient.getQueryData(queryKeys.timetables);
      const prevTimetable = queryClient.getQueryData(queryKeys.timetable(timetableId));
      setSelectedTimetableOverride('');
      setDeleteTimetableConfirmOpen(false);
      removeTimetableEverywhere(queryClient, timetableId);
      if (queryId) {
        router.replace('/coordinator/timetable/editor');
      }
      return { deletedId: timetableId, prevTimetables, prevTimetable };
    },
    onSuccess: (res) => {
      showToast(res.message || 'تم حذف الجدول الدراسي بنجاح', 'success');
    },
    onError: (err: ApiErrorResponse, _timetableId, context) => {
      if (context?.prevTimetables !== undefined) {
        queryClient.setQueryData(queryKeys.timetables, context.prevTimetables);
      }
      if (context?.prevTimetable !== undefined) {
        queryClient.setQueryData(queryKeys.timetable(context.deletedId), context.prevTimetable);
      }
      showToast(err.message || 'تعذر حذف الجدول', 'error');
    },
  });

  // فحص التعارض اللحظي عند النقل أو السحب والإفلات
  const handleMoveSlot = async (
    slot: PopulatedSlot,
    targetDay: number,
    targetTimeSlot: string,
    targetRoomId: string
  ) => {
    const targetPeriodObj = periods.find((p) => `${p.startTime}-${p.endTime}` === targetTimeSlot);
    if (targetPeriodObj && slot.dayOfWeek === targetDay && matchesPeriodSlot(slot.timeSlot, targetPeriodObj)) {
      return;
    }

    try {
      const res = (
        await api.post('/timetables/validate-slot', {
          timetableId: selectedTimetableId,
          slotId: slot._id,
          doctorId: slot.doctor._id,
          roomId: targetRoomId,
          stageId: slot.stage._id,
          dayOfWeek: targetDay,
          timeSlot: targetTimeSlot,
          courseType: slot.type,
          semester: activeTimetable?.semester,
        })
      ).data;

      if (res.isValid) {
        updateSlotMutation.mutate({
          slotId: slot._id,
          dayOfWeek: targetDay,
          timeSlot: targetTimeSlot,
          roomId: targetRoomId,
        });
      } else {
        setConflictModal({
          open: true,
          conflicts: res.conflicts || [],
          suggestions: res.suggestedAlternatives || [],
          pendingMoveSlotId: slot._id,
        });
      }
    } catch (err) {
      const apiErr = err as ApiErrorResponse;
      showToast(apiErr.message || 'تعذر فحص التضارب', 'error');
    }
  };

  // عمليات الأعمدة والصفوف
  const handleAddPeriodSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPeriodStart.trim() || !newPeriodEnd.trim()) return;
    const nextNum = periods.length + 1;
    const headerTime = `${newPeriodStart.trim()} - ${newPeriodEnd.trim()}`;
    const updated: PeriodConfig[] = [
      ...periods,
      {
        periodNumber: nextNum,
        headerTime,
        startTime: newPeriodStart.trim(),
        endTime: newPeriodEnd.trim(),
        isPaused: false,
        pauseReason: '',
        subHours: [
          { label: `الساعة الأولى (${newPeriodStart.trim()})` },
          { label: `الساعة الثانية (${newPeriodEnd.trim()})` },
        ],
      },
    ];
    setAddPeriodModal(false);
    syncSettingsMutation.mutate({ periods: updated });
  };

  const handleTogglePausePeriod = (periodNum: number) => {
    const updated = periods.map((p) =>
      p.periodNumber === periodNum
        ? {
            ...p,
            isPaused: !p.isPaused,
            pauseReason: !p.isPaused ? 'فترة استراحة / موقوفة مؤقتاً' : '',
          }
        : p
    );
    syncSettingsMutation.mutate({ periods: updated });
  };

  const handleSaveEditPeriod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPeriodModal || !editPeriodStart.trim() || !editPeriodEnd.trim()) return;
    const headerTime = `${editPeriodStart.trim()} - ${editPeriodEnd.trim()}`;
    const updated = periods.map((p) =>
      p.periodNumber === editPeriodModal.periodNumber
        ? {
            ...p,
            headerTime,
            startTime: editPeriodStart.trim(),
            endTime: editPeriodEnd.trim(),
            isPaused: editPeriodPaused,
            pauseReason: editPeriodPaused ? 'فترة استراحة / موقوفة مؤقتاً' : '',
            subHours: [
              { label: `الساعة الأولى (${editPeriodStart.trim()})` },
              { label: `الساعة الثانية (${editPeriodEnd.trim()})` },
            ],
          }
        : p
    );
    setEditPeriodModal(null);
    syncSettingsMutation.mutate({ periods: updated });
  };

  const handleConfirmDeletePeriod = () => {
    if (periodToDelete === null) return;
    if (periods.length <= 1) {
      showToast('يجب الإبقاء على فترة زمنية واحدة على الأقل', 'warning');
      setPeriodToDelete(null);
      return;
    }
    const updated = periods
      .filter((p) => p.periodNumber !== periodToDelete)
      .map((p, idx) => ({ ...p, periodNumber: idx + 1 }));
    setPeriodToDelete(null);
    syncSettingsMutation.mutate({ periods: updated });
  };

  const handleToggleDay = (dayKey: number) => {
    if (activeDays.includes(dayKey)) {
      if (activeDays.length <= 1) {
        showToast('يجب الإبقاء على يوم دراسي واحد على الأقل', 'warning');
        return;
      }
      syncSettingsMutation.mutate({ workingDays: activeDays.filter((d) => d !== dayKey) });
    } else {
      const ordered = [...activeDays, dayKey].sort(
        (a, b) => ALL_ACADEMIC_DAYS.indexOf(a as 6 | 0 | 1 | 2 | 3 | 4) - ALL_ACADEMIC_DAYS.indexOf(b as 6 | 0 | 1 | 2 | 3 | 4)
      );
      syncSettingsMutation.mutate({ workingDays: ordered });
    }
  };

  return (
    <div className="space-y-5 pb-24">
      <PageHeader
        title="بناء وإدارة الجدول الأسبوعي"
        subtitle="اختر المرحلة والشعبة، أضف الفترات والأيام بحرية، وانقر على أي خانة لإدراج محاضرة دون تعارض"
        action={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {activeTimetable && (
              <Badge tone={activeTimetable.status === 'PUBLISHED' ? 'emerald' : 'amber'}>
                {getTimetableStatusLabelAr(activeTimetable.status)}
              </Badge>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => router.push('/coordinator/timetable/generate')}
              className="flex-1 sm:flex-none"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>التوليد الآلي</span>
            </Button>
          </div>
        }
      />

      {/* لوحة السياق والشُعب وأدوات تخصيص الهيكل */}
      <div className="space-y-4 rounded-2xl bg-surface p-4 ring-1 ring-white/[0.06] shadow-[0_10px_32px_rgba(0,0,0,0.4)] sm:rounded-3xl sm:p-5 print:hidden">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            label="الجدول المعتمد"
            placeholder={timetablesList.length === 0 ? 'لا توجد جداول مولّدة بعد' : 'اختر الجدول...'}
            disabled={timetablesList.length === 0}
            value={selectedTimetableId}
            onChange={(e) => setSelectedTimetableOverride(e.target.value)}
            options={timetablesList.map(
              (t: { _id: string; department: string; semester: string; academicYear: string }) => ({
                value: t._id,
                label: `${t.department} — ${t.semester} (${t.academicYear})`,
              })
            )}
          />
          <Select
            label="المرحلة الدراسية"
            value={String(selectedStageNum)}
            onChange={(e) => {
              setSelectedStageNumOverride(Number(e.target.value));
              setSelectedSectionIdOverride('');
            }}
            options={[
              { value: '1', label: 'المرحلة الأولى (1)' },
              { value: '2', label: 'المرحلة الثانية (2)' },
              { value: '3', label: 'المرحلة الثالثة (3)' },
              { value: '4', label: 'المرحلة الرابعة (4)' },
            ]}
          />
          <Select
            label="نوع الدراسة"
            value={selectedShift}
            onChange={(e) => {
              setSelectedShift(e.target.value as 'MORNING' | 'EVENING');
              setSelectedSectionIdOverride('');
            }}
            options={[
              { value: 'MORNING', label: 'الدراسات الصباحية' },
              { value: 'EVENING', label: 'الدراسات المسائية' },
            ]}
          />
          <div className="flex items-end gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setAddPeriodModal(true)}
            >
              <Columns className="w-4 h-4" />
              <span>إضافة فترة</span>
            </Button>
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setManageDaysModal(true)}
            >
              <Rows className="w-4 h-4" />
              <span>الأيام</span>
            </Button>
          </div>
        </div>

        {/* شريط الشُعب الكبسولي + زر إضافة شعبة */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted">
              <Layers className="w-4 h-4 text-white" />
              <span>الشُعب الدراسية:</span>
            </span>

            {stageSections.length > 0 ? (
              <div className="inline-flex flex-wrap items-center gap-1 rounded-full bg-elevated/95 p-1 ring-1 ring-white/[0.06]">
                {stageSections.map((sec: { _id: string; section?: string; name: string }) => {
                  const isActive = activeSection?._id === sec._id;
                  return (
                    <button
                      key={sec._id}
                      type="button"
                      onClick={() => setSelectedSectionIdOverride(sec._id)}
                      className={cn(
                        'relative min-h-11 cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors',
                        isActive ? 'text-white' : 'text-ink-muted hover:text-white'
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="section-capsule-indicator"
                          transition={
                            prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.CAPSULE
                          }
                          className="absolute inset-0 bg-accent rounded-full shadow-[0_4px_14px_rgba(79,70,229,0.4)]"
                        />
                      )}
                      <span className="relative z-10">{sec.section || 'الشعبة (1)'}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="text-xs text-amber-300 font-semibold">
                لا توجد شُعب مضافة لهذه المرحلة
              </span>
            )}

            <motion.button
              type="button"
              onClick={() => setAddSectionModal(true)}
              whileHover={prefersReduced ? undefined : { scale: 1.05 }}
              whileTap={prefersReduced ? undefined : { scale: 0.94 }}
              transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB}
              className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full border border-dashed border-white/20 px-3.5 text-xs font-semibold text-[#d4d4d8] transition-colors hover:border-white/50 hover:text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة شُعبة</span>
            </motion.button>
          </div>

          {activeTimetable && activeSection && periods.some((p) => !p.isPaused) && (
            <Button
              size="sm"
              onClick={() => {
                const firstActivePeriod = periods.find((p) => !p.isPaused) || periods[0];
                setAddModalState({
                  open: true,
                  dayOfWeek: activeDays[0] ?? 0,
                  period: firstActivePeriod,
                });
              }}
              className="w-full sm:w-auto"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة محاضرة للجدول</span>
            </Button>
          )}
        </div>
      </div>

      {/* الشبكة التفاعلية للشُعبة */}
      {!selectedTimetableId ? (
        <div className="bg-surface rounded-3xl ring-1 ring-white/[0.06] p-12 text-center text-sm text-ink-muted">
          لا يوجد جدول مسجل بعد. توجه إلى <strong className="text-ink">التوليد الآلي</strong> لإنشاء سجل جدول جديد للقسم.
        </div>
      ) : !activeSection ? (
        <div className="bg-surface rounded-3xl ring-1 ring-white/[0.06] p-12 text-center space-y-3">
          <p className="text-sm font-bold text-ink">
            لا توجد شُعبة مسجلة للمرحلة {selectedStageNum} ({selectedShift === 'MORNING' ? 'صباحي' : 'مسائي'})
          </p>
          <Button onClick={() => setAddSectionModal(true)}>
            <Plus className="w-4 h-4" />
            <span>إنشاء أول شُعبة لهذه المرحلة</span>
          </Button>
        </div>
      ) : ttLoading ? (
        <div className="bg-surface rounded-3xl ring-1 ring-white/[0.06] p-12 text-center text-sm text-ink-muted">
          جاري تحميل جدول الشُعبة...
        </div>
      ) : activeTimetable ? (
        <TimetableCanvas
          department={activeTimetable.department}
          branch={activeTimetable.branch}
          academicYear={activeTimetable.academicYear}
          semesterLabel={activeTimetable.semester}
          stageLabel={activeSection.name}
          sectionLabel={activeSection.section || 'الشعبة (1)'}
          shiftLabel={selectedShift === 'MORNING' ? 'الدراسة الصباحية' : 'الدراسة المسائية'}
          effectiveFrom={activeTimetable.effectiveFrom}
          activeDays={activeDays}
          periods={periods}
          slots={sectionSlots}
          allTimetableSlots={activeTimetable.slots || []}
          movingDoctorAvailability={movingDocAvailRes?.data || []}
          onMovingDoctorChange={setMovingDoctorId}
          editable
          onAddCell={(dayOfWeek, period) => setAddModalState({ open: true, dayOfWeek, period })}
          onMoveSlot={handleMoveSlot}
          onEditRoom={(slot) => {
            setEditRoomSlot(slot);
            setNextRoomId(slot.room?._id || '');
          }}
          onDeleteSlot={(slotId) => deleteSlotMutation.mutate(slotId)}
          onTogglePausePeriod={handleTogglePausePeriod}
          onEditPeriod={(p) => {
            setEditPeriodModal(p);
            setEditPeriodStart(p.startTime);
            setEditPeriodEnd(p.endTime);
            setEditPeriodPaused(Boolean(p.isPaused));
          }}
          onDeletePeriod={(num) => setPeriodToDelete(num)}
        />
      ) : null}

      {/* كبسولة التحكم العائمة السفلى (/motion-graphic-ui Focal White Orb) */}
      {activeTimetable && (
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.CAPSULE}
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-30 w-auto max-w-[calc(100vw-1rem)] -translate-x-1/2 print:hidden"
        >
          <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-3xl bg-elevated/95 p-1.5 ring-1 ring-white/[0.06] shadow-[0_18px_48px_rgba(0,0,0,0.45)] sm:rounded-full">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex h-11 min-w-0 cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-semibold text-ink-muted transition-colors hover:text-white"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">طباعة الجدول</span>
            </button>

            {activeTimetable.status === 'PUBLISHED' ? (
              <motion.button
                type="button"
                disabled={unpublishMutation.isPending}
                onClick={() => unpublishMutation.mutate()}
                whileHover={prefersReduced ? undefined : { scale: 1.04 }}
                whileTap={prefersReduced ? undefined : { scale: 0.94 }}
                transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB}
                className="flex h-11 min-w-0 cursor-pointer items-center gap-2 rounded-full bg-amber-500/20 px-4 text-xs font-bold text-amber-200 ring-1 ring-amber-400/35 transition-colors hover:bg-amber-400 hover:text-[#111113]"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap">إلغاء الاعتماد</span>
              </motion.button>
            ) : (
              <motion.button
                type="button"
                onClick={() => setPublishConfirmOpen(true)}
                whileHover={prefersReduced ? undefined : { scale: 1.04 }}
                whileTap={prefersReduced ? undefined : { scale: 0.94 }}
                transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB}
                className="flex h-11 cursor-pointer items-center gap-2 rounded-full bg-accent px-5 text-xs font-bold text-white shadow-[0_4px_18px_rgba(79,70,229,0.45)] hover:bg-accent-hover"
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap">اعتماد ونشر</span>
              </motion.button>
            )}

            <motion.button
              type="button"
              onClick={() => setDeleteTimetableConfirmOpen(true)}
              whileHover={prefersReduced ? undefined : { scale: 1.06 }}
              whileTap={prefersReduced ? undefined : { scale: 0.92 }}
              transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.ORB}
              title="حذف هذا الجدول"
              aria-label="حذف هذا الجدول"
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-rose-500/15 text-rose-300 transition-colors hover:bg-rose-500 hover:text-white"
            >
              <Trash2 className="w-4 h-4" />
            </motion.button>
          </div>
        </motion.div>
      )}

      {/* نوافذ التخصيص والإضافة والتعارضات */}
      <AddSlotModal
        isOpen={addModalState.open}
        onClose={() => setAddModalState((prev) => ({ ...prev, open: false }))}
        dayOfWeek={addModalState.dayOfWeek}
        period={addModalState.period}
        targetStage={activeSection}
        allActiveDays={activeDays}
        periods={periods}
        courses={coursesRes?.data || []}
        doctors={doctorsRes?.data || []}
        rooms={roomsRes?.data || []}
        isSubmitting={addSlotMutation.isPending}
        onSubmit={(payload) => addSlotMutation.mutate(payload)}
      />

      <Modal
        isOpen={addSectionModal}
        onClose={() => setAddSectionModal(false)}
        title={`إضافة شُعبة للمرحلة ${selectedStageNum}`}
        maxWidthClass="max-w-sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newSectionName.trim()) return;
            addSectionMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="اسم / رمز الشُعبة"
            placeholder="مثال: الشعبة (2) أو B"
            value={newSectionName}
            onChange={(e) => setNewSectionName(e.target.value)}
            required
          />
          <Input
            label="عدد طلبة الشعبة"
            type="number"
            min={1}
            value={newSectionCount}
            onChange={(e) => setNewSectionCount(e.target.value)}
            required
          />
          <div className="flex flex-col-reverse gap-2.5 pt-2 xs:flex-row xs:justify-end">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setAddSectionModal(false)}
              className="w-full xs:w-auto"
            >
              إلغاء
            </Button>
            <Button type="submit" isLoading={addSectionMutation.isPending} className="w-full xs:w-auto">
              حفظ الشُعبة
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={addPeriodModal}
        onClose={() => setAddPeriodModal(false)}
        title="إضافة فترة زمنية (عامود جديد)"
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleAddPeriodSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="من الساعة"
              dir="ltr"
              value={newPeriodStart}
              onChange={(e) => setNewPeriodStart(e.target.value)}
              placeholder="14:00"
              required
            />
            <Input
              label="إلى الساعة"
              dir="ltr"
              value={newPeriodEnd}
              onChange={(e) => setNewPeriodEnd(e.target.value)}
              placeholder="15:40"
              required
            />
          </div>
          <div className="flex flex-col-reverse gap-2.5 pt-2 xs:flex-row xs:justify-end">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setAddPeriodModal(false)}
              className="w-full xs:w-auto"
            >
              إلغاء
            </Button>
            <Button type="submit" isLoading={syncSettingsMutation.isPending} className="w-full xs:w-auto">
              إدراج الفترة
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(editPeriodModal)}
        onClose={() => setEditPeriodModal(null)}
        title={`تعديل الفترة ${editPeriodModal?.periodNumber || ''}`}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveEditPeriod} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="وقت البدء"
              dir="ltr"
              value={editPeriodStart}
              onChange={(e) => setEditPeriodStart(e.target.value)}
              required
            />
            <Input
              label="وقت الانتهاء"
              dir="ltr"
              value={editPeriodEnd}
              onChange={(e) => setEditPeriodEnd(e.target.value)}
              required
            />
          </div>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-2xl bg-amber-500/10 p-3.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-400/25">
            <input
              type="checkbox"
              checked={editPeriodPaused}
              onChange={(e) => setEditPeriodPaused(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-amber-400"
            />
            <span className="break-anywhere">تحويل إلى فترة استراحة / موقوفة مؤقتاً</span>
          </label>
          <div className="flex flex-col-reverse gap-2.5 pt-2 xs:flex-row xs:justify-end">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setEditPeriodModal(null)}
              className="w-full xs:w-auto"
            >
              إلغاء
            </Button>
            <Button type="submit" isLoading={syncSettingsMutation.isPending} className="w-full xs:w-auto">
              حفظ التعديل
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={manageDaysModal}
        onClose={() => setManageDaysModal(false)}
        title="تخصيص أيام الجدول الأسبوعي"
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-2.5">
          {ALL_ACADEMIC_DAYS.map((day) => {
            const active = activeDays.includes(day);
            return (
              <label
                key={day}
                className={cn(
                  'flex items-center justify-between px-4 py-3 rounded-2xl cursor-pointer text-sm font-bold transition-colors',
                  active
                    ? 'bg-accent text-white shadow-[0_2px_12px_rgba(79,70,229,0.38)]'
                    : 'bg-input ring-1 ring-white/[0.06] text-ink-muted hover:text-ink'
                )}
              >
                <span>{DAYS_AR[day]}</span>
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => handleToggleDay(day)}
                  className={cn('w-4 h-4', active ? 'accent-[#111113]' : 'accent-accent-hover')}
                />
              </label>
            );
          })}
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(editRoomSlot)}
        onClose={() => setEditRoomSlot(null)}
        title="تبديل القاعة / المختبر للمحاضرة"
        subtitle={editRoomSlot?.course?.name}
        maxWidthClass="max-w-sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!editRoomSlot || !nextRoomId) return;
            updateSlotMutation.mutate({
              slotId: editRoomSlot._id,
              dayOfWeek: editRoomSlot.dayOfWeek,
              timeSlot: editRoomSlot.timeSlot,
              roomId: nextRoomId,
            });
          }}
          className="space-y-4"
        >
          <Select
            label="القاعة الجديدة"
            value={nextRoomId}
            onChange={(e) => setNextRoomId(e.target.value)}
            options={(roomsRes?.data || [])
              .filter((r: { isAvailable: boolean }) => r.isAvailable)
              .map((r: { _id: string; roomNumber: string; roomType: string; capacity: number }) => ({
                value: r._id,
                label: `${r.roomNumber} (${r.roomType === 'LAB' ? 'مختبر' : 'نظري'} • ${r.capacity} مقعد)`,
              }))}
          />
          <div className="flex flex-col-reverse gap-2.5 pt-2 xs:flex-row xs:justify-end">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setEditRoomSlot(null)}
              className="w-full xs:w-auto"
            >
              إلغاء
            </Button>
            <Button type="submit" isLoading={updateSlotMutation.isPending} className="w-full xs:w-auto">
              تأكيد وفحص التضارب
            </Button>
          </div>
        </form>
      </Modal>

      <ConflictAlertModal
        isOpen={conflictModal.open}
        onClose={() => setConflictModal((p) => ({ ...p, open: false }))}
        conflicts={conflictModal.conflicts}
        hasAlternatives={Boolean(conflictModal.pendingMoveSlotId) || conflictModal.suggestions.length > 0}
        onOpenAlternatives={() => setSuggesterOpen(true)}
      />

      <AlternativeSuggesterDrawer
        isOpen={suggesterOpen}
        onClose={() => setSuggesterOpen(false)}
        suggestions={conflictModal.suggestions}
        isApplying={updateSlotMutation.isPending}
        onApplySuggestion={(alt) => {
          if (!conflictModal.pendingMoveSlotId) {
            setSuggesterOpen(false);
            const matchedP =
              periods.find((p) => matchesPeriodSlot(alt.timeSlot, p)) || periods[0];
            setAddModalState({ open: true, dayOfWeek: alt.dayOfWeek, period: matchedP });
            return;
          }
          updateSlotMutation.mutate({
            slotId: conflictModal.pendingMoveSlotId,
            dayOfWeek: alt.dayOfWeek,
            timeSlot: alt.timeSlot,
            roomId: alt.roomId,
          });
        }}
      />

      <ConfirmDialog
        isOpen={periodToDelete !== null}
        onClose={() => setPeriodToDelete(null)}
        onConfirm={handleConfirmDeletePeriod}
        title="تأكيد حذف الفترة"
        message={`هل تريد حذف الفترة رقم ${periodToDelete} من هيكل الجدول الأسبوعي؟`}
        confirmLabel="نعم، احذف"
      />

      <ConfirmDialog
        isOpen={publishConfirmOpen}
        onClose={() => setPublishConfirmOpen(false)}
        onConfirm={() => publishMutation.mutate()}
        title="اعتماد ونشر الجدول النهائي"
        message="سيتم اعتماد الجدول كنسخة رسمية وإشعار كافة أساتذة القسم فورياً. هل تريد المتابعة؟"
        confirmLabel="نعم، اعتمد وانشر"
        variant="primary"
        isLoading={publishMutation.isPending}
      />

      <ConfirmDialog
        isOpen={deleteTimetableConfirmOpen}
        onClose={() => setDeleteTimetableConfirmOpen(false)}
        onConfirm={() => {
          if (!selectedTimetableId) {
            setDeleteTimetableConfirmOpen(false);
            return;
          }
          deleteTimetableMutation.mutate(selectedTimetableId);
        }}
        title="تأكيد حذف الجدول"
        message={`هل أنت متأكد من حذف جدول "${activeTimetable?.department}" نهائياً؟`}
        confirmLabel="نعم، احذف الجدول"
        isLoading={deleteTimetableMutation.isPending}
      />
    </div>
  );
}

export default function CoordinatorTimetableEditorPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-ink-muted">جاري تجهيز محرر الجدول...</div>
      }
    >
      <TimetableEditorContent />
    </Suspense>
  );
}
