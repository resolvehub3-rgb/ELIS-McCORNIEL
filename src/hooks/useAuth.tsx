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
  const [loading, setLoading] = useState(true);

  const refreshSystemStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/system/status');
      if (res.ok) {
        const data = (await res.json()) as SystemStatus;
        setSystemStatus(data);
      }
    } catch {
      // ignore transient offline fetch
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
    const { data } = await supabase.auth.getSession();
    setSession(data.session);
    await loadProfileData(data.session);
    setLoading(false);
  }, [loadProfileData]);

  useEffect(() => {
    void refreshSystemStatus();

    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    void refreshAuth();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      void loadProfileData(nextSession);
    });

    return () => {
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
