import { useEffect, useState } from 'react';
import { adminService } from '../../services/apiServices';
import { useToast } from '../../context/ToastContext';
import { formatDateTime, getApiErrorMessage } from '../../lib/utils';
import { Badge, Card, Input, LoadingState, Select } from '../../components/ui/Primitives';
import type { AdminLog } from '../../types';

export function AdminLogsPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [entityType, setEntityType] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      setLogs(await adminService.getLogs({ q: q || undefined, entityType: entityType || undefined }));
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(load, 200);
    return () => window.clearTimeout(t);
  }, [q, entityType]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-navy-900">Admin Activity Audit Logs</h2>
          <p className="text-sm text-slate-600">Immutable server-side record of every CMS, role, file, and application mutation.</p>
        </div>
        <div className="flex gap-2">
          <Input className="w-56" placeholder="Search logs..." value={q} onChange={(e) => setQ(e.target.value)} />
          <Select className="w-44" value={entityType} onChange={(e) => setEntityType(e.target.value)}>
            <option value="">All Collections</option>
            <option value="homeSections">homeSections</option>
            <option value="navigation">navigation</option>
            <option value="serviceCategories">serviceCategories</option>
            <option value="services">services</option>
            <option value="jobs">jobs</option>
            <option value="updates">updates</option>
            <option value="applications">applications</option>
            <option value="users">users</option>
            <option value="settings">settings</option>
            <option value="files">files</option>
          </Select>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading audit log..." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Collection</th>
                <th className="px-4 py-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-navy-900">{log.actorEmail}</td>
                  <td className="px-4 py-3"><Badge tone="teal">{log.action}</Badge></td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-600">{log.entityType}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
