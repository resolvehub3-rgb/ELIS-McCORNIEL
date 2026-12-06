import React, { useEffect, useState } from 'react';
import { Bell, LogOut, X } from 'lucide-react';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { AnimatedHamburgerIcon } from './AnimatedHamburgerIcon';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import type { NotificationItem } from '../types/database';
import { formatGhanaDateTime } from '../utils/healthcare';

export interface PortalNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

interface PortalShellProps {
  portalTitle: string;
  navItems: PortalNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  onNavigateHome: () => void;
  children: React.ReactNode;
}

export const PortalShell: React.FC<PortalShellProps> = ({
  portalTitle,
  navItems,
  activeTab,
  onSelectTab,
  onNavigateHome,
  children,
}) => {
  const { profile, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [headerElevated, setHeaderElevated] = useState(false);
  const { scrollY, scrollYProgress } = useScroll();
  const smoothScrollProgress = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 30,
    restDelta: 0.001,
  });

  useMotionValueEvent(scrollY, 'change', (latest) => {
    setHeaderElevated(latest > 8);
  });

  useEffect(() => {
    const client = supabase;
    if (!client || !profile) return;

    const loadNotifications = async () => {
      const { data } = await client
        .from('notifications')
        .select('*')
        .eq('recipient_profile_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(30);
      if (data) setNotifications(data as NotificationItem[]);
    };

    void loadNotifications();

    const channel = client
      .channel(`notifications:${profile.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_profile_id=eq.${profile.id}`,
        },
        () => {
          void loadNotifications();
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [profile]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markAsRead = async (id: string) => {
    if (!supabase) return;
    await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const activeNav = navItems.find((i) => i.id === activeTab);

  return (
    <div className="min-h-screen bg-[#E9F0F8] bg-[radial-gradient(ellipse_at_top_right,_rgba(7,157,139,0.14),_transparent_50%),radial-gradient(ellipse_at_bottom_left,_rgba(9,46,105,0.14),_transparent_55%)] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-[#092E69] text-white">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <button type="button" onClick={onNavigateHome} className="text-left cursor-pointer">
            <BrandMark compact lightText />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-white/10">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F3DB16]">
            {portalTitle}
          </p>
          <p className="mt-0.5 text-sm font-semibold truncate">{profile?.full_name}</p>
        </div>

        <nav aria-label={portalTitle} className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeTab;
            return (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                whileHover={prefersReducedMotion || active ? undefined : { x: 3 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                className={`relative w-full flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={prefersReducedMotion ? undefined : 'portal-active-nav'}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-[#079D8B]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span className="relative z-10 rounded bg-[#F3DB16] px-1.5 py-0.5 text-[10px] font-bold text-[#092E69] tabular-nums">
                    {item.badgeCount}
                  </span>
                )}
              </motion.button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-2.5">
          <PWAInstallButton variant="light" />
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0.01 : 0.2 }}
              className="fixed inset-0 bg-slate-900/60"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.aside
              initial={prefersReducedMotion ? false : { x: '-100%' }}
              animate={{ x: 0 }}
              exit={prefersReducedMotion ? undefined : { x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#092E69] text-white"
            >
              <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
                <BrandMark compact lightText />
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close portal menu"
                  className="p-1.5 text-slate-200 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = item.id === activeTab;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold cursor-pointer ${
                        active ? 'bg-[#079D8B] text-white' : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                        <span className="rounded bg-[#F3DB16] px-1.5 py-0.5 text-[10px] font-bold text-[#092E69]">
                          {item.badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
              <div className="border-t border-white/10 p-4 space-y-2">
                <PWAInstallButton variant="light" />
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="w-full flex items-center justify-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header
          className={`sticky top-0 z-30 border-b border-[#092E69]/15 bg-white/80 backdrop-blur-xl px-4 py-3 sm:px-6 flex items-center justify-between gap-4 transition-shadow duration-200 ${
            headerElevated ? 'shadow-[0_10px_28px_-12px_rgba(9,46,105,0.22)]' : ''
          }`}
        >
          {!prefersReducedMotion && (
            <motion.div
              aria-hidden="true"
              style={{ scaleX: smoothScrollProgress }}
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left bg-gradient-to-r from-[#092E69] via-[#079D8B] to-[#F3DB16]"
            />
          )}
          <div className="flex items-center gap-3 min-w-0">
            <motion.button
              type="button"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label={sidebarOpen ? 'Close portal navigation' : 'Open portal navigation'}
              aria-expanded={sidebarOpen}
              className={`lg:hidden rounded-lg border p-2 transition-colors cursor-pointer ${
                sidebarOpen
                  ? 'border-[#079D8B]/50 bg-[#F3F7FA] text-[#092E69]'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <AnimatedHamburgerIcon isOpen={sidebarOpen} />
            </motion.button>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#079D8B] truncate">{portalTitle}</p>
              <h1 className="text-base sm:text-lg font-bold text-[#092E69] truncate">
                {activeNav?.label || 'Workspace'}
              </h1>
            </div>
          </div>

          <div className="relative flex items-center gap-3 shrink-0">
            <motion.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { y: -1, scale: 1.04 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
              transition={{ duration: 0.14 }}
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Notifications"
              className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 hover:border-[#079D8B]/50 transition-colors cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#079D8B] px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </motion.button>

            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute right-0 top-12 z-50 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                    <h2 className="text-xs font-bold text-[#092E69]">Notifications</h2>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-3.5 text-xs ${n.is_read ? 'bg-white' : 'bg-[#F3F7FA]'}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-bold text-[#092E69]">{n.title}</p>
                            {!n.is_read && (
                              <button
                                type="button"
                                onClick={() => void markAsRead(n.id)}
                                className="text-[11px] font-semibold text-[#079D8B] shrink-0 cursor-pointer"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                          <p className="mt-1 text-slate-600">{n.message}</p>
                          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                            {formatGhanaDateTime(n.created_at)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-24 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={prefersReducedMotion ? false : { opacity: 0.92, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0.92, y: -6 }}
              transition={{ duration: prefersReducedMotion ? 0.01 : 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};
