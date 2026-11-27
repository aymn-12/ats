import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import Cookies from 'js-cookie';
import { jwtDecode } from 'jwt-decode';
import { AcademicRole, isValidRole } from '@/lib/validations/auth';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: AcademicRole;
  organization?: string;
  department?: string;
}

interface DecodedJwt {
  id: string;
  exp: number;
  iat: number;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  
  // Actions
  setCredentials: (token: string, user: AuthUser) => boolean;
  logout: () => void;
  setHydrated: () => void;
  checkTokenValidity: () => boolean;
}

const TOKEN_COOKIE_NAME = 'sgs_token';

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isHydrated: false,

      setCredentials: (token: string, user: AuthUser) => {
        try {
          // التحقق من صلاحية التوكن والـ Role
          if (!isValidRole(user.role)) {
            console.error('محاولة دخول برتبة غير مصرح بها:', user.role);
            return false;
          }

          const decoded = jwtDecode<DecodedJwt>(token);
          const currentTime = Date.now() / 1000;

          if (decoded.exp && decoded.exp < currentTime) {
            console.error('رمز المصادقة منتهي الصلاحية');
            return false;
          }

          // حفظ التوكن في الكوكيز بأمان
          Cookies.set(TOKEN_COOKIE_NAME, token, {
            expires: 7, // 7 أيام
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
          });

          set({
            token,
            user,
            isAuthenticated: true,
          });

          return true;
        } catch (error) {
          console.error('فشل معالجة التوكن:', error);
          return false;
        }
      },

      logout: () => {
        Cookies.remove(TOKEN_COOKIE_NAME, { path: '/' });
        set({
          user: null,
          token: null,
          isAuthenticated: false,
        });
      },

      setHydrated: () => {
        set({ isHydrated: true });
      },

      checkTokenValidity: () => {
        const token = get().token || Cookies.get(TOKEN_COOKIE_NAME);
        if (!token) {
          get().logout();
          return false;
        }

        try {
          const decoded = jwtDecode<DecodedJwt>(token);
          const currentTime = Date.now() / 1000;
          if (decoded.exp && decoded.exp < currentTime) {
            get().logout();
            return false;
          }
          return true;
        } catch {
          get().logout();
          return false;
        }
      },
    }),
    {
      name: 'ats_auth_cache',
      storage: createJSONStorage(() => (typeof window !== 'undefined' ? localStorage : {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      })),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
