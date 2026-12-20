import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { supabase } from './lib/supabase';
import type { CompanySettings, ServiceDefinition } from './types/database';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SeoHeadManager } from './components/SeoHeadManager';
import { WhatsAppFloatingWidget } from './components/WhatsAppFloatingWidget';
import { PublicLayout } from './pages/public/PublicLayout';
import { HomePage } from './pages/public/HomePage';
import { RequestCarePage } from './pages/public/RequestCarePage';
import { RecruitmentPage } from './pages/public/RecruitmentPage';

const PortalLoginPage = lazy(() =>
  import('./pages/auth/PortalLoginPage').then((m) => ({ default: m.PortalLoginPage }))
);
const StaffActivationPage = lazy(() =>
  import('./pages/auth/StaffActivationPage').then((m) => ({ default: m.StaffActivationPage }))
);
const FamilyActivationPage = lazy(() =>
  import('./pages/auth/FamilyActivationPage').then((m) => ({ default: m.FamilyActivationPage }))
);
const AdminDashboard = lazy(() =>
  import('./pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const FamilyPortal = lazy(() =>
  import('./pages/family/FamilyPortal').then((m) => ({ default: m.FamilyPortal }))
);
const ProfessionalPortal = lazy(() =>
  import('./pages/professional/ProfessionalPortal').then((m) => ({ default: m.ProfessionalPortal }))
);
const VerifyDocumentsPage = lazy(() =>
  import('./pages/public/VerifyDocumentsPage').then((m) => ({ default: m.VerifyDocumentsPage }))
);

const PortalLoadingFallback: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center bg-[#F3F7FA] text-sm font-semibold text-[#092E69]">
    Loading portal...
  </div>
);

const AppRouter: React.FC = () => {
  const { profile, loading, systemStatus } = useAuth();
  const [path, setPath] = useState(() => window.location.pathname || '/');
  const [companySettings, setCompanySettings] = useState<CompanySettings | null>(null);
  const [publishedServices, setPublishedServices] = useState<ServiceDefinition[]>([]);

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
    if (!supabase || !systemStatus?.dbSchemaReady) return;
    const [settingsRes, servicesRes] = await Promise.all([
      supabase.from('company_settings').select('*').limit(1).maybeSingle(),
      supabase
        .from('services')
        .select('*')
        .eq('is_published', true)
        .order('display_order', { ascending: true }),
    ]);
    if (settingsRes.data) setCompanySettings(settingsRes.data as CompanySettings);
    if (servicesRes.data) setPublishedServices(servicesRes.data as ServiceDefinition[]);
  }, [systemStatus?.dbSchemaReady]);

  useEffect(() => {
    if (systemStatus?.dbSchemaReady) {
      void loadCompanySettings();
    }
  }, [loadCompanySettings, systemStatus?.dbSchemaReady]);

  useEffect(() => {
    const client = supabase;
    if (!client || !systemStatus?.dbSchemaReady) return;
    const channel = client
      .channel('app-company-settings-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'company_settings' },
        (payload) => {
          const updated = payload.new as CompanySettings | undefined;
          if (updated && updated.id) {
            setCompanySettings(updated);
          } else {
            void loadCompanySettings();
          }
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [loadCompanySettings, systemStatus?.dbSchemaReady]);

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

  const whatsappFloat = (
    <WhatsAppFloatingWidget
      companySettings={companySettings}
      onCompanySettingsChange={setCompanySettings}
      onNavigate={navigate}
    />
  );

  const seoManager = (
    <SeoHeadManager
      path={path}
      companySettings={companySettings}
      services={publishedServices}
    />
  );

  // Protected Route Guards (also enforced at PostgreSQL RLS + API layer)
  if (path.startsWith('/admin')) {
    if (!profile || profile.account_status !== 'active' || !['super_admin', 'admin'].includes(profile.role)) {
      return (
        <>
          {seoManager}
          <Suspense fallback={<PortalLoadingFallback />}>
            <PortalLoginPage onNavigate={navigate} />
          </Suspense>
          {whatsappFloat}
        </>
      );
    }
    return (
      <>
        {seoManager}
        <Suspense fallback={<PortalLoadingFallback />}>
          <AdminDashboard
            companySettings={companySettings}
            onRefreshSettings={() => void loadCompanySettings()}
            onNavigateHome={() => navigate('/')}
          />
        </Suspense>
      </>
    );
  }

  if (path.startsWith('/family')) {
    if (!profile || profile.account_status !== 'active' || profile.role !== 'family_representative') {
      return (
        <>
          {seoManager}
          <Suspense fallback={<PortalLoadingFallback />}>
            <PortalLoginPage onNavigate={navigate} />
          </Suspense>
          {whatsappFloat}
        </>
      );
    }
    return (
      <>
        {seoManager}
        <Suspense fallback={<PortalLoadingFallback />}>
          <FamilyPortal
            companySettings={companySettings}
            onNavigateHome={() => navigate('/')}
          />
        </Suspense>
        {whatsappFloat}
      </>
    );
  }

  if (path.startsWith('/professional')) {
    if (!profile || profile.account_status !== 'active' || profile.role !== 'healthcare_professional') {
      return (
        <>
          {seoManager}
          <Suspense fallback={<PortalLoadingFallback />}>
            <PortalLoginPage onNavigate={navigate} />
          </Suspense>
          {whatsappFloat}
        </>
      );
    }
    return (
      <>
        {seoManager}
        <Suspense fallback={<PortalLoadingFallback />}>
          <ProfessionalPortal onNavigateHome={() => navigate('/')} />
        </Suspense>
        {whatsappFloat}
      </>
    );
  }

  if (path === '/portal/login' || path === '/portal') {
    return (
      <>
        {seoManager}
        <Suspense fallback={<PortalLoadingFallback />}>
          <PortalLoginPage onNavigate={navigate} />
        </Suspense>
        {whatsappFloat}
      </>
    );
  }

  if (path === '/activate') {
    return (
      <>
        {seoManager}
        <Suspense fallback={<PortalLoadingFallback />}>
          <StaffActivationPage onNavigate={navigate} />
        </Suspense>
        {whatsappFloat}
      </>
    );
  }

  if (path === '/family-activate') {
    return (
      <>
        {seoManager}
        <Suspense fallback={<PortalLoadingFallback />}>
          <FamilyActivationPage onNavigate={navigate} />
        </Suspense>
        {whatsappFloat}
      </>
    );
  }

  return (
    <>
      {seoManager}
      <PublicLayout companySettings={companySettings} currentPath={path} onNavigate={navigate}>
        {path === '/request-care' ? (
          <RequestCarePage onNavigate={navigate} />
        ) : path === '/careers' ? (
          <RecruitmentPage onNavigate={navigate} />
        ) : path === '/verify-documents' ? (
          <Suspense fallback={<PortalLoadingFallback />}>
            <VerifyDocumentsPage onNavigate={navigate} />
          </Suspense>
        ) : (
          <HomePage companySettings={companySettings} onNavigate={navigate} />
        )}
      </PublicLayout>
      <WhatsAppFloatingWidget
        companySettings={companySettings}
        onCompanySettingsChange={setCompanySettings}
        onNavigate={navigate}
      />
    </>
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
