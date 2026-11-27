'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'motion/react';
import { Mail, Lock, Eye, EyeOff, AlertCircle, CalendarCheck2, ShieldCheck, Bell } from 'lucide-react';
import { api, ApiResponse, ApiErrorResponse } from '@/lib/api';
import { useAuthStore, AuthUser } from '@/store/useAuthStore';
import { loginSchema, AcademicRole, sanitizeInput } from '@/lib/validations/auth';
import { MtuLogo } from '@/components/ui/MtuLogo';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { MOTION_GRAPHIC_SPRINGS, INSTANT_TRANSITION } from '@/lib/motion-spring';
import { cn } from '@/lib/utils';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_SEC = 30;

export default function LoginPage() {
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const { setCredentials, isAuthenticated, user, isHydrated } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<'FORGOT_PASSWORD' | 'SUPPORT' | null>(null);

  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  const getRoleHomePath = (role: AcademicRole): string | null => {
    switch (role) {
      case 'SUPER_ADMIN':
      case 'ADMIN':
        return '/admin/dashboard';
      case 'COORDINATOR':
        return '/coordinator/dashboard';
      case 'DOCTOR':
        return '/doctor/my-schedule';
      default:
        return null;
    }
  };

  const redirectToRoleDashboard = useCallback(
    (role: AcademicRole) => {
      const target = getRoleHomePath(role);
      if (target) {
        router.replace(target);
      } else {
        setGeneralError('الحساب غير مسجل ضمن الهيئة التدريسية أو الإدارية المصرح لها.');
      }
    },
    [router]
  );

  useEffect(() => {
    if (isHydrated && isAuthenticated && user) {
      const target = getRoleHomePath(user.role);
      if (target) {
        router.replace(target);
      }
    }
  }, [isHydrated, isAuthenticated, user, router]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const interval = setInterval(() => {
      setLockoutSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutSeconds]);

  const loginMutation = useMutation<
    ApiResponse<{ token: string; user: AuthUser }>,
    ApiErrorResponse,
    { email: string; password: string }
  >({
    mutationFn: async (credentials) => {
      const response = await api.post('/auth/login', credentials);
      return response.data;
    },
    onSuccess: (data) => {
      setFailedAttempts(0);
      setGeneralError(null);

      const token = data.token;
      const loggedUser = (data.user || data.data?.user) as AuthUser;

      if (!token || !loggedUser) {
        setGeneralError('استجابة غير صحيحة من خادم المصادقة الأكاديمي.');
        return;
      }

      const isSaved = setCredentials(token, loggedUser);
      if (isSaved) {
        redirectToRoleDashboard(loggedUser.role);
      } else {
        setGeneralError('فشل التحقق من صلاحيات الاعتماد الأكاديمي.');
      }
    },
    onError: (error) => {
      setPassword('');
      const nextFailCount = failedAttempts + 1;
      setFailedAttempts(nextFailCount);

      if (nextFailCount >= MAX_FAILED_ATTEMPTS) {
        setLockoutSeconds(LOCKOUT_DURATION_SEC);
        setGeneralError(
          `تم تعليق محاولات الدخول مؤقتاً لمدة ${LOCKOUT_DURATION_SEC} ثانية لحماية أمان الحساب.`
        );
      } else {
        setGeneralError(error.message || 'بيانات الدخول غير صحيحة. يرجى التحقق من البريد وكلمة المرور.');
      }
    },
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (lockoutSeconds > 0) return;

    setGeneralError(null);
    setFieldErrors({});

    const sanitizedEmail = sanitizeInput(email);
    const validation = loginSchema.safeParse({
      email: sanitizedEmail,
      password,
    });

    if (!validation.success) {
      const errors: { email?: string; password?: string } = {};
      for (const issue of validation.error.issues) {
        if (issue.path[0] === 'email') errors.email = issue.message;
        if (issue.path[0] === 'password') errors.password = issue.message;
      }
      setFieldErrors(errors);
      return;
    }

    loginMutation.mutate({
      email: validation.data.email,
      password: validation.data.password,
    });
  };

  const isLocked = lockoutSeconds > 0;
  const isPending = loginMutation.isPending;

  return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-between gap-6 bg-[#F4F7FA] px-4 py-6 pb-safe selection:bg-[#002B49] selection:text-white sm:px-6 sm:py-10">
      {/* الحاوية الرئيسية المتوازنة (سطح المكتب + التابلت + الموبايل) */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={prefersReduced ? INSTANT_TRANSITION : MOTION_GRAPHIC_SPRINGS.STAGE}
        className="my-auto grid w-full max-w-[900px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_4px_24px_rgba(15,23,42,0.05)] lg:grid-cols-12"
      >
        {/* اللوح المؤسسي الأيمن (هوية الجامعة التقنية الوسطى والخدمات) */}
        <div className="flex flex-col justify-between bg-[#002B49] p-5 text-white sm:p-8 lg:col-span-5">
          <div>
            <div className="flex items-center gap-3.5 mb-6">
              <div className="bg-white rounded-xl p-1.5 shrink-0 shadow-xs">
                <MtuLogo size={54} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-amber-300">الجامعة التقنية الوسطى</p>
                <h1 className="text-lg sm:text-xl font-bold text-white leading-snug">
                  نظام الجدولة الأكاديمية
                </h1>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed mb-6">
              البوابة الموحدة لإدارة جداول المحاضرات الأسبوعية، القاعات والمختبرات، وتنظيم أوقات الكادر التدريسي والإداري.
            </p>
          </div>

          {/* نقاط الوضوح الأساسية (سطح المكتب والتابلت) */}
          <ul className="hidden sm:space-y-3.5 sm:block border-t border-white/15 pt-5 text-xs text-slate-100">
            <li className="flex items-start gap-2.5">
              <CalendarCheck2 className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" strokeWidth={1.85} />
              <span>إنشاء وتحرير جداول المراحل والشُعب بمرونة كاملة</span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" strokeWidth={1.85} />
              <span>منع تعارض القاعات والأساتذة واقتراح البدائل الشاغرة فوراً</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Bell className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" strokeWidth={1.85} />
              <span>إشعارات مباشرة وجداول شخصية مبسطة للأساتذة</span>
            </li>
          </ul>
        </div>

        {/* لوح تسجيل الدخول الأيسر (النموذج الرسمي) */}
        <div className="flex min-w-0 flex-col justify-center p-5 sm:p-10 lg:col-span-7">
          <div className="mb-6">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              تسجيل دخول الكادر الأكاديمي والإداري
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              أدخل البريد الإلكتروني الجامعي وكلمة المرور المعتمدة للمتابعة
            </p>
          </div>

          {/* تنبيه الأخطاء العام */}
          {generalError && (
            <motion.div
              role="alert"
              aria-live="polite"
              initial={prefersReduced ? false : { x: -4 }}
              animate={prefersReduced ? undefined : { x: [0, -5, 5, -3, 3, 0] }}
              transition={prefersReduced ? INSTANT_TRANSITION : { duration: 0.3 }}
              className="bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm rounded-xl p-3.5 mb-5 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
              <span className="leading-relaxed font-medium">{generalError}</span>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* البريد الإلكتروني الجامعي */}
            <div>
              <label
                htmlFor="university-email"
                className="block text-xs sm:text-sm font-semibold text-slate-800 mb-1.5"
              >
                البريد الإلكتروني الجامعي
              </label>
              <div className="relative flex items-center">
                <span className="absolute start-3.5 text-slate-400 pointer-events-none">
                  <Mail className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
                </span>
                <input
                  id="university-email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  suppressHydrationWarning
                  disabled={isPending || isLocked}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  placeholder="name@mtu.edu.iq"
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                  className={cn(
                    'w-full h-11 ps-10 pe-3.5 text-sm text-slate-900 bg-white border rounded-xl transition-colors placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#002B49]/15',
                    fieldErrors.email
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-slate-300 focus:border-[#002B49]',
                    'disabled:bg-slate-50 disabled:text-slate-400'
                  )}
                />
              </div>
              {fieldErrors.email && (
                <p id="email-error" className="text-xs text-red-600 font-medium mt-1.5">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            {/* كلمة المرور */}
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
                <label
                  htmlFor="user-password"
                  className="block text-xs sm:text-sm font-semibold text-slate-800"
                >
                  كلمة المرور
                </label>
                <button
                  type="button"
                  onClick={() => setActiveModal('FORGOT_PASSWORD')}
                  className="inline-flex min-h-11 items-center rounded px-1 text-xs font-semibold text-[#002B49] hover:text-[#001F35] hover:underline focus:outline-none focus:ring-1 focus:ring-[#002B49] cursor-pointer"
                >
                  نسيت كلمة المرور؟
                </button>
              </div>

              <div className="relative flex items-center">
                <span className="absolute start-3.5 text-slate-400 pointer-events-none">
                  <Lock className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
                </span>

                <input
                  id="user-password"
                  type={showPassword ? 'text' : 'password'}
                  suppressHydrationWarning
                  dir="ltr"
                  autoComplete="current-password"
                  disabled={isPending || isLocked}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  placeholder="••••••••"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                  className={cn(
                    'w-full h-11 ps-10 pe-12 text-sm text-slate-900 bg-white border rounded-xl transition-colors placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#002B49]/15',
                    fieldErrors.password
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-slate-300 focus:border-[#002B49]',
                    'disabled:bg-slate-50 disabled:text-slate-400'
                  )}
                />

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute end-1 flex h-11 w-11 items-center justify-center rounded-full text-slate-400 transition-colors hover:text-slate-700 focus:outline-none cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" strokeWidth={1.85} />
                  ) : (
                    <Eye className="w-4 h-4" strokeWidth={1.85} />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p id="password-error" className="text-xs text-red-600 font-medium mt-1.5">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                variant="navy"
                size="lg"
                isLoading={isPending}
                loadingText="جاري التحقق..."
                disabled={isLocked}
                className="w-full rounded-xl"
              >
                {isLocked ? `مغلق مؤقتاً (${lockoutSeconds} ثانية)` : 'تسجيل الدخول'}
              </Button>
            </div>
          </form>

          {/* الدعم الفني */}
          <div className="mt-6 pt-5 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={() => setActiveModal('SUPPORT')}
              className="text-xs text-slate-600 hover:text-[#002B49] font-medium transition-colors focus:outline-none cursor-pointer"
            >
              تواجه صعوبة في الدخول؟{' '}
              <span className="text-[#002B49] font-semibold underline underline-offset-2">
                الدعم الفني وشعبة تكنولوجيا المعلومات
              </span>
            </button>
          </div>
        </div>
      </motion.div>

      {/* الفوتر المؤسسي - سطر واحد */}
      <p className="text-center text-xs text-slate-600 mt-6 font-medium">
        الجامعة التقنية الوسطى • جميع الحقوق محفوظة © 2026
      </p>

      {/* نافذة استرجاع كلمة المرور المعزولة عبر Modal الموحد */}
      <Modal
        isOpen={activeModal === 'FORGOT_PASSWORD'}
        onClose={() => setActiveModal(null)}
        title="إعادة تعيين كلمة المرور"
        maxWidthClass="max-w-sm"
        theme="light"
      >
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5">
          وفقاً للسياسة الأمنية للجامعة التقنية الوسطى، يتم تعيين وتحديث كلمات المرور عبر شعبة تكنولوجيا المعلومات في كليتك أو معهدك. يرجى مراجعة مسؤول النظام مع إبراز الهوية الجامعية الرسمية.
        </p>
        <Button variant="navy" className="w-full" onClick={() => setActiveModal(null)}>
          حسناً، فهمت
        </Button>
      </Modal>

      {/* نافذة الدعم الفني */}
      <Modal
        isOpen={activeModal === 'SUPPORT'}
        onClose={() => setActiveModal(null)}
        title="الدعم الفني المركزي"
        maxWidthClass="max-w-sm"
        theme="light"
      >
        <div className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5 space-y-2.5">
          <p>للمساعدة الفنية والاستفسارات حول حسابات النظام:</p>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-slate-800 space-y-1.5 text-xs">
            <p dir="ltr" className="font-mono font-semibold text-end">
              support@mtu.edu.iq
            </p>
            <p>الدوام: الأحد - الخميس (8:30 ص - 2:30 م)</p>
            <p className="text-[11px] text-slate-500 pt-1">رئاسة الجامعة التقنية الوسطى - بغداد</p>
          </div>
        </div>
        <Button variant="navy" className="w-full" onClick={() => setActiveModal(null)}>
          إغلاق
        </Button>
      </Modal>
    </div>
  );
}
