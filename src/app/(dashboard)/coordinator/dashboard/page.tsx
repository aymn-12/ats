'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Layers,
  BookOpen,
  UserCheck,
  CalendarRange,
  Sparkles,
  ArrowUpLeft,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatsCard } from '@/components/shared/StatsCard';
import { ReadinessAlertsList, TimetableReadinessData } from '@/components/shared/ReadinessPanel';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { getTimetableStatusLabelAr, cn } from '@/lib/utils';
import { useAuthStore } from '@/store/useAuthStore';

export default function CoordinatorDashboardPage() {
  const { user } = useAuthStore();
  const department = user?.department || '';

  const { data: settingsRes } = useQuery({
    queryKey: queryKeys.settings,
    queryFn: async () => (await api.get('/settings')).data,
  });
  const semester = settingsRes?.data?.defaultSemester || 'Fall-2026';
  const academicYear = settingsRes?.data?.academicYear || '2026-2027';

  const { data: readinessRes } = useQuery({
    queryKey: queryKeys.readiness(department, semester, academicYear),
    queryFn: async () =>
      (
        await api.get(
          `/timetables/readiness?semester=${encodeURIComponent(semester)}&academicYear=${encodeURIComponent(academicYear)}${
            department ? `&department=${encodeURIComponent(department)}` : ''
          }`
        )
      ).data,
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
  const { data: timetablesRes } = useQuery({
    queryKey: queryKeys.timetables,
    queryFn: async () => (await api.get('/timetables')).data,
  });

  const stages: Array<{ _id: string; name: string; section?: string; studentCount: number; shift: string }> =
    stagesRes?.data || [];
  const stagesCount = stagesRes?.count ?? stages.length ?? 0;
  const coursesCount = coursesRes?.count ?? coursesRes?.data?.length ?? 0;
  const unassignedCount = (coursesRes?.data || []).filter(
    (c: { assignedDoctor?: unknown }) => !c.assignedDoctor
  ).length;
  const doctorsCount = doctorsRes?.count ?? doctorsRes?.data?.length ?? 0;
  const timetables = timetablesRes?.data || [];
  const readiness: TimetableReadinessData | undefined = readinessRes?.data;

  const guidedSteps = readiness?.steps || [
    {
      id: 'infrastructure' as const,
      stepNumber: 1,
      title: 'تهيئة القاعات والدوام',
      subtitle: 'التأكد من جاهزية القاعات وأوقات الدوام في المؤسسة',
      status: 'blocked' as const,
      href: null,
    },
    {
      id: 'stages' as const,
      stepNumber: 2,
      title: 'المراحل والشُعب الدراسية',
      subtitle: 'تثبيت الشُعب الدراسية وأعداد الطلبة',
      status: 'blocked' as const,
      href: '/coordinator/stages',
    },
    {
      id: 'doctors' as const,
      stepNumber: 3,
      title: 'الأساتذة وأوقات التفرغ',
      subtitle: 'تهيئة كادر القسم ومراجعة أوقات الاعتذار',
      status: 'blocked' as const,
      href: '/coordinator/doctors',
    },
    {
      id: 'courses' as const,
      stepNumber: 4,
      title: 'المواد وتوزيع الأساتذة',
      subtitle: 'إدخال المواد وساعاتها وتعيين أستاذ كل مادة',
      status: 'blocked' as const,
      href: '/coordinator/courses',
    },
  ];

  return (
    <div>
      <PageHeader
        title="لوحة متابعة مقرّر القسم"
        subtitle="إدارة المراحل والشُعب، توزيع المواد، وتوليد ومراجعة الجداول الأسبوعية"
        action={
          <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
            <Link href="/coordinator/timetable/generate" className="flex-1 sm:flex-none">
              <Button variant="primary" className="w-full">
                <Sparkles className="w-4 h-4" />
                <span>توليد جدول آلياً</span>
              </Button>
            </Link>
            <Link href="/coordinator/timetable/editor" className="flex-1 sm:flex-none">
              <Button variant="secondary" className="w-full">
                <CalendarRange className="w-4 h-4" />
                <span>فتح محرر الجدول</span>
              </Button>
            </Link>
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-3 xs:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <StatsCard
          index={0}
          label="المراحل والشُعب الدراسية"
          value={stagesCount}
          hint="الصباحية والمسائية"
          icon={<Layers className="w-5 h-5" />}
          tone="focal"
        />
        <StatsCard
          index={1}
          label="المواد الدراسية"
          value={coursesCount}
          hint={unassignedCount > 0 ? `${unassignedCount} مادة بانتظار تعيين أستاذ` : 'جميع المواد مسندة'}
          icon={<BookOpen className="w-5 h-5" />}
          tone={unassignedCount > 0 ? 'amber' : 'emerald'}
        />
        <StatsCard
          index={2}
          label="الأساتذة المتاحون"
          value={doctorsCount}
          hint="كادر التدريس النشط"
          icon={<UserCheck className="w-5 h-5" />}
          tone="blue"
        />
        <StatsCard
          index={3}
          label="الجداول المسجلة"
          value={timetables.length}
          hint="مسودات وجداول معتمدة"
          icon={<CalendarRange className="w-5 h-5" />}
          tone="emerald"
        />
      </div>

      <ReadinessAlertsList
        blockers={readiness?.blockers}
        warnings={readiness?.warnings}
        className="mb-6"
      />

      <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader
            title="مسار تجهيز الجدول"
            subtitle="أكمل الخطوات بالترتيب لتفعيل التوليد الآلي بسلاسة"
            action={
              readiness && (
                <Badge tone={readiness.canGenerate ? 'emerald' : 'amber'}>
                  {readiness.canGenerate
                    ? 'جاهز للتوليد'
                    : `${readiness.completedStepsCount} / ${readiness.totalStepsCount} مكتمل`}
                </Badge>
              )
            }
          />
          <CardBody className="space-y-2.5">
            {guidedSteps.map((step) => {
              const isDone = step.status === 'completed';
              const isWarn = step.status === 'warning';
              const isBlocked = step.status === 'blocked';
              const cardContent = (
                <>
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold',
                        isDone
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : isWarn
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-elevated-hover text-ink'
                      )}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : isWarn ? (
                        <AlertCircle className="h-4 w-4" />
                      ) : (
                        step.stepNumber
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-anywhere text-sm font-bold text-ink">{step.title}</p>
                        <Badge tone={isDone ? 'emerald' : isWarn ? 'amber' : 'red'}>
                          {isDone ? 'مكتمل' : isWarn ? 'للمراجعة' : 'مطلوب'}
                        </Badge>
                      </div>
                      <p className="mt-0.5 break-anywhere text-xs leading-relaxed text-ink-muted">
                        {step.subtitle}
                      </p>
                    </div>
                  </div>
                  {step.href && (
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-elevated-hover text-ink-muted transition-colors group-hover:bg-accent group-hover:text-white">
                      <ArrowUpLeft className="w-4 h-4" />
                    </span>
                  )}
                </>
              );

              const containerClasses = cn(
                'group flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-input p-3.5 ring-1 transition-all',
                isBlocked ? 'ring-rose-400/25' : isWarn ? 'ring-amber-400/20' : 'ring-white/[0.06]',
                step.href ? 'hover:bg-[#242429] hover:ring-white/20' : 'opacity-90'
              );

              return step.href ? (
                <Link key={step.id} href={step.href} className={containerClasses}>
                  {cardContent}
                </Link>
              ) : (
                <div key={step.id} className={containerClasses}>
                  {cardContent}
                </div>
              );
            })}
          </CardBody>
        </Card>

        <div className="flex flex-col gap-4 sm:gap-6 lg:col-span-7">
          <Card>
            <CardHeader
              title="الجداول الدراسية الحالية"
              subtitle="اضغط على أي جدول لفتحه في المحرر أو استعراضه"
              action={
                <Link
                  href="/coordinator/timetable/archive"
                  className="text-xs font-bold text-ink bg-elevated ring-1 ring-white/[0.08] hover:bg-accent hover:text-white px-3.5 py-1.5 rounded-full transition-colors"
                >
                  عرض الكل
                </Link>
              }
            />
            <CardBody className="p-0">
              {timetables.length === 0 ? (
                <div className="py-10 px-5 text-center text-sm text-ink-muted">
                  لم يتم إنشاء أي جدول بعد. ابدأ من غرفة التوليد الآلي أو المحرر.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.05]">
                  {timetables.slice(0, 5).map((tt: { _id: string; department: string; branch?: string; semester: string; academicYear: string; status: string; slots?: unknown[] }) => (
                    <Link
                      key={tt._id}
                      href={`/coordinator/timetable/editor?id=${tt._id}`}
                      className="group flex items-start justify-between gap-3 px-4 py-4 transition-colors hover:bg-row-hover sm:items-center sm:gap-4 sm:px-5"
                    >
                      <div className="min-w-0">
                        <p className="break-anywhere text-sm font-bold text-ink group-hover:text-white">
                          {tt.department} {tt.branch ? `— ${tt.branch}` : ''}
                        </p>
                        <p className="mt-0.5 break-anywhere text-xs leading-relaxed text-ink-muted">
                          الفصل: {tt.semester} • العام الدراسي: {tt.academicYear}
                          {Array.isArray(tt.slots) ? ` • ${tt.slots.length} محاضرة موزعة` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <Badge tone={tt.status === 'PUBLISHED' ? 'emerald' : 'amber'}>
                          {getTimetableStatusLabelAr(tt.status)}
                        </Badge>
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-elevated text-ink-muted transition-colors group-hover:bg-accent group-hover:text-white">
                          <ArrowUpLeft className="w-4 h-4" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="ملخص الشُعب الدراسية المسجلة"
              subtitle="توزيع الشُعب الجاهزة للجدولة في القسم"
              action={
                <Link
                  href="/coordinator/stages"
                  className="text-xs font-bold text-ink bg-elevated ring-1 ring-white/[0.08] hover:bg-accent hover:text-white px-3.5 py-1.5 rounded-full transition-colors"
                >
                  إدارة الشُعب
                </Link>
              }
            />
            <CardBody>
              {stages.length === 0 ? (
                <p className="text-sm text-ink-muted">لا توجد شُعب مسجلة حالياً.</p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 xs:grid-cols-2">
                  {stages.slice(0, 6).map((st) => (
                    <div
                      key={st._id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-input px-4 py-3 ring-1 ring-white/[0.06]"
                    >
                      <div className="min-w-0">
                        <p className="break-anywhere text-xs font-bold text-ink">
                          {st.name} • {st.section || 'الشعبة (1)'}
                        </p>
                        <p className="mt-0.5 text-[11px] tabular-nums text-ink-muted">
                          {st.studentCount} طالب
                        </p>
                      </div>
                      <Badge tone={st.shift === 'MORNING' ? 'blue' : 'slate'} className="shrink-0">
                        {st.shift === 'MORNING' ? 'صباحي' : 'مسائي'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
