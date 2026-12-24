import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Profile, StaffProfile, SystemStatus } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  profile: Profile | null;
  staffProfile: StaffProfile | null;
  familyAccountId: string | null;
  systemStatus: SystemStatus | null;
  systemStatusLoading: boolean;
  systemStatusError: boolean;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  refreshSystemStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [staffProfile, setStaffProfile] = useState<StaffProfile | null>(null);
  const [familyAccountId, setFamilyAccountId] = useState<string | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [systemStatusLoading, setSystemStatusLoading] = useState(false);
  const [systemStatusError, setSystemStatusError] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshSystemStatus = useCallback(async () => {
    setSystemStatusLoading(true);
    setSystemStatusError(false);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch('/api/system/status', { signal: controller.signal });
      if (!res.ok) {
        setSystemStatusError(true);
        return;
      }
      const data = (await res.json()) as SystemStatus;
      setSystemStatus(data);
      setSystemStatusError(false);
    } catch {
      setSystemStatusError(true);
    } finally {
      window.clearTimeout(timeoutId);
      setSystemStatusLoading(false);
    }
  }, []);

  const loadProfileData = useCallback(async (activeSession: Session | null) => {
    if (!supabase || !activeSession?.user) {
      setProfile(null);
      setStaffProfile(null);
      setFamilyAccountId(null);
      return;
    }

    const { data: prof } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', activeSession.user.id)
      .maybeSingle();

    const typedProfile = (prof as Profile | null) ?? null;
    setProfile(typedProfile);

    if (typedProfile?.role === 'healthcare_professional') {
      const { data: sp } = await supabase
        .from('staff_profiles')
        .select('*')
        .eq('profile_id', activeSession.user.id)
        .maybeSingle();
      setStaffProfile((sp as StaffProfile | null) ?? null);
    } else {
      setStaffProfile(null);
    }

    if (typedProfile?.role === 'family_representative') {
      const { data: fa } = await supabase
        .from('family_accounts')
        .select('id')
        .eq('profile_id', activeSession.user.id)
        .maybeSingle();
      setFamilyAccountId(fa?.id ?? null);
    } else {
      setFamilyAccountId(null);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await supabase.auth.getSession();
      setSession(data.session);
      await loadProfileData(data.session);
    } catch {
      setSession(null);
      setProfile(null);
      setStaffProfile(null);
      setFamilyAccountId(null);
    } finally {
      setLoading(false);
    }
  }, [loadProfileData]);

  useEffect(() => {
    const pathname = typeof window !== 'undefined' ? window.location.pathname || '/' : '/';
    const isAuthOrPortalRoute =
      pathname.startsWith('/admin') ||
      pathname.startsWith('/family') ||
      pathname.startsWith('/professional') ||
      pathname.startsWith('/portal') ||
      pathname === '/activate' ||
      pathname === '/family-activate' ||
      pathname === '/verify-documents';

    let deferredTimer: number | undefined;
    if (isAuthOrPortalRoute) {
      void refreshSystemStatus();
    } else {
      const win = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof win.requestIdleCallback === 'function') {
        const idleId = win.requestIdleCallback(() => void refreshSystemStatus(), { timeout: 2500 });
        deferredTimer = -idleId;
      } else {
        deferredTimer = window.setTimeout(() => void refreshSystemStatus(), 1200);
      }
    }

    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return () => {
        if (deferredTimer !== undefined) {
          if (deferredTimer < 0) {
            (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(-deferredTimer);
          } else {
            window.clearTimeout(deferredTimer);
          }
        }
      };
    }

    void refreshAuth();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      void loadProfileData(nextSession);
    });

    return () => {
      if (deferredTimer !== undefined) {
        if (deferredTimer < 0) {
          (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(-deferredTimer);
        } else {
          window.clearTimeout(deferredTimer);
        }
      }
      listener.subscription.unsubscribe();
    };
  }, [loadProfileData, refreshAuth, refreshSystemStatus]);

  const signIn = async (email: string, password: string) => {
    if (!supabase) {
      return { error: 'Supabase authentication is not configured yet.' };
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      return { error: error.message };
    }
    await loadProfileData(data.session);
    return { error: null };
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setStaffProfile(null);
    setFamilyAccountId(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        staffProfile,
        familyAccountId,
        systemStatus,
        systemStatusLoading,
        systemStatusError,
        loading,
        signIn,
        signOut,
        refreshAuth,
        refreshSystemStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
