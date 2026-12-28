import { useEffect, useState } from 'react';
import { Star, Trash2 } from 'lucide-react';
import { updatesService } from '../../services/apiServices';
import { useToast } from '../../context/ToastContext';
import { PublicImageUploader } from '../../components/ui/FileUploader';
import { RichContentEditor } from '../../components/ui/RichContentEditor';
import { Badge, Button, Card, FieldLabel, Input, LoadingState, Select } from '../../components/ui/Primitives';
import { formatDate, getApiErrorMessage } from '../../lib/utils';
import type { UpdateItem } from '../../types';

const EMPTY_UPDATE: Partial<UpdateItem> = {
  title: '',
  description: '',
  category: 'Announcement',
  imageUrl: '',
  publishDate: new Date().toISOString().slice(0, 10),
  expiryDate: '',
  status: 'published',
  featured: false,
  showAsPopup: false,
  actionLabel: '',
  actionUrl: '',
};

export function AdminUpdatesPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<UpdateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<UpdateItem>>(EMPTY_UPDATE);

  const load = async () => {
    try {
      setLoading(true);
      setItems(await updatesService.getUpdates(true));
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title?.trim()) return showToast('Title is required.', 'error');
    try {
      setSaving(true);
      if (editingId) {
        await updatesService.updateUpdate(editingId, form);
        showToast('Update saved.', 'success');
      } else {
        await updatesService.createUpdate(form);
        showToast('Update created.', 'success');
      }
      setEditingId(null);
      setForm(EMPTY_UPDATE);
      await load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading announcements..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-navy-900">Updates &amp; Announcements</h2>
        <p className="text-sm text-slate-600">Publish public notices, schedule expiry dates, feature updates, or trigger a front popup.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-5 p-5 h-fit">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-navy-900">{editingId ? 'Edit Update' : 'Create Announcement'}</h3>
            {editingId && (
              <button onClick={() => { setEditingId(null); setForm(EMPTY_UPDATE); }} className="text-xs font-semibold text-teal-700">
                + New
              </button>
            )}
          </div>
          <form onSubmit={handleSave} className="space-y-3">
            <div>
              <FieldLabel label="Title" required />
              <Input required value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel label="Category" />
                <Input value={form.category || ''} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </div>
              <div>
                <FieldLabel label="Status" />
                <Select value={form.status || 'draft'} onChange={(e) => setForm({ ...form, status: e.target.value as 'draft' | 'published' })}>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel label="Publish Date" />
                <Input type="date" value={form.publishDate || ''} onChange={(e) => setForm({ ...form, publishDate: e.target.value })} />
              </div>
              <div>
                <FieldLabel label="Expiry Date (Optional)" />
                <Input type="date" value={form.expiryDate || ''} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} />
              </div>
            </div>
            <RichContentEditor
              label="Description / Info Details (Word-like Markdown Formatting)"
              value={form.description || ''}
              onChange={(val) => setForm({ ...form, description: val })}
              preset="update"
              titleHint={form.title}
              rows={7}
            />
            <PublicImageUploader
              label="Info / Announcement Image"
              hint="Defaults to 1:1 Square to match Info cards, or pick 16:9 / 1.91:1 / Original."
              value={form.imageUrl}
              folder="updates"
              aspectPreset="square"
              allowAspectSelect
              allowUrlInput
              onChange={(url) => setForm({ ...form, imageUrl: url })}
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel label="Action Button Label" />
                <Input value={form.actionLabel || ''} onChange={(e) => setForm({ ...form, actionLabel: e.target.value })} />
              </div>
              <div>
                <FieldLabel label="Action Link URL" />
                <Input value={form.actionUrl || ''} onChange={(e) => setForm({ ...form, actionUrl: e.target.value })} placeholder="/services" />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={Boolean(form.featured)} onChange={(e) => setForm({ ...form, featured: e.target.checked })} className="accent-teal-600" />
                Featured Update
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={Boolean(form.showAsPopup)} onChange={(e) => setForm({ ...form, showAsPopup: e.target.checked })} className="accent-teal-600" />
                Show as Front Popup
              </label>
            </div>
            <Button type="submit" className="w-full" loading={saving}>
              {editingId ? 'Save Changes' : 'Create Update'}
            </Button>
          </form>
        </Card>

        <div className="xl:col-span-7 space-y-3">
          {items.map((u) => (
            <Card key={u.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {u.imageUrl ? (
                    <img
                      src={u.imageUrl}
                      alt={u.title}
                      className="h-14 w-14 rounded-xl border border-slate-200 object-cover shrink-0 bg-slate-50"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-[10px] font-bold text-slate-400">
                      No Img
                    </div>
                  )}
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge tone="navy">{u.category}</Badge>
                      <Badge tone={u.status === 'published' ? 'emerald' : 'amber'}>{u.status}</Badge>
                      {u.featured && <Badge tone="teal"><Star className="h-3 w-3" /> Featured</Badge>}
                      {u.showAsPopup && <Badge tone="blue">Popup</Badge>}
                    </div>
                    <h4 className="font-bold text-navy-900">{u.title}</h4>
                    <p className="text-xs text-slate-600 line-clamp-2">{u.description}</p>
                    <p className="text-[11px] text-slate-500">
                      Publish: {formatDate(u.publishDate)} {u.expiryDate ? `· Expires: ${formatDate(u.expiryDate)}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button size="sm" variant="outline" onClick={() => { setEditingId(u.id); setForm(u); }}>Edit</Button>
                  <button
                    onClick={async () => {
                      if (!window.confirm(`Delete "${u.title}"?`)) return;
                      await updatesService.deleteUpdate(u.id);
                      await load();
                    }}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
