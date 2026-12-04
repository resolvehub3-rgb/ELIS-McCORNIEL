import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { supabase } from './lib/supabase';
import type { CompanySettings } from './types/database';
import { OfflineIndicator } from './components/PWAInstallButton';
import { PublicLayout } from './pages/public/PublicLayout';
import { HomePage } from './pages/public/HomePage';
import { RequestCarePage } from './pages/public/RequestCarePage';
import { RecruitmentPage } from './pages/public/RecruitmentPage';
import { PortalLoginPage } from './pages/auth/PortalLoginPage';
import { StaffActivationPage } from './pages/auth/StaffActivationPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { FamilyPortal } from './pages/family/FamilyPortal';
import { ProfessionalPortal } from './pages/professional/ProfessionalPortal';

const AppRouter: React.FC = () => {
  const { profile, loading } = useAuth();
  const [path, setPath] = useState(() => window.location.pathname || '/');
  const [companySettings, setCompanySettings] = useState<CompanySettings | null>(null);

  const navigate = useCallback((nextPath: string) => {
    window.history.pushState({}, '', nextPath);
    setPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadCompanySettings = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.from('company_settings').select('*').limit(1).maybeSingle();
    if (data) setCompanySettings(data as CompanySettings);
  }, []);

  useEffect(() => {
    void loadCompanySettings();
  }, [loadCompanySettings]);

  // Automatic role-based routing once authenticated & active
  useEffect(() => {
    if (!profile || profile.account_status !== 'active') return;
    if (path === '/portal/login' || path === '/portal') {
      if (profile.role === 'super_admin' || profile.role === 'admin') {
        navigate('/admin');
      } else if (profile.role === 'family_representative') {
        navigate('/family');
      } else if (profile.role === 'healthcare_professional') {
        navigate('/professional');
      }
    }
  }, [profile, path, navigate]);

  const isProtectedPath =
    path.startsWith('/admin') || path.startsWith('/family') || path.startsWith('/professional');

  if (loading && isProtectedPath) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F3F7FA] text-sm font-semibold text-[#092E69]">
        Verifying session...
      </div>
    );
  }

  // Protected Route Guards (also enforced at PostgreSQL RLS + API layer)
  if (path.startsWith('/admin')) {
    if (!profile || profile.account_status !== 'active' || !['super_admin', 'admin'].includes(profile.role)) {
      return <PortalLoginPage onNavigate={navigate} />;
    }
    return (
      <AdminDashboard
        companySettings={companySettings}
        onRefreshSettings={() => void loadCompanySettings()}
        onNavigateHome={() => navigate('/')}
      />
    );
  }

  if (path.startsWith('/family')) {
    if (!profile || profile.account_status !== 'active' || profile.role !== 'family_representative') {
      return <PortalLoginPage onNavigate={navigate} />;
    }
    return <FamilyPortal onNavigateHome={() => navigate('/')} />;
  }

  if (path.startsWith('/professional')) {
    if (!profile || profile.account_status !== 'active' || profile.role !== 'healthcare_professional') {
      return <PortalLoginPage onNavigate={navigate} />;
    }
    return <ProfessionalPortal onNavigateHome={() => navigate('/')} />;
  }

  if (path === '/portal/login' || path === '/portal') {
    return <PortalLoginPage onNavigate={navigate} />;
  }

  if (path === '/activate') {
    return <StaffActivationPage onNavigate={navigate} />;
  }

  return (
    <PublicLayout companySettings={companySettings} currentPath={path} onNavigate={navigate}>
      {path === '/request-care' ? (
        <RequestCarePage onNavigate={navigate} />
      ) : path === '/careers' ? (
        <RecruitmentPage onNavigate={navigate} />
      ) : (
        <HomePage companySettings={companySettings} onNavigate={navigate} />
      )}
    </PublicLayout>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
      <OfflineIndicator />
    </AuthProvider>
  );
}
