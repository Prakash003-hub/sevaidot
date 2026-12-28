import { useEffect, useState } from 'react';
import { ExternalLink, FileText, Lock, Trash2, Globe } from 'lucide-react';
import { uploadService, type StoredFileRecord } from '../../services/apiServices';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getAuthorizedFileUrl } from '../../lib/api';
import { formatBytes, formatDateTime, getApiErrorMessage } from '../../lib/utils';
import { Badge, Card, EmptyState, LoadingState } from '../../components/ui/Primitives';

export function AdminDocumentsPage() {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const [files, setFiles] = useState<StoredFileRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'private' | 'public'>('all');

  const load = async () => {
    try {
      setLoading(true);
      setFiles(await uploadService.listAdminFiles());
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = files.filter((f) => filter === 'all' || f.visibility === filter);

  if (loading) return <LoadingState label="Loading document library..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-navy-900">Document &amp; Asset Management</h2>
          <p className="text-sm text-slate-600">Private customer documents are protected by backend token authorization; CMS images live under public storage.</p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-300 bg-white p-0.5">
          {(['all', 'private', 'public'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize ${filter === f ? 'bg-navy-900 text-white' : 'text-slate-600'}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No uploaded files yet"
          description="Upload banner images in Home Builder / Services / Jobs or submit a customer application with documents to see them listed here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((f) => {
            const isImg = f.contentType.startsWith('image/');
            const href = getAuthorizedFileUrl(f.url);
            return (
              <Card key={f.id} className="overflow-hidden flex flex-col">
                {isImg && f.visibility === 'public' ? (
                  <img src={f.url} alt={f.originalName} className="h-36 w-full object-cover bg-slate-100" />
                ) : (
                  <div className="h-28 bg-navy-50 flex items-center justify-center text-navy-700">
                    <FileText className="h-10 w-10 text-teal-600" />
                  </div>
                )}
                <div className="p-4 flex-1 flex flex-col space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={f.visibility === 'private' ? 'rose' : 'teal'}>
                      {f.visibility === 'private' ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
                      {f.visibility === 'private' ? 'Private Doc' : f.folder || 'Public'}
                    </Badge>
                    <span className="text-[11px] text-slate-500">{formatBytes(f.size)}</span>
                  </div>
                  <p className="text-sm font-bold text-navy-900 truncate">{f.originalName}</p>
                  <p className="text-[11px] text-slate-500">By {f.ownerEmail} · {formatDateTime(f.createdAt)}</p>
                  <div className="mt-auto pt-2 border-t border-slate-100 flex items-center justify-between">
                    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline">
                      Open <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    {isAdmin && (
                      <button
                        onClick={async () => {
                          if (!window.confirm(`Delete file "${f.originalName}"?`)) return;
                          await uploadService.deleteAdminFile(f.id);
                          showToast('File deleted.', 'success');
                          await load();
                        }}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
