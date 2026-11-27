import { z } from 'zod';
import DOMPurify from 'dompurify';

/**
 * دالة مساعدة لتعقيم المدخلات النصية ومكافحة ثغرات XSS
 */
export const sanitizeInput = (input: string): string => {
  if (typeof window === 'undefined') {
    // على السيرفر، تنظيف أساسي
    return input.replace(/[<>]/g, '').trim();
  }
  return DOMPurify.sanitize(input.trim());
};

/**
 * مخطط التحقق الصارم لبيانات تسجيل الدخول
 */
export const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'يرجى إدخال البريد الإلكتروني')
    .max(100, 'البريد الإلكتروني طويل جداً')
    .email('صيغة البريد الإلكتروني غير صالحة')
    .transform((val) => val.trim().toLowerCase()),
  password: z
    .string()
    .min(1, 'يرجى إدخال كلمة المرور')
    .min(6, 'كلمة المرور يجب أن لا تقل عن 6 أحرف')
    .max(128, 'كلمة المرور تجاوزت الحد الأقصى المسموح'),
});

export type LoginFormData = z.infer<typeof loginSchema>;

/**
 * فحص الأدوار المسموح بها أكاديمياً (دكتور وما فوق)
 */
export const ALLOWED_ROLES = ['SUPER_ADMIN', 'ADMIN', 'COORDINATOR', 'DOCTOR'] as const;
export type AcademicRole = typeof ALLOWED_ROLES[number];

export const isValidRole = (role: string): role is AcademicRole => {
  return ALLOWED_ROLES.includes(role as AcademicRole);
};
