import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { AcademicRole } from './validations/auth';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface PeriodConfig {
  periodNumber: number;
  headerTime: string;
  startTime: string;
  endTime: string;
  isPaused?: boolean;
  pauseReason?: string;
  subHours: { label: string }[];
}

export const DAYS_AR: Record<number, string> = {
  0: 'الأحد',
  1: 'الإثنين',
  2: 'الثلاثاء',
  3: 'الأربعاء',
  4: 'الخميس',
  5: 'الجمعة',
  6: 'السبت',
};

export const WORK_DAYS = [0, 1, 2, 3, 4] as const;

export const ALL_ACADEMIC_DAYS = [6, 0, 1, 2, 3, 4] as const; // السبت إلى الخميس

export const DEFAULT_PERIODS: PeriodConfig[] = [
  {
    periodNumber: 1,
    headerTime: '08:30 - 10:10',
    startTime: '08:30',
    endTime: '10:10',
    isPaused: false,
    pauseReason: '',
    subHours: [
      { label: 'الساعة الأولى (8:30 - 9:20)' },
      { label: 'الساعة الثانية (9:20 - 10:10)' },
    ],
  },
  {
    periodNumber: 2,
    headerTime: '10:20 - 12:00',
    startTime: '10:20',
    endTime: '12:00',
    isPaused: false,
    pauseReason: '',
    subHours: [
      { label: 'الساعة الأولى (10:20 - 11:10)' },
      { label: 'الساعة الثانية (11:10 - 12:00)' },
    ],
  },
  {
    periodNumber: 3,
    headerTime: '12:10 - 13:50',
    startTime: '12:10',
    endTime: '13:50',
    isPaused: false,
    pauseReason: '',
    subHours: [
      { label: 'الساعة الأولى (12:10 - 1:00)' },
      { label: 'الساعة الثانية (1:00 - 1:50)' },
    ],
  },
];

export const DEFAULT_MTU_TIME_SLOTS = DEFAULT_PERIODS.map(
  (p) => `${p.startTime}-${p.endTime}`
);

/**
 * تحويل التوقيت بصيغة 24 ساعة إلى صيغة العرض الأكاديمية الواضحة
 */
export function formatTimeRangeAr(slot: string): string {
  const parts = slot.split('-');
  if (parts.length !== 2) return slot;
  const formatPart = (t: string) => {
    const [hStr, mStr] = t.trim().split(':');
    const h = parseInt(hStr, 10);
    if (Number.isNaN(h)) return t;
    const h12 = h > 12 ? h - 12 : h;
    return `${h12}:${mStr}`;
  };
  return `${formatPart(parts[0])} - ${formatPart(parts[1])}`;
}

export function matchesPeriodSlot(slotTimeWindow: string, period: PeriodConfig): boolean {
  const clean = (slotTimeWindow || '').replace(/\s+/g, '');
  const exact = `${period.startTime}-${period.endTime}`;
  if (clean === exact) return true;
  const startOnly = clean.split('-')[0];
  if (startOnly === period.startTime) return true;

  const [sh, sm] = (startOnly || '').split(':').map(Number);
  const [ph, pm] = (period.startTime || '').split(':').map(Number);
  if (Number.isNaN(sh) || Number.isNaN(ph)) return false;
  return Math.abs(sh * 60 + (sm || 0) - (ph * 60 + (pm || 0))) < 40;
}

export function getRoleLabelAr(role?: string | AcademicRole): string {
  switch (role) {
    case 'SUPER_ADMIN':
      return 'مدير المنصة';
    case 'ADMIN':
      return 'مدير المؤسسة';
    case 'COORDINATOR':
      return 'مقرّر القسم';
    case 'DOCTOR':
      return 'أستاذ';
    default:
      return 'كادر أكاديمي';
  }
}

export function getCourseTypeShortAr(type?: string): string {
  switch (type) {
    case 'PRACTICAL':
      return 'ع';
    case 'ACTIVITY':
      return '-';
    case 'THEORY':
    default:
      return 'ن';
  }
}

export function getCourseTypeLabelAr(type?: string): string {
  switch (type) {
    case 'PRACTICAL':
      return 'عملي';
    case 'ACTIVITY':
      return 'نشاط / إرشاد';
    case 'THEORY':
    default:
      return 'نظري';
  }
}

export function getTimetableStatusLabelAr(status?: string): string {
  switch (status) {
    case 'PUBLISHED':
      return 'معتمد ومنشور';
    case 'ARCHIVED':
      return 'مؤرشف';
    case 'DRAFT':
    default:
      return 'مسودة قيد المراجعة';
  }
}
