import { useEffect, useState } from 'react';
import { adminService, type AdminUserItem } from '../../services/apiServices';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate, getApiErrorMessage } from '../../lib/utils';
import { Badge, Card, Input, LoadingState, Select } from '../../components/ui/Primitives';
import type { UserRole } from '../../types';

export function AdminCustomersPage() {
  const { user: currentUser, isAdmin } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      setUsers(await adminService.getUsers());
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = users.filter((u) =>
    `${u.displayName} ${u.email} ${u.phone || ''} ${u.role}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  if (loading) return <LoadingState label="Loading customer accounts..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-navy-900">Customer &amp; User Management</h2>
          <p className="text-sm text-slate-600">Inspect registered citizens, application counts, and manage role-based permissions.</p>
        </div>
        <Input
          className="sm:w-72"
          placeholder="Search name, email, phone..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Service Apps</th>
              <th className="px-4 py-3">Job Apps</th>
              <th className="px-4 py-3">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((u) => (
              <tr key={u.uid} className="hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <p className="font-bold text-navy-900">{u.displayName}</p>
                  <p className="text-xs text-slate-500">{u.email}</p>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">{u.phone || '—'}</td>
                <td className="px-4 py-3">
                  {isAdmin && u.uid !== currentUser?.uid ? (
                    <Select
                      className="py-1 text-xs w-32"
                      value={u.role}
                      onChange={async (e) => {
                        try {
                          await adminService.updateUserRole(u.uid, e.target.value as UserRole);
                          showToast(`Updated ${u.email} role to ${e.target.value}.`, 'success');
                          await load();
                        } catch (err) {
                          showToast(getApiErrorMessage(err), 'error');
                        }
                      }}
                    >
                      <option value="customer">customer</option>
                      <option value="staff">staff</option>
                      <option value="admin">admin</option>
                    </Select>
                  ) : (
                    <Badge tone={u.role === 'admin' ? 'navy' : u.role === 'staff' ? 'teal' : 'slate'}>
                      {u.role}
                    </Badge>
                  )}
                </td>
                <td className="px-4 py-3 text-center font-semibold text-navy-900">{u.applicationsCount}</td>
                <td className="px-4 py-3 text-center font-semibold text-navy-900">{u.jobApplicationsCount}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{formatDate(u.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
