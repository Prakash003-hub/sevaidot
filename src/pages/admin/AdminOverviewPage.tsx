import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BriefcaseBusiness,
  ClipboardList,
  Database,
  FolderOpen,
  Home,
  IndianRupee,
  Layers,
  Megaphone,
  Power,
  Users,
} from 'lucide-react';
import { adminService, cmsService, type AdminOverviewData } from '../../services/apiServices';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import {
  APPLICATION_STATUS_META,
  formatDateTime,
  formatINR,
  getApiErrorMessage,
} from '../../lib/utils';
import { Badge, Button, Card, ErrorState, LoadingState } from '../../components/ui/Primitives';

export function AdminOverviewPage() {
  const { settings, refreshSite } = useSite();
  const { showToast } = useToast();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      setData(await adminService.getOverview());
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleMaintenance = async () => {
    if (!settings) return;
    try {
      setToggling(true);
      const nextEnabled = !settings.maintenance?.enabled;
      await cmsService.updateSettings('maintenance', {
        ...settings.maintenance,
        enabled: nextEnabled,
      });
      await refreshSite();
      showToast(nextEnabled ? 'Maintenance mode enabled.' : 'Site is now live.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setToggling(false);
    }
  };

  const handleSeedCatalog = async () => {
    const confirmMsg =
      data && data.stats.totalServices > 0
        ? 'Restore default Home, Services, Jobs, Updates, Settings, and Chatbot Flows in Firestore? Existing items with the same IDs will be overwritten.'
        : 'Seed initial Home, Services, Jobs, Updates, Settings, and Chatbot Flows into Firestore now?';
    if (!window.confirm(confirmMsg)) return;
    try {
      setSeeding(true);
      const res = await adminService.seedCatalog();
      await Promise.all([refreshSite(), load()]);
      showToast(`Seeded ${res.count} documents into Firestore!`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSeeding(false);
    }
  };

  if (loading) return <LoadingState label="Loading admin dashboard..." />;
  if (error || !data) return <ErrorState message={error || 'Unable to load overview.'} onRetry={load} />;

  const kpis = [
    { label: 'Published Services', value: `${data.stats.publishedServices} / ${data.stats.totalServices}`, sub: `${data.stats.totalCategories} categories`, icon: Layers, to: '/admin/services', color: 'text-teal-700 bg-teal-50' },
    { label: 'Service Applications', value: data.stats.totalApplications, sub: `${data.stats.pendingApplications} awaiting action`, icon: ClipboardList, to: '/admin/applications', color: 'text-navy-800 bg-navy-50' },
    { label: 'Active Job Alerts', value: `${data.stats.activeJobs} / ${data.stats.totalJobs}`, sub: `${data.stats.totalJobApplications} applicant(s)`, icon: BriefcaseBusiness, to: '/admin/jobs', color: 'text-sky-700 bg-sky-50' },
    { label: 'Revenue (Paid)', value: formatINR(data.stats.totalRevenue), sub: `${data.stats.totalCustomers} registered customer(s)`, icon: IndianRupee, to: '/admin/applications', color: 'text-emerald-700 bg-emerald-50' },
  ];

  const maxStatusCount = Math.max(1, ...Object.values(data.appsByStatus));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-navy-900">Dashboard Overview</h2>
          <p className="text-sm text-slate-600">Real-time operational snapshot across services, applications, jobs, and updates.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            loading={seeding}
            onClick={handleSeedCatalog}
          >
            <Database className="h-4 w-4" />
            {data.stats.totalServices === 0 ? 'Seed Default Catalog' : 'Restore Default Seed'}
          </Button>
          <Button
            variant={settings?.maintenance?.enabled ? 'primary' : 'outline'}
            size="sm"
            loading={toggling}
            onClick={toggleMaintenance}
          >
            <Power className="h-4 w-4" />
            {settings?.maintenance?.enabled ? 'Disable Maintenance Mode' : 'Enable Maintenance Mode'}
          </Button>
        </div>
      </div>

      {data.stats.totalServices === 0 && data.stats.totalJobs === 0 && (
        <Card className="p-5 border-emerald-300 bg-[#EAF6EF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-extrabold text-[#105C35]">Firestore Database Is Empty</h3>
            <p className="text-xs text-[#172B22]">
              Click <strong>Seed Default Catalog</strong> to publish all 6 Home sections, 10 categories, 18 services, 6 job alerts, 4 updates, 10 chatbot flows, and site settings with live demo images.
            </p>
          </div>
          <Button size="sm" loading={seeding} onClick={handleSeedCatalog}>
            <Database className="h-4 w-4" /> Seed Now
          </Button>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link key={k.label} to={k.to} className="block">
              <Card className="p-5 hover:border-teal-400 transition-colors h-full">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k.label}</p>
                    <p className="mt-1.5 text-2xl font-extrabold text-navy-900">{k.value}</p>
                    <p className="mt-1 text-xs text-slate-500">{k.sub}</p>
                  </div>
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${k.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { to: '/admin/home', label: 'Edit Home Page', icon: Home },
          { to: '/admin/services', label: 'Manage Services', icon: Layers },
          { to: '/admin/updates', label: 'Post Update', icon: Megaphone },
          { to: '/admin/documents', label: 'Document Library', icon: FolderOpen },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <Link
              key={q.to}
              to={q.to}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-navy-900 hover:border-teal-500 hover:bg-teal-50/40 transition-colors"
            >
              <Icon className="h-4 w-4 text-teal-600" />
              <span>{q.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Applications Breakdown */}
        <Card className="lg:col-span-5 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-navy-900">Applications by Status</h3>
            <span className="text-xs text-slate-500">{data.stats.totalApplications} total</span>
          </div>
          {Object.keys(data.appsByStatus).length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No applications submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(data.appsByStatus).map(([status, count]) => {
                const meta = APPLICATION_STATUS_META[status as keyof typeof APPLICATION_STATUS_META] || { label: status, tone: 'slate' };
                return (
                  <div key={status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-navy-900">{meta.label}</span>
                      <span className="text-slate-600">{count}</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-teal-600"
                        style={{ width: `${Math.round((count / maxStatusCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="pt-2 border-t border-slate-100 grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <p className="font-bold text-navy-900">{data.stats.publishedUpdates}</p>
              <p className="text-slate-500">Live Updates</p>
            </div>
            <div>
              <p className="font-bold text-navy-900">{data.stats.totalUsers}</p>
              <p className="text-slate-500">Total Users</p>
            </div>
            <div>
              <p className="font-bold text-navy-900">{data.stats.totalFiles}</p>
              <p className="text-slate-500">Stored Files</p>
            </div>
          </div>
        </Card>

        {/* Recent Applications */}
        <Card className="lg:col-span-7 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-navy-900">Recent Applications</h3>
            <Link to="/admin/applications" className="text-xs font-semibold text-teal-700 hover:underline">
              View All →
            </Link>
          </div>
          {data.recentApplications.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No recent applications.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2 pr-3">Customer</th>
                    <th className="py-2 pr-3">Service</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Fee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentApplications.map((app) => (
                    <tr key={app.id}>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-navy-900">{app.customerName}</p>
                        <p className="text-[11px] text-slate-500">{app.id}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">{app.serviceTitle}</td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={APPLICATION_STATUS_META[app.status].tone}>
                          {APPLICATION_STATUS_META[app.status].label}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-right font-semibold text-navy-900">{formatINR(app.feeAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* Recent Audit Activity */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-navy-900 flex items-center gap-2">
            <Users className="h-4 w-4 text-teal-600" /> Recent Admin Activity
          </h3>
          <Link to="/admin/logs" className="text-xs font-semibold text-teal-700 hover:underline">
            Full Audit Log →
          </Link>
        </div>
        <div className="divide-y divide-slate-100 text-xs">
          {data.recentLogs.map((log) => (
            <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div>
                <span className="font-bold text-navy-900">{log.actorEmail}</span>{' '}
                <span className="text-slate-600">— {log.summary}</span>
              </div>
              <span className="text-slate-400 shrink-0">{formatDateTime(log.createdAt)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
