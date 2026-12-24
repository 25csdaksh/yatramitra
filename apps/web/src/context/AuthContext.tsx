import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  TRANSLATIONS,
  type AuthUser,
  type Language,
  type LoginInput,
  type RegisterInput,
  type TranslationStrings,
} from '@yatra-mitra/shared';
import { apiRequest, setCsrfToken } from '../lib/api';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isLoggingOut: boolean;
  isAuthenticated: boolean;
  language: Language;
  t: TranslationStrings;
  setLanguage: (lang: Language) => void;
  login: (input: LoginInput) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<{ user: AuthUser; demoVerificationToken?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const LANG_KEY = 'ym_lang';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'en' || saved === 'gu' || saved === 'hi') return saved;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: AuthUser; csrfToken?: string }>('/auth/me');
      setUser(res.data.user);
      if (res.data.csrfToken) setCsrfToken(res.data.csrfToken);
      if (res.data.user.preferredLanguage) {
        setLanguageState((prev) => prev || res.data.user.preferredLanguage);
      }
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (input: LoginInput): Promise<AuthUser> => {
    const res = await apiRequest<{ user: AuthUser; csrfToken?: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
      skipAuthRefresh: true,
    });
    if (res.data.csrfToken) setCsrfToken(res.data.csrfToken);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const res = await apiRequest<{ user: AuthUser; csrfToken?: string; demoVerificationToken?: string }>(
      '/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(input),
        skipAuthRefresh: true,
      }
    );
    if (res.data.csrfToken) setCsrfToken(res.data.csrfToken);
    setUser(res.data.user);
    return { user: res.data.user, demoVerificationToken: res.data.demoVerificationToken };
  }, []);

  const logout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      await apiRequest('/auth/logout', { method: 'POST', skipAuthRefresh: true });
    } catch {
      // ignore
    } finally {
      setUser(null);
      setCsrfToken(null);
      setTimeout(() => setIsLoggingOut(false), 50);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isLoggingOut,
        isAuthenticated: Boolean(user),
        language,
        t: TRANSLATIONS[language],
        setLanguage,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
