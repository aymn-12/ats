import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import Cookies from 'js-cookie';
import DOMPurify from 'dompurify';
import { useAuthStore } from '@/store/useAuthStore';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const TOKEN_COOKIE_NAME = 'sgs_token';

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  token?: string;
  user?: unknown;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  statusCode?: number;
}

/**
 * مثيل Axios الرئيسي للنظام مع حماية متقدمة ومعالجة أخطاء شاملة
 */
export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000, // 15 ثانية كحد أقصى للطلب لمنع تجميد واجهة المستخدم
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest', // حماية ضد ثغرات CSRF البسيطة
  },
});

/**
 * ممرر الطلبات (Request Interceptor): إرفاق توكن المصادقة تلقائياً
 */
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // جلب التوكن من الكوكيز
    const token = Cookies.get(TOKEN_COOKIE_NAME);
    const isPublicEndpoint = config.url?.includes('/auth/login') || config.url?.includes('/health');

    if (!token && !isPublicEndpoint && typeof window !== 'undefined') {
      // إلغاء الطلبات المحمية قبل إرسالها إذا لم يكن هناك جلسة صالحة لتفادي أخطاء 401 العشوائية أثناء إعادة التوجيه
      return Promise.reject({
        success: false,
        message: 'يرجى تسجيل الدخول للمتابعة',
        statusCode: 401,
      });
    }

    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/**
 * ممرر الاستجابات (Response Interceptor): معالجة موحدة للأخطاء وإعادة التوجيه الآمن
 */
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error: AxiosError<{ message?: string; success?: boolean }>) => {
    let customErrorMessage = 'حدث خطأ غير متوقع، يرجى المحاولة لاحقاً';
    const status = error.response?.status;

    if (!error.response) {
      // انقطاع الاتصال أو تعطل الخادم (Network / CORS Error)
      customErrorMessage = 'تعذر الاتصال بالخادم الأكاديمي. يرجى التحقق من اتصال الشبكة أو تشغيل السيرفر.';
    } else if (status === 401) {
      // انتهاء الجلسة أو توكن غير صالح
      customErrorMessage = error.response.data?.message || 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً';
      
      // مسح بيانات الدخول محلياً
      useAuthStore.getState().logout();

      // إعادة التوجيه إلى تسجيل الدخول بأمان إذا كان في المتصفح ولسنا في صفحة الدخول
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
        window.location.replace('/login?session=expired');
      }
    } else if (status === 403) {
      customErrorMessage = error.response.data?.message || 'ليس لديك الصلاحية الأكاديمية لتنفيذ هذا الإجراء';
    } else if (status === 429) {
      customErrorMessage = 'تم تجاوز الحد المسموح من المحاولات، يرجى الانتظار قليلاً قبل المحاولة مجدداً';
    } else if (status === 404) {
      customErrorMessage = error.response.data?.message || 'البيانات المطلوبة غير موجودة';
    } else if (status && status >= 500) {
      customErrorMessage = 'حدث خطأ في الخادم أثناء المعالجة، يرجى مراجعة المسؤول';
    } else if (error.response.data?.message) {
      // تعقيم أي رسالة خطأ قادمة من الخادم لحماية الواجهة من ثغرات Reflected XSS
      const rawMessage = error.response.data.message;
      customErrorMessage = typeof window !== 'undefined' ? DOMPurify.sanitize(rawMessage) : rawMessage;
    }

    const formattedError: ApiErrorResponse = {
      success: false,
      message: customErrorMessage,
      statusCode: status,
    };

    return Promise.reject(formattedError);
  }
);
