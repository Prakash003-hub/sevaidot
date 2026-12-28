import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BriefcaseBusiness, CheckCheck, ClipboardList, ExternalLink, FileText, User } from 'lucide-react';
import { applicationService, authService, jobService } from '../../services/apiServices';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getAuthorizedFileUrl } from '../../lib/api';
import {
  APPLICATION_STATUS_META,
  PAYMENT_STATUS_META,
  formatDateTime,
  formatINR,
  getApiErrorMessage,
} from '../../lib/utils';
import { PrivateDocUploader } from '../../components/ui/FileUploader';
import { Badge, Button, Card, EmptyState, FieldLabel, Input, LoadingState, Modal } from '../../components/ui/Primitives';
import type { AppNotification, JobApplication, ServiceApplication, UploadedDocument } from '../../types';

export function CustomerDashboardPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState<'applications' | 'jobs' | 'notifications' | 'profile'>('applications');
  const [applications, setApplications] = useState<ServiceApplication[]>([]);
  const [jobApps, setJobApps] = useState<JobApplication[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedApp, setSelectedApp] = useState<ServiceApplication | null>(null);
  const [extraDocLabel, setExtraDocLabel] = useState('Additional Document');

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadAll = async () => {
    try {
      setLoading(true);
      const [apps, jApps, notifs] = await Promise.all([
        applicationService.getApplications(),
        jobService.getJobApplications(),
        applicationService.getNotifications(),
      ]);
      setApplications(apps);
      setJobApps(jApps);
      setNotifications(notifs);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkAllRead = async () => {
    await applicationService.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    showToast('All notifications marked read.', 'success');
  };

  const handleUploadExtraDoc = async (doc: UploadedDocument) => {
    if (!selectedApp) return;
    try {
      const updatedDocs = [...(selectedApp.documents || []), doc];
      const updated = await applicationService.updateApplicationDocuments(selectedApp.id, updatedDocs);
      setSelectedApp(updated);
      setApplications((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      showToast('Document uploaded and attached to your application!', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      await authService.updateProfile({ displayName, phone, address });
      await refreshUser();
      showToast('Profile updated.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="pb-16">
      <div className="bg-gradient-to-r from-[#0f7a49] to-[#128c55] text-white py-10 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Badge tone="teal">Customer Portal</Badge>
            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold">Welcome, {user?.displayName}</h1>
            <p className="text-sm text-slate-300">{user?.email}</p>
          </div>
          <Link to="/services">
            <Button>Apply for New Service</Button>
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'applications', label: `Service Applications (${applications.length})`, icon: ClipboardList },
            { id: 'jobs', label: `Job Applications (${jobApps.length})`, icon: BriefcaseBusiness },
            { id: 'notifications', label: `Notifications${unreadCount ? ` (${unreadCount})` : ''}`, icon: Bell },
            { id: 'profile', label: 'My Profile', icon: User },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                tab === id
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-navy-900 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingState />
        ) : tab === 'applications' ? (
          applications.length === 0 ? (
            <EmptyState
              title="No service applications yet"
              description="Browse our service catalog or chat with the assistant to submit your first application."
              action={<Link to="/services"><Button>Browse Services</Button></Link>}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {applications.map((app) => {
                const st = APPLICATION_STATUS_META[app.status];
                const pm = PAYMENT_STATUS_META[app.paymentStatus];
                return (
                  <Card key={app.id} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-mono text-slate-500">{app.id}</p>
                        <h3 className="text-base font-bold text-navy-900">{app.serviceTitle}</h3>
                        {app.selectedOption && <p className="text-xs text-slate-500">{app.selectedOption}</p>}
                      </div>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span>Fee: <strong className="text-navy-900">{formatINR(app.feeAmount)}</strong></span>
                      <Badge tone={pm.tone}>{pm.label}</Badge>
                      <span>Docs: {app.documents?.length || 0}</span>
                    </div>
                    {app.adminNotes && (
                      <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                        <strong>Desk Note:</strong> {app.adminNotes}
                      </p>
                    )}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                      <span className="text-slate-500">{formatDateTime(app.createdAt)}</span>
                      <Button size="sm" variant="outline" onClick={() => setSelectedApp(app)}>
                        Track &amp; Documents
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )
        ) : tab === 'jobs' ? (
          jobApps.length === 0 ? (
            <EmptyState title="No job applications submitted yet" action={<Link to="/jobs"><Button>Browse Jobs</Button></Link>} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {jobApps.map((ja) => (
                <Card key={ja.id} className="p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-navy-900">{ja.jobTitle}</h3>
                      <p className="text-xs font-medium text-teal-700">{ja.companyName}</p>
                    </div>
                    <Badge tone="blue">{ja.status}</Badge>
                  </div>
                  <p className="text-xs text-slate-600">Qualification: {ja.qualification}</p>
                  <p className="text-xs text-slate-500">Submitted: {formatDateTime(ja.createdAt)}</p>
                </Card>
              ))}
            </div>
          )
        ) : tab === 'notifications' ? (
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-navy-900">Notifications</h2>
              {unreadCount > 0 && (
                <Button size="sm" variant="secondary" onClick={handleMarkAllRead}>
                  <CheckCheck className="h-4 w-4" /> Mark All Read
                </Button>
              )}
            </div>
            {notifications.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No notifications yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`py-3.5 px-3 rounded-xl flex items-start justify-between gap-3 ${!n.read ? 'bg-teal-50/50' : ''}`}
                  >
                    <div>
                      <p className="text-sm font-bold text-navy-900">{n.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                      <p className="text-[11px] text-slate-400 mt-1">{formatDateTime(n.createdAt)}</p>
                    </div>
                    {!n.read && (
                      <button
                        onClick={async () => {
                          await applicationService.markNotificationRead(n.id);
                          setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
                        }}
                        className="text-xs font-semibold text-teal-700 hover:underline shrink-0"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        ) : (
          <Card className="max-w-xl p-6">
            <h2 className="text-lg font-bold text-navy-900 mb-4">Profile Details</h2>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <FieldLabel label="Full Name" required />
                <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
              </div>
              <div>
                <FieldLabel label="Phone" />
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div>
                <FieldLabel label="Address" />
                <Input value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>
              <Button type="submit" loading={savingProfile}>Save Profile</Button>
            </form>
          </Card>
        )}
      </div>

      {/* Track Application Modal */}
      <Modal
        open={Boolean(selectedApp)}
        title={selectedApp?.serviceTitle || 'Application Details'}
        subtitle={selectedApp ? `Reference: ${selectedApp.id}` : ''}
        onClose={() => setSelectedApp(null)}
        size="lg"
      >
        {selectedApp && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone={APPLICATION_STATUS_META[selectedApp.status].tone}>
                Status: {APPLICATION_STATUS_META[selectedApp.status].label}
              </Badge>
              <Badge tone={PAYMENT_STATUS_META[selectedApp.paymentStatus].tone}>
                Payment: {PAYMENT_STATUS_META[selectedApp.paymentStatus].label} ({formatINR(selectedApp.feeAmount)})
              </Badge>
              {selectedApp.paymentRef && (
                <span className="text-xs font-mono text-slate-600">Ref: {selectedApp.paymentRef}</span>
              )}
            </div>

            <div>
              <h4 className="text-sm font-bold text-navy-900 mb-3">Status Timeline</h4>
              <ol className="space-y-3 border-l-2 border-teal-200 pl-4">
                {(selectedApp.statusHistory || []).map((h, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-teal-600" />
                    <p className="text-sm font-bold text-navy-900 capitalize">{h.status.replace(/_/g, ' ')}</p>
                    {h.note && <p className="text-xs text-slate-600">{h.note}</p>}
                    <p className="text-[11px] text-slate-400">{formatDateTime(h.at)}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="space-y-2">
              <h4 className="text-sm font-bold text-navy-900">Uploaded Documents ({selectedApp.documents?.length || 0})</h4>
              {(selectedApp.documents || []).length > 0 ? (
                <div className="space-y-1.5">
                  {selectedApp.documents.map((doc) => (
                    <a
                      key={doc.id}
                      href={getAuthorizedFileUrl(doc.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs hover:border-teal-500"
                    >
                      <span className="flex items-center gap-2 font-medium text-navy-900">
                        <FileText className="h-4 w-4 text-teal-600" />
                        {doc.label} — {doc.fileName}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No documents attached yet.</p>
              )}

              {['submitted', 'documents_required'].includes(selectedApp.status) && (
                <div className="pt-3 space-y-2">
                  <FieldLabel label="Upload Additional Document" />
                  <Input
                    value={extraDocLabel}
                    onChange={(e) => setExtraDocLabel(e.target.value)}
                    placeholder="Label (e.g. Signature Scan)"
                  />
                  <PrivateDocUploader
                    label={extraDocLabel || 'Document'}
                    onUploaded={handleUploadExtraDoc}
                    onRemove={() => {}}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
