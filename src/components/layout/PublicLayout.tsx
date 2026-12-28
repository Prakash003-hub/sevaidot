import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownToLine,
  Bell,
  Briefcase,
  FileText,
  Home,
  Info,
  LayoutDashboard,
  Megaphone,
  MessageCircle,
  MoreVertical,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import { applicationService, jobService, updatesService } from '../../services/apiServices';
import { Modal, Button } from '../ui/Primitives';
import { Footer } from './Footer';
import { NotificationModal } from './NotificationModal';
import type { AppNotification, JobPosting, UpdateItem } from '../../types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PublicLayout() {
  const { settings } = useSite();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [popupUpdate, setPopupUpdate] = useState<UpdateItem | null>(null);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const general = settings?.general;
  const maintenance = settings?.maintenance;

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const onOpenNotifs = () => setNotifOpen(true);
    window.addEventListener('open-notifications', onOpenNotifs);
    return () => window.removeEventListener('open-notifications', onOpenNotifs);
  }, []);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    jobService.getJobs().then(setJobs).catch(() => { });
    applicationService.getNotifications().then(setNotifications).catch(() => { });

    if (sessionStorage.getItem('subi_popup_dismissed')) return;
    updatesService
      .getUpdates(false)
      .then((list) => {
        const match = list.find((u) => u.showAsPopup);
        if (match) setPopupUpdate(match);
      })
      .catch(() => { });
  }, [location.pathname]);

  const activeJobsCount = jobs.filter((j) => j.status === 'published').length;
  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const dismissPopup = () => {
    sessionStorage.setItem('subi_popup_dismissed', '1');
    setPopupUpdate(null);
  };

  const handleInstallApp = async () => {
    setMenuOpen(false);
    if (!installPrompt) {
      showToast('Use your browser menu → "Add to Home screen" or "Install app" to install.', 'info');
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') showToast('App installed!', 'success');
      setInstallPrompt(null);
    } catch {
      // Ignore dismiss
    }
  };

  return (
    <div className="min-h-screen flex flex-col subi-wallpaper">
      {maintenance?.enabled && (
        <div className="bg-amber-400 text-slate-950 px-4 py-2 text-xs font-bold flex items-center justify-center gap-2 text-center">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{maintenance.notice || 'Server issues, so pls wait...'}</span>
        </div>
      )}

      {/* Frosted Translucent Header with Crisp Emerald Bottom Rule */}
      <header className="sticky top-0 z-40 ui-layer-glass-bar border-b-2 border-[#128c55]/85 shadow-[0_4px_16px_rgba(6,78,59,0.08)]">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-2 px-3 sm:px-5">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            {general?.logoUrl ? (
              <img
                src={general.logoUrl}
                alt={general.siteName}
                className="h-10 w-10 rounded-full object-contain border border-emerald-200 bg-white shrink-0"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0c7a49] text-white shadow-xs shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
            )}

            <div className="min-w-0 leading-tight">
              <p className="truncate text-[19px] sm:text-xl font-extrabold tracking-tight text-[#128c55]">
                {general?.siteName || 'Subi – e seva'}
              </p>
              <p className="truncate text-[11px] font-semibold text-slate-500">
                {general?.siteNameTa || 'இ சேவை மையம் & CSC'}
              </p>
            </div>

            {/* Clean circular service badges next to title (brand-safe) */}
            <div className="hidden xs:flex sm:flex items-center gap-1.5 pl-1 shrink-0">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-emerald-200 bg-emerald-50 text-[#0c7a49]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-lime-300 bg-lime-50 text-[#15803d] text-[10px] font-extrabold">
                eS
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setNotifOpen(true);
              }}
              aria-label="Open notifications"
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-emerald-50 hover:text-[#128c55] transition-colors"
            >
              <Bell className="h-5 w-5" />
              {unreadNotifs > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Open menu"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-emerald-50 hover:text-[#128c55] transition-colors"
              >
                <MoreVertical className="h-5 w-5" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl z-50 space-y-1 animate-view-in">
                  <Link
                    to="/admin"
                    className="flex items-center gap-2.5 rounded-xl bg-slate-900 px-3 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
                  >
                    <LayoutDashboard className="h-4 w-4 text-emerald-400" /> Admin CMS Terminal
                  </Link>
                  <Link
                    to="/services"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#0f7a49]"
                  >
                    <FileText className="h-4 w-4 text-[#128c55]" /> All Applications
                  </Link>
                  <Link
                    to="/jobs"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#0f7a49]"
                  >
                    <Briefcase className="h-4 w-4 text-[#128c55]" /> Job Alerts ({activeJobsCount})
                  </Link>
                  <Link
                    to="/updates"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#0f7a49]"
                  >
                    <Megaphone className="h-4 w-4 text-[#128c55]" /> Info &amp; Notices
                  </Link>
                  <Link
                    to="/chatbot"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#0f7a49]"
                  >
                    <MessageCircle className="h-4 w-4 text-[#128c55]" /> e Sevai Chatbot
                  </Link>
                  <Link
                    to="/account"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#0f7a49]"
                  >
                    <User className="h-4 w-4 text-[#128c55]" /> My Applications
                  </Link>
                  {installPrompt && (
                    <button
                      type="button"
                      onClick={handleInstallApp}
                      className="flex w-full items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-bold text-[#0f7a49] hover:bg-emerald-100"
                    >
                      <ArrowDownToLine className="h-4 w-4" /> Install App
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Feed Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <div className="pb-16">
        <Footer settings={settings} />
      </div>

      {/* Frosted Translucent Bottom 4-Tab Bar */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 inset-x-0 z-40 ui-layer-glass-bar border-t border-[#128c55]/25 shadow-[0_-4px_18px_rgba(6,78,59,0.08)]"
      >
        <div className="mx-auto max-w-3xl grid grid-cols-4 h-16">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${isActive ? 'text-[#128c55]' : 'text-slate-600 hover:text-[#128c55]'
              }`
            }
          >
            <Home className="h-5 w-5" strokeWidth={2.1} />
            <span>Home</span>
          </NavLink>

          <NavLink
            to="/services"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${isActive ? 'text-[#128c55]' : 'text-slate-600 hover:text-[#128c55]'
              }`
            }
          >
            <FileText className="h-5 w-5" strokeWidth={2.1} />
            <span>Application</span>
          </NavLink>

          <NavLink
            to="/jobs"
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${isActive ? 'text-[#128c55]' : 'text-slate-600 hover:text-[#128c55]'
              }`
            }
          >
            <Briefcase className="h-5 w-5" strokeWidth={2.1} />
            <span>Job Alerts</span>
          </NavLink>

          <NavLink
            to="/updates"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${isActive ? 'text-[#128c55]' : 'text-slate-600 hover:text-[#128c55]'
              }`
            }
          >
            <Info className="h-5 w-5" strokeWidth={2.1} />
            <span>Info</span>
          </NavLink>
        </div>
      </nav>

      {/* Notifications & Job Alerts Modal */}
      <NotificationModal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        jobs={jobs}
        onMarkAllRead={async () => {
          await applicationService.markAllNotificationsRead();
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        }}
        onSelectNotification={async (n) => {
          if (!n.read) {
            await applicationService.markNotificationRead(n.id).catch(() => { });
            setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
          }
          setNotifOpen(false);
          navigate(n.type === 'job' ? '/jobs' : '/account');
        }}
        onSelectJob={(job) => {
          setNotifOpen(false);
          navigate(`/jobs/${job.slug || job.id}`);
        }}
      />

      {/* Announcement Popup */}
      <Modal
        open={Boolean(popupUpdate)}
        title={popupUpdate?.title || ''}
        subtitle={popupUpdate?.category}
        onClose={dismissPopup}
        size="md"
      >
        {popupUpdate && (
          <div className="space-y-4">
            {popupUpdate.imageUrl && (
              <img src={popupUpdate.imageUrl} alt={popupUpdate.title} className="w-full max-h-64 rounded-xl object-cover" />
            )}
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{popupUpdate.description}</p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={dismissPopup}>
                Close
              </Button>
              {popupUpdate.actionUrl && (
                <Button
                  onClick={() => {
                    const url = popupUpdate.actionUrl!;
                    dismissPopup();
                    if (url.startsWith('/')) navigate(url);
                    else window.open(url, '_blank', 'noopener,noreferrer');
                  }}
                >
                  {popupUpdate.actionLabel || 'Open'}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
