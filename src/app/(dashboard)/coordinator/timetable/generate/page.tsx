'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Sparkles, CheckCircle2, AlertTriangle, AlertCircle, ArrowLeft, ArrowUpLeft } from 'lucide-react';
import { api, ApiErrorResponse } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { PageHeader } from '@/components/shared/PageHeader';
import { ReadinessAlertsList, TimetableReadinessData } from '@/components/shared/ReadinessPanel';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';
import { useToastStore } from '@/store/useToastStore';
import { useAuthStore } from '@/store/useAuthStore';
import { io } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

export default function CoordinatorGenerateTimetablePage() {
  const router = useRouter();
  const { showToast } = useToastStore();
  const { user } = useAuthStore();

  const [departmentOverride, setDepartmentOverride] = useState<string | null>(null);
  const [branch, setBranch] = useState('');
  const [semesterOverride, setSemesterOverride] = useState<string | null>(null);
  const [academicYearOverride, setAcademicYearOverride] = useState<string | null>(null);
  const [effectiveFrom, setEffectiveFrom] = useState('15-11-2026');

  const [jobState, setJobState] = useState<'IDLE' | 'PROCESSING' | 'SUCCESS' | 'FAILED'>('IDLE');
  const [statusMessage, setStatusMessage] = useState('');
  const [generatedTimetableId, setGeneratedTimetableId] = useState<string | null>(null);

  const { data: settingsRes } = useQuery({
    queryKey: queryKeys.settings,
    queryFn: async () => (await api.get('/settings')).data,
  });

  const { data: stagesRes } = useQuery({
    queryKey: queryKeys.stages,
    queryFn: async () => (await api.get('/stages')).data,
  });

  const { data: coursesRes } = useQuery({
    queryKey: queryKeys.courses,
    queryFn: async () => (await api.get('/courses')).data,
  });

  const { data: roomsRes } = useQuery({
    queryKey: queryKeys.rooms,
    queryFn: async () => (await api.get('/rooms')).data,
  });

  const availableDepartments: string[] = useMemo(() => {
    const depts = (stagesRes?.data || [])
      .map((s: { department?: string }) => s.department)
      .filter((d: unknown): d is string => typeof d === 'string' && d.trim().length > 0);
    return Array.from(new Set(depts));
  }, [stagesRes]);

  const isCoordinator = user?.role === 'COORDINATOR' && Boolean(user?.department);
  const department = isCoordinator
    ? (user?.department as string)
    : departmentOverride ?? availableDepartments[0] ?? 'قسم تقنيات أنظمة الحاسوب';
  const academicYear = academicYearOverride ?? settingsRes?.data?.academicYear ?? '2026-2027';
  const semester = semesterOverride ?? settingsRes?.data?.defaultSemester ?? 'Fall-2026';

  const deptStagesCount = (stagesRes?.data || []).filter(
    (s: { department?: string }) => s.department === department
  ).length;
  const deptCourses = (coursesRes?.data || []).filter(
    (c: { department?: string }) => c.department === department
  );
  const assignedCoursesCount = deptCourses.filter(
    (c: { assignedDoctor?: unknown }) => Boolean(c.assignedDoctor)
  ).length;
  const availableRoomsCount = (roomsRes?.data || []).filter(
    (r: { isAvailable?: boolean }) => r.isAvailable
  ).length;

  const { data: readinessRes, isLoading: readinessLoading } = useQuery({
    queryKey: queryKeys.readiness(department, semester, academicYear),
    enabled: Boolean(department),
    queryFn: async () =>
      (
        await api.get(
          `/timetables/readiness?department=${encodeURIComponent(department)}&semester=${encodeURIComponent(semester)}&academicYear=${encodeURIComponent(academicYear)}`
        )
      ).data,
  });

  const readiness: TimetableReadinessData | undefined = readinessRes?.data;
  const isBlockedByReadiness = Boolean(readiness && !readiness.canGenerate);

  useEffect(() => {
    if (jobState !== 'PROCESSING' || !generatedTimetableId) return;

    const socket = io(SOCKET_URL, { withCredentials: true });
    socket.on(
      'timetable_generation_completed',
      (data: { timetableId?: string; status?: string; message?: string; slotsCount?: number }) => {
        if (data?.timetableId === generatedTimetableId) {
          if (data.status === 'SUCCESS') {
            setJobState('SUCCESS');
            setStatusMessage(`تم توزيع ${data.slotsCount || 0} محاضرة أسبوعياً بنسبة تعارض 0%.`);
          } else {
            setJobState('FAILED');
            setStatusMessage(data.message || 'تعذر إيجاد توزيع يلبي جميع القيود الحالية.');
          }
        }
      }
    );

    return () => {
      socket.disconnect();
    };
  }, [jobState, generatedTimetableId]);

  const generateMutation = useMutation({
    mutationFn: async () =>
      (
        await api.post('/timetables', {
          department: department.trim(),
          branch: branch.trim(),
          effectiveFrom: effectiveFrom.trim(),
          semester: semester.trim(),
          academicYear: academicYear.trim(),
        })
      ).data,
    onSuccess: (res) => {
      const tid = res?.data?.timetableId;
      setGeneratedTimetableId(tid);
      setJobState('PROCESSING');
      setStatusMessage('جاري توزيع المواد على القاعات والمختبرات والأساتذة ومنع أي تضارب...');
    },
    onError: (err: ApiErrorResponse) => {
      setJobState('FAILED');
      setStatusMessage(err.message || 'تعذر إرسال طلب التوليد');
      showToast(err.message || 'حدث خطأ أثناء التوليد', 'error');
    },
  });

  return (
    <div>
      <PageHeader
        title="توليد الجدول الأسبوعي آلياً"
        subtitle="إعداد الجداول لجميع المراحل والشُعب تلقائياً مع ضمان عدم تداخل الأساتذة والقاعات والطلبة"
      />

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="معطيات التوليد الآلي" subtitle="اختر القسم المسجل في المراحل والشُعب لبدء الجدولة" />
          <CardBody>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                generateMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {isCoordinator ? (
                  <Input
                    label="القسم العلمي"
                    value={department}
                    disabled
                    readOnly
                  />
                ) : availableDepartments.length > 0 ? (
                  <Select
                    label="القسم العلمي"
                    value={department}
                    onChange={(e) => setDepartmentOverride(e.target.value)}
                    options={availableDepartments.map((d) => ({ value: d, label: d }))}
                  />
                ) : (
                  <Input
                    label="القسم العلمي"
                    value={department}
                    onChange={(e) => setDepartmentOverride(e.target.value)}
                    required
                  />
                )}
                <Input
                  label="الفرع الدراسي (اختياري)"
                  placeholder="مثال: فرع أنظمة الحاسوب"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="العام الدراسي"
                  dir="ltr"
                  value={academicYear}
                  onChange={(e) => setAcademicYearOverride(e.target.value)}
                  required
                />
                <Input
                  label="الفصل الدراسي"
                  dir="ltr"
                  value={semester}
                  onChange={(e) => setSemesterOverride(e.target.value)}
                  required
                />
                <Input
                  label="اعتباراً من تاريخ"
                  dir="ltr"
                  placeholder="15-11-2026"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-3 pt-2 xs:flex-row xs:flex-wrap xs:items-center">
                <Button
                  type="submit"
                  size="lg"
                  disabled={isBlockedByReadiness || readinessLoading}
                  isLoading={generateMutation.isPending || jobState === 'PROCESSING'}
                  loadingText="جاري بناء الجدول الآلي..."
                  className="w-full xs:w-auto"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>توليد الجدول الآن</span>
                </Button>

                {generatedTimetableId && (
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={() => router.push(`/coordinator/timetable/editor?id=${generatedTimetableId}`)}
                    className="w-full xs:w-auto"
                  >
                    <span>فتح الجدول في المحرر</span>
                    <ArrowLeft className="w-4 h-4" />
                  </Button>
                )}
              </div>

              {isBlockedByReadiness && (
                <p className="text-xs font-semibold text-rose-300 leading-relaxed">
                  يُرجى إكمال النقاط الموضّحة في لوحة الفحص أدناه لتفعيل زر توليد الجدول.
                </p>
              )}
            </form>

            {readiness && (readiness.blockers.length > 0 || readiness.warnings.length > 0) && (
              <div className="mt-6 border-t border-white/[0.06] pt-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-ink">فحص جاهزية القسم قبل التوليد</p>
                  <Badge tone={readiness.canGenerate ? 'amber' : 'red'}>
                    {readiness.canGenerate
                      ? 'جاهز مع تنبيهات'
                      : `${readiness.blockers.length} متطلب ناقص`}
                  </Badge>
                </div>
                <ReadinessAlertsList blockers={readiness.blockers} warnings={readiness.warnings} />
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="حالة عملية التوليد"
            action={
              readiness && (
                <Badge tone={readiness.canGenerate ? 'emerald' : 'amber'}>
                  {readiness.completedStepsCount} / {readiness.totalStepsCount} جاهز
                </Badge>
              )
            }
          />
          <CardBody className="space-y-4">
            <div className="rounded-2xl bg-input ring-1 ring-white/[0.06] p-3.5 space-y-2.5 text-xs">
              <p className="font-bold text-ink">مسار اكتمال بيانات القسم</p>
              {(readiness?.steps || []).map((step) => {
                const isDone = step.status === 'completed';
                const isWarn = step.status === 'warning';
                return (
                  <div
                    key={step.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-surface/60 px-2.5 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : isWarn ? (
                        <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                      )}
                      <span className={cn('truncate font-semibold', isDone ? 'text-ink' : 'text-ink-muted')}>
                        {step.title}
                      </span>
                    </div>
                    {step.href && step.status === 'blocked' ? (
                      <Link
                        href={step.href}
                        className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-rose-300 hover:text-white"
                      >
                        <span>إصلاح</span>
                        <ArrowUpLeft className="h-3 w-3" />
                      </Link>
                    ) : (
                      <span
                        className={cn(
                          'shrink-0 text-[11px] font-bold',
                          isDone ? 'text-emerald-300' : isWarn ? 'text-amber-300' : 'text-rose-300'
                        )}
                      >
                        {isDone ? 'مكتمل' : isWarn ? 'تنبيه' : 'ناقص'}
                      </span>
                    )}
                  </div>
                );
              })}
              <div className="border-t border-white/[0.06] pt-2 space-y-1.5">
                <div className="flex items-center justify-between text-ink-muted">
                  <span>الشُعب المسجلة</span>
                  <span className="font-bold text-ink tabular-nums">{deptStagesCount}</span>
                </div>
                <div className="flex items-center justify-between text-ink-muted">
                  <span>المواد المسندة لأساتذة</span>
                  <span className="font-bold text-ink tabular-nums">
                    {assignedCoursesCount} / {deptCourses.length}
                  </span>
                </div>
                <div className="flex items-center justify-between text-ink-muted">
                  <span>القاعات والمختبرات المتاحة</span>
                  <span className="font-bold text-ink tabular-nums">{availableRoomsCount}</span>
                </div>
              </div>
            </div>
            {jobState === 'IDLE' && (
              <p className="text-sm text-ink-muted leading-relaxed">
                عند الضغط على <strong className="text-ink">&ldquo;توليد الجدول الآن&rdquo;</strong>، سيقوم النظام بفحص كافة المراحل والشُعب والمواد وتفرغ الأساتذة وسعات القاعات لبناء جدول متكامل.
              </p>
            )}

            {jobState === 'PROCESSING' && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                  <span className="text-sm font-bold text-ink">قيد المعالجة والجدولة...</span>
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">{statusMessage}</p>
                <div className="h-2 w-full rounded-full bg-elevated overflow-hidden">
                  <div className="h-full w-2/3 bg-accent-hover animate-pulse rounded-full" />
                </div>
              </div>
            )}

            {jobState === 'SUCCESS' && (
              <div className="rounded-2xl bg-emerald-500/15 ring-1 ring-emerald-400/25 p-4 space-y-3">
                <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>اكتمل التوليد بنجاح</span>
                </div>
                <p className="text-xs text-emerald-200 leading-relaxed">{statusMessage}</p>
                {generatedTimetableId && (
                  <Button
                    className="w-full"
                    size="sm"
                    onClick={() => router.push(`/coordinator/timetable/editor?id=${generatedTimetableId}`)}
                  >
                    استعراض وتعديل الجدول المولد
                  </Button>
                )}
              </div>
            )}

            {jobState === 'FAILED' && (
              <div className="rounded-2xl bg-rose-500/15 ring-1 ring-rose-400/25 p-4 space-y-2">
                <div className="flex items-center gap-2 text-rose-300 font-bold text-sm">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <span>تعذر إكمال التوليد</span>
                </div>
                <p className="text-xs text-rose-200 leading-relaxed">{statusMessage}</p>
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
