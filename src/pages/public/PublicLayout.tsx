import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AnimatedHamburgerIcon } from '../../components/AnimatedHamburgerIcon';
import { BrandMark } from '../../components/BrandMark';
import { PWAInstallButton } from '../../components/PWAInstallButton';
import type { CompanySettings } from '../../types/database';

interface PublicLayoutProps {
  children: React.ReactNode;
  companySettings: CompanySettings | null;
  currentPath: string;
  onNavigate: (path: string) => void;
}

const NAV_LINKS = [
  { label: 'Home', path: '/', hash: '#home' },
  { label: 'About Us', path: '/', hash: '#about' },
  { label: 'Our Services', path: '/', hash: '#services' },
  { label: 'Professionals', path: '/', hash: '#professionals' },
  { label: 'Media', path: '/', hash: '#media' },
  { label: 'How It Works', path: '/', hash: '#how-it-works' },
  { label: 'Contact Us', path: '/', hash: '#contact' },
];

export const PublicLayout: React.FC<PublicLayoutProps> = ({
  children,
  companySettings,
  currentPath,
  onNavigate,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const companyName = companySettings?.company_name || 'ELIS-McCORNIEL CONSULT LTD';

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleLinkClick = (path: string, hash?: string) => {
    setMobileMenuOpen(false);
    if (currentPath !== path) {
      onNavigate(path);
      if (hash) {
        setTimeout(() => {
          document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      }
    } else if (hash) {
      document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 xl:gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('/', '#home');
            }}
            className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#079D8B] rounded-lg"
          >
            <BrandMark logoUrl={companySettings?.logo_url} companyName={companyName} compact />
          </a>

          <nav
            aria-label="Primary Navigation"
            className="hidden xl:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.label}
                href={item.hash}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.path, item.hash);
                }}
                className="whitespace-nowrap shrink-0 py-1 hover:text-[#092E69] transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleLinkClick('/request-care')}
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#079D8B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Request Healthcare Services
            </button>
            <motion.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { scale: 1.05 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className={`inline-flex xl:hidden items-center justify-center rounded-lg border p-2 transition-colors cursor-pointer ${
                mobileMenuOpen
                  ? 'border-[#092E69]/40 bg-[#EAF1FA] text-[#092E69]'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-[#092E69]/35'
              }`}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              <AnimatedHamburgerIcon isOpen={mobileMenuOpen} />
            </motion.button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {mobileMenuOpen && (
            <div className="xl:hidden absolute left-0 right-0 top-full h-[calc(100dvh-100%)] z-50">
              <motion.div
                key="mobile-nav-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0.01 : 0.2 }}
                onClick={() => setMobileMenuOpen(false)}
                className="absolute inset-0 bg-[#092E69]/50 backdrop-blur-[4px]"
                aria-hidden="true"
              />
              <motion.nav
                key="mobile-nav-drawer"
                aria-label="Mobile Navigation"
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -10, scale: 0.985 }}
                animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
                transition={{
                  duration: prefersReducedMotion ? 0.01 : 0.22,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="relative z-10 mx-3 mt-2.5 rounded-2xl border border-[#092E69]/35 bg-white/[0.98] backdrop-blur-xl shadow-[0_28px_56px_-14px_rgba(9,46,105,0.38)] max-h-[calc(100dvh-5.5rem)] overflow-y-auto"
              >
                <div className="px-4 py-4 space-y-1">
                  {NAV_LINKS.map((item, idx) => (
                    <motion.a
                      key={item.label}
                      href={item.hash}
                      initial={prefersReducedMotion ? false : { opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        duration: 0.16,
                        delay: prefersReducedMotion ? 0 : idx * 0.024,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      onClick={(e) => {
                        e.preventDefault();
                        handleLinkClick(item.path, item.hash);
                      }}
                      className="block rounded-lg px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-[#EAF1FA] hover:text-[#092E69] transition-colors"
                    >
                      {item.label}
                    </motion.a>
                  ))}
                  <div className="pt-2 sm:hidden">
                    <button
                      type="button"
                      onClick={() => handleLinkClick('/request-care')}
                      className="w-full rounded-lg bg-[#079D8B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#057D6E] transition-colors cursor-pointer"
                    >
                      Request Healthcare Services
                    </button>
                  </div>
                </div>
              </motion.nav>
            </div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-[#092E69] text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-4">
            <div className="md:col-span-2 space-y-4">
              <BrandMark logoUrl={companySettings?.logo_url} companyName={companyName} lightText />
              <p className="max-w-md text-sm leading-relaxed text-slate-200">
                Coordinated home nursing, medical doctor consultations, physiotherapy, and dietician
                services managed under strict clinical and operational standards.
              </p>
              <div className="pt-1">
                <PWAInstallButton variant="light" />
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#F3DB16]">Company & Services</h3>
              <ul className="space-y-2 text-sm text-slate-200">
                <li>
                  <button type="button" onClick={() => handleLinkClick('/', '#about')} className="hover:text-white cursor-pointer">
                    About Us
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleLinkClick('/', '#services')} className="hover:text-white cursor-pointer">
                    Our Services
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleLinkClick('/', '#media')} className="hover:text-white cursor-pointer">
                    Media Gallery
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleLinkClick('/careers')} className="hover:text-white cursor-pointer">
                    Professional Recruitment
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleLinkClick('/request-care')} className="hover:text-white cursor-pointer">
                    Request Healthcare Services
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#F3DB16]">Contact & Access</h3>
              <div className="space-y-1.5 text-sm text-slate-200">
                <p>
                  {companySettings?.physical_address || 'Address awaiting administrative configuration'}
                </p>
                <p>
                  {companySettings?.phone_primary || 'Telephone awaiting configuration'}
                </p>
                <p>
                  {companySettings?.email_public || 'Email awaiting configuration'}
                </p>
              </div>
              <div className="pt-3 border-t border-white/15">
                <button
                  type="button"
                  onClick={() => onNavigate('/portal/login')}
                  className="text-xs font-medium text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Account Sign In
                </button>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-white/15 pt-6 text-xs text-slate-300">
            <p className="flex flex-wrap items-center gap-1.5">
              <span>© {new Date().getFullYear()}</span>
              <strong className="rounded bg-white px-2 py-0.5 font-extrabold text-[#092E69]">
                {companyName}
              </strong>
              <span>
                · Managed by {companySettings?.manager_name || 'Francis Elikem Kosi Mawusi'}.
              </span>
            </p>
            <p>Operational Timezone: {companySettings?.operational_timezone || 'Africa/Accra'}</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
