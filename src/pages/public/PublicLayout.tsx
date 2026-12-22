import React, { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AnimatedHamburgerIcon } from '../../components/AnimatedHamburgerIcon';
import { BrandMark } from '../../components/BrandMark';
import { PWAInstallButton } from '../../components/PWAInstallButton';
import type { CompanySettings } from '../../types/database';
import { OFFICIAL_INSTAGRAM_HANDLE, OFFICIAL_INSTAGRAM_URL } from '../../utils/seo';

const InstagramMark: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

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
  const normalizedPath = currentPath.replace(/\/+$/, '') || '/';
  const minimalFooter = normalizedPath === '/request-care' || normalizedPath === '/careers';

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
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 xl:gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('/', '#home');
            }}
            className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#079D8B] rounded-lg"
          >
            <BrandMark logoUrl={companySettings?.logo_url} companyName={companyName} size="sm" />
          </a>

          <nav
            aria-label="Primary Navigation"
            className="hidden xl:flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-700"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.label}
                href={item.hash}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.path, item.hash);
                }}
                className="whitespace-nowrap shrink-0 rounded-lg border border-slate-200/80 bg-[#F3F7FA] px-2.5 py-1.5 hover:border-[#079D8B]/50 hover:bg-[#EAF1FA] hover:text-[#092E69] transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href="/request-care"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('/request-care');
              }}
              className="hidden sm:inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#057D6E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#04685B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Request Healthcare Services
            </a>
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
            <motion.div
              key="mobile-nav-overlay"
              initial="closed"
              animate="open"
              exit="closed"
              variants={{
                open: {},
                closed: {
                  transition: {
                    when: 'afterChildren',
                  },
                },
              }}
              className="xl:hidden absolute left-0 right-0 top-full h-[calc(100dvh-100%)] z-50 overflow-hidden"
            >
              <motion.div
                key="mobile-nav-backdrop"
                variants={{
                  open: {
                    opacity: 1,
                    transition: { duration: prefersReducedMotion ? 0.01 : 0.24, ease: 'easeOut' },
                  },
                  closed: {
                    opacity: 0,
                    transition: {
                      duration: prefersReducedMotion ? 0.01 : 0.24,
                      delay: prefersReducedMotion ? 0 : 0.05,
                      ease: 'easeIn',
                    },
                  },
                }}
                onClick={() => setMobileMenuOpen(false)}
                className="absolute inset-0 bg-[#092E69]/50 backdrop-blur-[4px]"
                aria-hidden="true"
              />
              <motion.nav
                key="mobile-nav-drawer"
                aria-label="Mobile Navigation"
                variants={{
                  open: {
                    opacity: 1,
                    y: 0,
                    clipPath: 'inset(0% 0% 0% 0% round 16px)',
                    transition: {
                      duration: prefersReducedMotion ? 0.01 : 0.34,
                      ease: [0.22, 1, 0.36, 1],
                      delayChildren: prefersReducedMotion ? 0 : 0.04,
                      staggerChildren: prefersReducedMotion ? 0 : 0.03,
                    },
                  },
                  closed: {
                    opacity: 0,
                    y: -24,
                    clipPath: 'inset(0% 0% 100% 0% round 16px)',
                    transition: {
                      duration: prefersReducedMotion ? 0.01 : 0.3,
                      ease: [0.4, 0, 0.2, 1],
                      delay: prefersReducedMotion ? 0 : 0.03,
                      staggerChildren: prefersReducedMotion ? 0 : 0.02,
                      staggerDirection: -1,
                    },
                  },
                }}
                className="relative z-10 mx-3 mt-2.5 origin-top rounded-2xl border border-[#092E69]/25 bg-[#F3F7FA]/[0.98] backdrop-blur-xl shadow-[0_28px_56px_-14px_rgba(9,46,105,0.38)] max-h-[calc(100dvh-5.5rem)] overflow-y-auto will-change-transform"
              >
                <div className="p-3.5 space-y-2">
                  {NAV_LINKS.map((item) => (
                    <motion.a
                      key={item.label}
                      href={item.hash}
                      variants={{
                        open: {
                          opacity: 1,
                          y: 0,
                          transition: {
                            duration: prefersReducedMotion ? 0.01 : 0.24,
                            ease: [0.22, 1, 0.36, 1],
                          },
                        },
                        closed: {
                          opacity: 0,
                          y: -12,
                          transition: {
                            duration: prefersReducedMotion ? 0.01 : 0.16,
                            ease: [0.4, 0, 1, 1],
                          },
                        },
                      }}
                      onClick={(e) => {
                        e.preventDefault();
                        handleLinkClick(item.path, item.hash);
                      }}
                      className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-sm font-semibold text-[#092E69] shadow-[0_2px_6px_rgba(9,46,105,0.05)] hover:border-[#079D8B]/50 hover:bg-[#EAF1FA] transition-colors"
                    >
                      <span>{item.label}</span>
                      <ChevronRight className="h-4 w-4 text-[#079D8B] shrink-0" aria-hidden="true" />
                    </motion.a>
                  ))}
                  <motion.div
                    variants={{
                      open: {
                        opacity: 1,
                        y: 0,
                        transition: {
                          duration: prefersReducedMotion ? 0.01 : 0.24,
                          ease: [0.22, 1, 0.36, 1],
                        },
                      },
                      closed: {
                        opacity: 0,
                        y: -12,
                        transition: {
                          duration: prefersReducedMotion ? 0.01 : 0.16,
                          ease: [0.4, 0, 1, 1],
                        },
                      },
                    }}
                    className="pt-1 sm:hidden"
                  >
                    <a
                      href="/request-care"
                      onClick={(e) => {
                        e.preventDefault();
                        handleLinkClick('/request-care');
                      }}
                      className="block text-center w-full rounded-xl bg-[#057D6E] px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#04685B] transition-colors cursor-pointer"
                    >
                      Request Healthcare Services
                    </a>
                  </motion.div>
                </div>
              </motion.nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-[#092E69] text-white">
        <div
          className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ${
            minimalFooter ? 'py-5' : 'py-12'
          }`}
        >
          {!minimalFooter && (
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
                <ul className="space-y-1 text-sm text-slate-200">
                  <li>
                    <a
                      href="/#about"
                      onClick={(e) => {
                        e.preventDefault();
                        handleLinkClick('/', '#about');
                      }}
                      className="inline-flex min-h-[32px] items-center hover:text-white cursor-pointer"
                    >
                      About Us
                    </a>
                  </li>
                  <li>
                    <a
                      href="/#services"
                      onClick={(e) => {
                        e.preventDefault();
                        handleLinkClick('/', '#services');
                      }}
                      className="inline-flex min-h-[32px] items-center hover:text-white cursor-pointer"
                    >
                      Our Services
                    </a>
                  </li>
                  <li>
                    <a
                      href="/#media"
                      onClick={(e) => {
                        e.preventDefault();
                        handleLinkClick('/', '#media');
                      }}
                      className="inline-flex min-h-[32px] items-center hover:text-white cursor-pointer"
                    >
                      Media Gallery
                    </a>
                  </li>
                  <li>
                    <a
                      href="/careers"
                      onClick={(e) => {
                        e.preventDefault();
                        handleLinkClick('/careers');
                      }}
                      className="inline-flex min-h-[32px] items-center hover:text-white cursor-pointer"
                    >
                      Nurse &amp; Healthcare Recruitment
                    </a>
                  </li>
                  <li>
                    <a
                      href="/request-care"
                      onClick={(e) => {
                        e.preventDefault();
                        handleLinkClick('/request-care');
                      }}
                      className="inline-flex min-h-[32px] items-center hover:text-white cursor-pointer"
                    >
                      Request Healthcare Services
                    </a>
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#F3DB16]">Contact &amp; Access</h3>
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
                <div className="pt-2">
                  <a
                    href={OFFICIAL_INSTAGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Follow Elis McCorniel Consult Ltd on Instagram (${OFFICIAL_INSTAGRAM_HANDLE})`}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:border-[#F3DB16]/60 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3DB16] transition-colors"
                  >
                    <InstagramMark className="h-4 w-4 text-[#F3DB16] shrink-0" />
                    <span>{OFFICIAL_INSTAGRAM_HANDLE}</span>
                  </a>
                </div>
                <div className="pt-2 border-t border-white/15">
                  <a
                    href="/portal/login"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/portal/login');
                    }}
                    className="inline-flex min-h-[32px] items-center text-xs font-medium text-slate-200 hover:text-white underline underline-offset-4 cursor-pointer"
                  >
                    Account Sign In
                  </a>
                </div>
              </div>
            </div>
          )}

          <div
            className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-300 ${
              minimalFooter ? '' : 'mt-10 border-t border-white/15 pt-6'
            }`}
          >
            <p className="flex flex-wrap items-center gap-1.5">
              <span>© {new Date().getFullYear()}</span>
              <strong className="rounded bg-white px-2 py-0.5 font-extrabold text-[#092E69]">
                {companyName}
              </strong>
              <span>
                · Managed by {companySettings?.manager_name || 'Francis Elikem Kosi Mawusi'}.
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {minimalFooter && (
                <a
                  href={OFFICIAL_INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Follow Elis McCorniel Consult Ltd on Instagram (${OFFICIAL_INSTAGRAM_HANDLE})`}
                  className="inline-flex items-center gap-1.5 font-semibold text-slate-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3DB16] rounded transition-colors"
                >
                  <InstagramMark className="h-3.5 w-3.5 text-[#F3DB16] shrink-0" />
                  <span>{OFFICIAL_INSTAGRAM_HANDLE}</span>
                </a>
              )}
              <p>Operational Timezone: {companySettings?.operational_timezone || 'Africa/Accra'}</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
