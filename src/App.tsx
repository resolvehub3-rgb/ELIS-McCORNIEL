import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { supabase } from './lib/supabase';
import type { CompanySettings, ServiceDefinition } from './types/database';
import { OfflineIndicator } from './components/PWAInstallButton';
import { BrandLogoSpinner } from './components/BrandLogoSpinner';
import { SeoHeadManager } from './components/SeoHeadManager';
import { WhatsAppFloatingWidget } from './components/WhatsAppFloatingWidget';
import { PublicLayout } from './pages/public/PublicLayout';
import { HomePage } from './pages/public/HomePage';

const RequestCarePage = lazy(() =>
  import('./pages/public/RequestCarePage').then((m) => ({ default: m.RequestCarePage }))
);
const RecruitmentPage = lazy(() =>
  import('./pages/public/RecruitmentPage').then((m) => ({ default: m.RecruitmentPage }))
);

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

const PortalLoadingFallback: React.FC<{
  logoUrl?: string | null;
  companyName?: string;
  label?: string;
}> = ({ logoUrl, companyName, label = 'Loading portal...' }) => (
  <BrandLogoSpinner
    variant="fullscreen"
    logoUrl={logoUrl}
    companyName={companyName}
    label={label}
    sublabel="ELIS-McCORNIEL CONSULT LTD"
  />
);

const AppRouter: React.FC = () => {
  const { profile, loading, systemStatus } = useAuth();
  const [path, setPath] = useState(() => window.location.pathname || '/');
  const [companySettings, setCompanySettings] = useState<CompanySettings | null>(null);
  const [publishedServices, setPublishedServices] = useState<ServiceDefinition[]>([]);
  const [showBootSplash, setShowBootSplash] = useState(true);
  const [bootSplashFading, setBootSplashFading] = useState(false);

  // Brief rotating app logo splash on initial site load, browser refresh, and installed PWA launch
  useEffect(() => {
    const isStandalonePwa =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    const minDurationMs = isStandalonePwa ? 1200 : 850;
    const fadeTimer = window.setTimeout(() => {
      setBootSplashFading(true);
    }, minDurationMs);
    const hideTimer = window.setTimeout(() => {
      setShowBootSplash(false);
    }, minDurationMs + 320);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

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
      <BrandLogoSpinner
        variant="fullscreen"
        logoUrl={companySettings?.logo_url}
        companyName={companySettings?.company_name}
        label="Verifying session..."
        sublabel="Preparing your secure workspace"
      />
    );
  }

  const bootSplash = showBootSplash ? (
    <BrandLogoSpinner
      variant="fullscreen"
      logoUrl={companySettings?.logo_url}
      companyName={companySettings?.company_name}
      label={companySettings?.company_name || 'ELIS-McCORNIEL CONSULT LTD'}
      sublabel="Home Healthcare & Nursing Services"
      fadingOut={bootSplashFading}
    />
  ) : null;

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
          {bootSplash}
          {seoManager}
          <Suspense fallback={<PortalLoadingFallback logoUrl={companySettings?.logo_url} companyName={companySettings?.company_name} />}>
            <PortalLoginPage onNavigate={navigate} />
          </Suspense>
          {whatsappFloat}
        </>
      );
    }
    return (
      <>
        {bootSplash}
        {seoManager}
        <Suspense fallback={<PortalLoadingFallback logoUrl={companySettings?.logo_url} companyName={companySettings?.company_name} label="Opening Admin Portal..." />}>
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
          {bootSplash}
          {seoManager}
          <Suspense fallback={<PortalLoadingFallback logoUrl={companySettings?.logo_url} companyName={companySettings?.company_name} />}>
            <PortalLoginPage onNavigate={navigate} />
          </Suspense>
          {whatsappFloat}
        </>
      );
    }
    return (
      <>
        {bootSplash}
        {seoManager}
        <Suspense fallback={<PortalLoadingFallback logoUrl={companySettings?.logo_url} companyName={companySettings?.company_name} label="Opening Family Portal..." />}>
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
          {bootSplash}
          {seoManager}
          <Suspense fallback={<PortalLoadingFallback logoUrl={companySettings?.logo_url} companyName={companySettings?.company_name} />}>
            <PortalLoginPage onNavigate={navigate} />
          </Suspense>
          {whatsappFloat}
        </>
      );
    }
    return (
      <>
        {bootSplash}
        {seoManager}
        <Suspense fallback={<PortalLoadingFallback logoUrl={companySettings?.logo_url} companyName={companySettings?.company_name} label="Opening Professional Portal..." />}>
          <ProfessionalPortal onNavigateHome={() => navigate('/')} />
        </Suspense>
        {whatsappFloat}
      </>
    );
  }

  if (path === '/portal/login' || path === '/portal') {
    return (
      <>
        {bootSplash}
        {seoManager}
        <Suspense fallback={<PortalLoadingFallback logoUrl={companySettings?.logo_url} companyName={companySettings?.company_name} />}>
          <PortalLoginPage onNavigate={navigate} />
        </Suspense>
        {whatsappFloat}
      </>
    );
  }

  if (path === '/activate') {
    return (
      <>
        {bootSplash}
        {seoManager}
        <Suspense fallback={<PortalLoadingFallback logoUrl={companySettings?.logo_url} companyName={companySettings?.company_name} />}>
          <StaffActivationPage onNavigate={navigate} />
        </Suspense>
        {whatsappFloat}
      </>
    );
  }

  if (path === '/family-activate') {
    return (
      <>
        {bootSplash}
        {seoManager}
        <Suspense fallback={<PortalLoadingFallback logoUrl={companySettings?.logo_url} companyName={companySettings?.company_name} />}>
          <FamilyActivationPage onNavigate={navigate} />
        </Suspense>
        {whatsappFloat}
      </>
    );
  }

  return (
    <>
      {bootSplash}
      {seoManager}
      <PublicLayout companySettings={companySettings} currentPath={path} onNavigate={navigate}>
        {path === '/request-care' ? (
          <Suspense fallback={<PortalLoadingFallback logoUrl={companySettings?.logo_url} companyName={companySettings?.company_name} label="Opening Request Form..." />}>
            <RequestCarePage onNavigate={navigate} />
          </Suspense>
        ) : path === '/careers' ? (
          <Suspense fallback={<PortalLoadingFallback logoUrl={companySettings?.logo_url} companyName={companySettings?.company_name} label="Opening Careers Portal..." />}>
            <RecruitmentPage onNavigate={navigate} />
          </Suspense>
        ) : path === '/verify-documents' ? (
          <Suspense fallback={<PortalLoadingFallback logoUrl={companySettings?.logo_url} companyName={companySettings?.company_name} />}>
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
