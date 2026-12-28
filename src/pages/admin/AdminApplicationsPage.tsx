import { useEffect, useState } from 'react';
import { ExternalLink, FileText, Trash2 } from 'lucide-react';
import { applicationService } from '../../services/apiServices';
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
import {
  Badge,
  Button,
  Card,
  FieldLabel,
  Input,
  LoadingState,
  Modal,
  Select,
  Textarea,
} from '../../components/ui/Primitives';
import type { ApplicationStatus, PaymentStatus, ServiceApplication } from '../../types';

export function AdminApplicationsPage() {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<ServiceApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [query, setQuery] = useState('');

  const [selected, setSelected] = useState<ServiceApplication | null>(null);
  const [status, setStatus] = useState<ApplicationStatus>('submitted');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('unpaid');
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [adminNotes, setAdminNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      setItems(await applicationService.getApplications(filterStatus || undefined));
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filterStatus]);

  const openApp = (app: ServiceApplication) => {
    setSelected(app);
    setStatus(app.status);
    setPaymentStatus(app.paymentStatus);
    setPaymentRef(app.paymentRef || '');
    setPaymentMethod(app.paymentMethod || 'UPI');
    setAdminNotes(app.adminNotes || '');
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      setSaving(true);
      await applicationService.updateApplication(selected.id, {
        status,
        paymentStatus,
        paymentRef,
        paymentMethod,
        adminNotes,
      });
      showToast('Application updated & customer notified.', 'success');
      setSelected(null);
      await load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const filtered = items.filter((a) =>
    `${a.id} ${a.customerName} ${a.customerEmail} ${a.serviceTitle}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  if (loading) return <LoadingState label="Loading applications..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-navy-900">Application Management</h2>
          <p className="text-sm text-slate-600">Review customer submissions, verify private documents, update statuses &amp; payment info.</p>
        </div>
        <div className="flex gap-2">
          <Input
            className="w-56"
            placeholder="Search name, ref, service..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Select className="w-44" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">All Statuses</option>
            {Object.entries(APPLICATION_STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </Select>
        </div>
      </div>

      <Card className="overflow-x-auto">
        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No applications found.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3">Ref &amp; Customer</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Docs</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-bold text-navy-900">{app.customerName}</p>
                    <p className="text-[11px] font-mono text-slate-500">{app.id}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{app.serviceTitle}</p>
                    {app.selectedOption && <p className="text-[11px] text-slate-500">{app.selectedOption}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={APPLICATION_STATUS_META[app.status].tone}>
                      {APPLICATION_STATUS_META[app.status].label}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-navy-900">{formatINR(app.feeAmount)}</p>
                    <Badge tone={PAYMENT_STATUS_META[app.paymentStatus].tone}>
                      {PAYMENT_STATUS_META[app.paymentStatus].label}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{app.documents?.length || 0}</td>
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{formatDateTime(app.createdAt)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <Button size="sm" variant="outline" onClick={() => openApp(app)}>Manage</Button>
                      {isAdmin && (
                        <button
                          onClick={async () => {
                            if (!window.confirm(`Delete application ${app.id}?`)) return;
                            await applicationService.deleteApplication(app.id);
                            await load();
                          }}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Modal
        open={Boolean(selected)}
        title={selected ? `${selected.serviceTitle} (${selected.id})` : ''}
        subtitle={selected ? `${selected.customerName} · ${selected.customerEmail}` : ''}
        onClose={() => setSelected(null)}
        size="xl"
      >
        {selected && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-5">
              <div>
                <h4 className="text-sm font-bold text-navy-900 mb-2">Submitted Form Data</h4>
                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                  {Object.entries(selected.formData || {}).map(([k, v]) => (
                    <div key={k} className="grid grid-cols-3 gap-2 px-3 py-2">
                      <span className="font-semibold text-slate-600 capitalize">{k}</span>
                      <span className="col-span-2 text-navy-900 break-words">{String(v)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-bold text-navy-900 mb-2">Private Uploaded Documents ({selected.documents?.length || 0})</h4>
                {(selected.documents || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No documents uploaded.</p>
                ) : (
                  <div className="space-y-1.5">
                    {selected.documents.map((doc) => (
                      <a
                        key={doc.id}
                        href={getAuthorizedFileUrl(doc.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs hover:border-teal-500"
                      >
                        <span className="flex items-center gap-2 font-medium text-navy-900">
                          <FileText className="h-4 w-4 text-teal-600" /> {doc.label} ({doc.fileName})
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <form onSubmit={handleUpdate} className="lg:col-span-5 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 h-fit">
              <h4 className="text-sm font-bold text-navy-900">Update Status &amp; Payment</h4>
              <div>
                <FieldLabel label="Application Status" />
                <Select value={status} onChange={(e) => setStatus(e.target.value as ApplicationStatus)}>
                  {Object.entries(APPLICATION_STATUS_META).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel label="Payment Status" />
                <Select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}>
                  {Object.entries(PAYMENT_STATUS_META).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel label="Payment Method" />
                <Input value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} />
              </div>
              <div>
                <FieldLabel label="Payment Reference / UTR" />
                <Input value={paymentRef} onChange={(e) => setPaymentRef(e.target.value)} />
              </div>
              <div>
                <FieldLabel label="Admin Notes (visible to customer)" />
                <Textarea rows={3} value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" loading={saving}>Save &amp; Notify Customer</Button>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
