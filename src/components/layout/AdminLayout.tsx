import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Bot,
  BriefcaseBusiness,
  ClipboardList,
  FolderOpen,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageSquare,
  MoreVertical,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import { cmsService } from '../../services/apiServices';

const TOP_PILLS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/home', label: 'Home Posts', icon: Home },
  { to: '/admin/flows', label: 'Chatbot & Forms', icon: Bot },
  { to: '/admin/services', label: 'Templates', icon: Plus },
  { to: '/admin/applications', label: 'Submissions', icon: ClipboardList },
  { to: '/admin/jobs', label: 'Jobs', icon: BriefcaseBusiness },
  { to: '/admin/updates', label: 'Announcements', icon: Megaphone },
  { to: '/admin/documents', label: 'Documents', icon: FolderOpen },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
  { to: '/admin/logs', label: 'Logs', icon: History },
];

const BOTTOM_TABS = [
  { to: '/admin/home', label: 'Posts', icon: Home },
  { to: '/admin/flows', label: 'Flows', icon: Bot },
  { to: '/admin/services', label: 'Forms', icon: Plus },
  { to: '/admin/applications', label: 'Orders', icon: ClipboardList },
  { to: '/admin/jobs', label: 'Jobs', icon: BriefcaseBusiness },
  { to: '/admin/updates', label: 'Updates', icon: Megaphone },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminLayout() {
  const { user, signOut } = useAuth();
  const { settings, refreshSite } = useSite();
  const { showToast } = useToast();
  const location = useLocation();
  const [notice, setNotice] = useState(settings?.maintenance?.notice || 'Server issues, so pls wait...');
  const [menuOpen, setMenuOpen] = useState(false);
  const [savingMode, setSavingMode] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (settings?.maintenance?.notice !== undefined) {
      setNotice(settings.maintenance.notice);
    }
  }, [settings?.maintenance?.notice]);

  const maintenanceOn = Boolean(settings?.maintenance?.enabled);

  const toggleServerMode = async (enableMaintenance: boolean) => {
    if (!settings) return;
    try {
      setSavingMode(true);
      await cmsService.updateSettings('maintenance', {
        ...settings.maintenance,
        enabled: enableMaintenance,
        notice,
      });
      await refreshSite();
      showToast(enableMaintenance ? 'Server switched to Maintenance mode.' : 'Server is Active (Live).', 'success');
    } catch {
      showToast('Could not update server mode.', 'error');
    } finally {
      setSavingMode(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col subi-wallpaper pb-20">
      {/* Signature Subi – e seva White Top Header */}
      <header className="sticky top-0 z-40 bg-white border-b-2 border-[#128c55] shadow-xs">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-6">
          <Link to="/admin" className="flex items-center gap-2.5 min-w-0">
            {settings?.general?.logoUrl ? (
              <img
                src={settings.general.logoUrl}
                alt={settings.general.siteName}
                className="h-10 w-10 rounded-full object-cover border border-emerald-200 shrink-0"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-700 text-white shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
            )}
            <div className="leading-tight min-w-0">
              <p className="truncate text-lg sm:text-xl font-extrabold tracking-tight text-[#128c55]">
                {settings?.general?.siteName || 'Subi – e seva'}
              </p>
              <p className="truncate text-[11px] font-semibold text-slate-600">
                {settings?.general?.siteNameTa || 'இ சேவை மையம் & CSC'}
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 pl-1 shrink-0">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-emerald-200 bg-emerald-50 text-emerald-700">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-lime-300 bg-lime-50 text-emerald-800 text-[10px] font-extrabold">
                CMS
              </span>
            </div>
          </Link>

          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs hover:bg-emerald-50"
              aria-label="Admin menu"
            >
              <MoreVertical className="h-5 w-5" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-12 w-52 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl z-50 space-y-1">
                <Link to="/" className="block rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-emerald-50">Public Website</Link>
                <Link to="/chatbot" className="block rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-emerald-50">Open Chatbot</Link>
                <Link to="/admin/logs" className="block rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-emerald-50">Activity Logs</Link>
                <Link to="/admin/documents" className="block rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-emerald-50">Documents Library</Link>
                <div className="my-1 h-px bg-slate-100" />
                <div className="px-3 py-1 text-[11px] text-slate-500 truncate">{user.email}</div>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" /> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] w-full px-3 sm:px-6 pt-4 space-y-3 flex-1">
        {/* Signature Dark Admin Terminal Bar */}
        <div className="rounded-xl bg-[#0d1829] px-4 py-2.5 text-white shadow-sm flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold">
            <span className={`h-2.5 w-2.5 rounded-full ${maintenanceOn ? 'bg-amber-400' : 'bg-emerald-400'}`} />
            <span>Subi e sevai Admin Terminal</span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/admin/logs"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 px-3 py-1 text-xs font-bold text-white"
            >
              <MessageSquare className="h-3.5 w-3.5" /> Logs
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 px-3 py-1 text-xs font-bold text-white"
            >
              Site
            </Link>
            <button
              type="button"
              onClick={() => signOut()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 px-3 py-1 text-xs font-bold text-white"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>

        {/* Server Mode Status Bar (matches reference screenshot!) */}
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs flex flex-wrap items-center gap-3">
          <span className="text-xs font-extrabold uppercase tracking-wide text-slate-800 shrink-0">
            Server Mode Status:
          </span>
          <div className="inline-flex rounded-full bg-slate-100 p-0.5 border border-slate-200">
            <button
              type="button"
              disabled={savingMode}
              onClick={() => toggleServerMode(false)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                !maintenanceOn ? 'bg-[#128c55] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ON (Active)
            </button>
            <button
              type="button"
              disabled={savingMode}
              onClick={() => toggleServerMode(true)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                maintenanceOn ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              OFF (Maintenance)
            </button>
          </div>
          <div className="flex flex-1 min-w-[200px] items-center gap-2">
            <span className="text-xs font-semibold text-slate-600 shrink-0">Offline Display Notice:</span>
            <input
              value={notice}
              onChange={(e) => setNotice(e.target.value)}
              onBlur={() => {
                if (settings && notice !== settings.maintenance?.notice) {
                  cmsService
                    .updateSettings('maintenance', { ...settings.maintenance, notice })
                    .then(() => refreshSite())
                    .catch(() => {});
                }
              }}
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700 focus:border-[#128c55] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Horizontal Pill Navigation Strip (matches reference screenshot!) */}
        <div className="flex flex-wrap items-center gap-2">
          {TOP_PILLS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors shadow-xs ${
                  isActive
                    ? 'border-[#128c55] bg-emerald-50 text-[#0f7a49]'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/40'
                }`
              }
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>

        {/* Main CMS Content */}
        <main className="pt-2 pb-10">
          <Outlet />
        </main>
      </div>

      {/* Fixed Bottom Tab Bar (matches screenshot 1!) */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
        <div className="mx-auto max-w-6xl grid grid-cols-7 h-16">
          {BOTTOM_TABS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] font-semibold transition-colors ${
                  isActive ? 'text-[#128c55]' : 'text-slate-600 hover:text-emerald-700'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span className="truncate max-w-full px-0.5">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
