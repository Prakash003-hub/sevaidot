import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Monitor,
  Plus,
  Rocket,
  Save,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { catalogService, cmsService, jobService, updatesService } from '../../services/apiServices';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import { HomeSectionRenderer } from '../../components/home/SectionRenderer';
import { PublicImageUploader } from '../../components/ui/FileUploader';
import {
  Badge,
  Button,
  Card,
  FieldLabel,
  Input,
  LoadingState,
  Select,
  Textarea,
} from '../../components/ui/Primitives';
import { getApiErrorMessage } from '../../lib/utils';
import type {
  HomeSection,
  HomeSectionType,
  JobPosting,
  SectionButton,
  SectionHighlightItem,
  ServiceItem,
  UpdateItem,
} from '../../types';

const SECTION_TYPES: Array<{ value: HomeSectionType; label: string }> = [
  { value: 'hero', label: 'Hero Banner' },
  { value: 'stats', label: 'KPI Stats Strip' },
  { value: 'services_grid', label: 'Featured Services Grid' },
  { value: 'promo_banner', label: 'Promotional Banner' },
  { value: 'about', label: 'About Section' },
  { value: 'why_choose_us', label: 'Why Choose Us' },
  { value: 'jobs_preview', label: 'Jobs Preview' },
  { value: 'updates_preview', label: 'Updates Preview' },
  { value: 'contact', label: 'Contact Information' },
  { value: 'custom_cta', label: 'Call-to-Action Block' },
];

const BLANK_SECTION: Partial<HomeSection> = {
  type: 'promo_banner',
  title: '',
  subtitle: '',
  badge: '',
  description: '',
  imageUrl: '',
  backgroundStyle: 'teal',
  buttons: [{ label: 'Explore Services', href: '/services', variant: 'primary' }],
  featuredServiceIds: [],
  items: [],
  enabled: true,
  status: 'draft',
};

export function AdminHomeBuilderPage() {
  const { settings } = useSite();
  const { showToast } = useToast();
  const [sections, setSections] = useState<HomeSection[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [updates, setUpdates] = useState<UpdateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<HomeSection>>(BLANK_SECTION);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile' | 'none'>('none');

  const load = async () => {
    try {
      setLoading(true);
      const [sec, srv, jb, upd] = await Promise.all([
        cmsService.getHomeSections(true),
        catalogService.getServices({ all: true }),
        jobService.getJobs({ all: true }),
        updatesService.getUpdates(true),
      ]);
      setSections(sec);
      setServices(srv);
      setJobs(jb);
      setUpdates(upd);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const draftCount = sections.filter((s) => s.status === 'draft').length;

  const startEdit = (sec: HomeSection) => {
    setEditingId(sec.id);
    setForm({
      ...sec,
      buttons: sec.buttons || [],
      items: sec.items || [],
      featuredServiceIds: sec.featuredServiceIds || [],
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(BLANK_SECTION);
  };

  const handleSave = async (statusOverride?: 'draft' | 'published') => {
    if (!form.title?.trim()) {
      showToast('Section title is required.', 'error');
      return;
    }
    try {
      setSaving(true);
      const payload = { ...form, status: statusOverride || form.status || 'draft' };
      if (editingId) {
        await cmsService.updateHomeSection(editingId, payload);
        showToast('Section updated.', 'success');
      } else {
        await cmsService.createHomeSection({ ...payload, order: sections.length + 1 });
        showToast('Section created.', 'success');
      }
      resetForm();
      await load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setSections(next);
    try {
      await cmsService.reorderHomeSections(next.map((s) => s.id));
      showToast('Section order saved.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
      await load();
    }
  };

  const handleToggleEnabled = async (sec: HomeSection) => {
    try {
      await cmsService.updateHomeSection(sec.id, { enabled: !sec.enabled });
      await load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (sec: HomeSection) => {
    if (!window.confirm(`Delete section "${sec.title}"?`)) return;
    try {
      await cmsService.deleteHomeSection(sec.id);
      if (editingId === sec.id) resetForm();
      showToast('Section deleted.', 'success');
      await load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handlePublishAll = async () => {
    try {
      const res = await cmsService.publishAllHomeDrafts();
      showToast(`Published ${res.publishedCount} draft section(s).`, 'success');
      await load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const updateButton = (idx: number, patch: Partial<SectionButton>) => {
    const list = [...(form.buttons || [])];
    list[idx] = { ...list[idx], ...patch };
    setForm({ ...form, buttons: list });
  };

  const updateItem = (idx: number, patch: Partial<SectionHighlightItem>) => {
    const list = [...(form.items || [])];
    list[idx] = { ...list[idx], ...patch };
    setForm({ ...form, items: list });
  };

  const toggleFeaturedService = (id: string) => {
    const existing = form.featuredServiceIds || [];
    setForm({
      ...form,
      featuredServiceIds: existing.includes(id)
        ? existing.filter((x) => x !== id)
        : [...existing, id],
    });
  };

  if (loading) return <LoadingState label="Loading Home Page Builder..." />;

  const previewSections = sections.filter((s) => s.enabled);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-navy-900">Home Page Builder</h2>
          <p className="text-sm text-slate-600">Create, reorder, preview desktop/mobile layouts, save drafts, and publish dynamically.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-300 bg-white p-0.5">
            {([
              { id: 'none', label: 'Editor' },
              { id: 'desktop', label: 'Desktop', icon: Monitor },
              { id: 'mobile', label: 'Mobile', icon: Smartphone },
            ] as const).map((m) => (
              <button
                key={m.id}
                onClick={() => setPreviewDevice(m.id)}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  previewDevice === m.id ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {'icon' in m && <m.icon className="h-3.5 w-3.5" />}
                {m.label}
              </button>
            ))}
          </div>
          {draftCount > 0 && (
            <Button onClick={handlePublishAll}>
              <Rocket className="h-4 w-4" /> Publish {draftCount} Draft(s)
            </Button>
          )}
        </div>
      </div>

      {previewDevice !== 'none' && (
        <Card className="p-4 bg-slate-200/80">
          <div className="text-center text-xs font-semibold text-navy-900 mb-3">
            Live {previewDevice === 'mobile' ? 'Mobile (390px)' : 'Desktop'} Preview (includes enabled drafts)
          </div>
          <div
            className={`mx-auto overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-xl ${
              previewDevice === 'mobile' ? 'max-w-[390px]' : 'w-full'
            }`}
          >
            {previewSections.map((sec) => (
              <HomeSectionRenderer
                key={sec.id}
                section={sec}
                services={services.filter((s) => s.enabled && s.status === 'published')}
                jobs={jobs.filter((j) => j.status === 'published')}
                updates={updates.filter((u) => u.status === 'published')}
                contact={settings?.contact}
                preview
                compact={previewDevice === 'mobile'}
              />
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form */}
        <Card className="lg:col-span-5 p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-navy-900">
              {editingId ? 'Edit Section' : 'Add Home Section'}
            </h3>
            {editingId && (
              <button onClick={resetForm} className="text-xs font-semibold text-teal-700 hover:underline">
                + Create New
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel label="Section Type" required />
              <Select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as HomeSectionType })}
              >
                {SECTION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel label="Theme Style" />
              <Select
                value={form.backgroundStyle || 'light'}
                onChange={(e) => setForm({ ...form, backgroundStyle: e.target.value as HomeSection['backgroundStyle'] })}
              >
                <option value="light">White</option>
                <option value="subtle">Soft Slate</option>
                <option value="navy">Deep Navy</option>
                <option value="teal">Teal Gradient</option>
              </Select>
            </div>
          </div>

          <div>
            <FieldLabel label="Section Title" required />
            <Input value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel label="Badge / Eyebrow" />
              <Input value={form.badge || ''} onChange={(e) => setForm({ ...form, badge: e.target.value })} />
            </div>
            <div>
              <FieldLabel label="Subtitle" />
              <Input value={form.subtitle || ''} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />
            </div>
          </div>
          <div>
            <FieldLabel label="Description" />
            <Textarea rows={3} value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>

          <PublicImageUploader
            label="Section Banner Image — Desktop (Optional)"
            hint="Shown on hero, promo banner, and CTA blocks. Auto-crop or upload original."
            value={form.imageUrl}
            folder="home"
            aspectPreset="banner"
            allowAspectSelect
            allowUrlInput
            onChange={(url) => setForm({ ...form, imageUrl: url })}
          />

          <PublicImageUploader
            label="Mobile Banner Image (Optional)"
            hint="Overrides desktop image on small phone screens."
            value={form.mobileImageUrl}
            folder="home"
            aspectPreset="square"
            allowAspectSelect
            allowUrlInput
            onChange={(url) => setForm({ ...form, mobileImageUrl: url })}
          />

          {/* Buttons */}
          <div className="space-y-2 border-t border-slate-200 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-navy-900">Buttons &amp; Links</span>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    buttons: [...(form.buttons || []), { label: 'Learn More', href: '/services', variant: 'primary' }],
                  })
                }
                className="text-xs font-semibold text-teal-700 inline-flex items-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" /> Add Button
              </button>
            </div>
            {(form.buttons || []).map((btn, i) => (
              <div key={i} className="grid grid-cols-12 gap-1.5 items-center">
                <Input className="col-span-4" placeholder="Label" value={btn.label} onChange={(e) => updateButton(i, { label: e.target.value })} />
                <Input className="col-span-5" placeholder="/services" value={btn.href} onChange={(e) => updateButton(i, { href: e.target.value })} />
                <Select className="col-span-2 px-1.5" value={btn.variant || 'primary'} onChange={(e) => updateButton(i, { variant: e.target.value as SectionButton['variant'] })}>
                  <option value="primary">Pri</option>
                  <option value="secondary">Sec</option>
                  <option value="outline">Out</option>
                </Select>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, buttons: (form.buttons || []).filter((_, j) => j !== i) })}
                  className="col-span-1 text-rose-600 flex justify-center"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Featured Services Picker */}
          {form.type === 'services_grid' && (
            <div className="space-y-2 border-t border-slate-200 pt-3">
              <p className="text-xs font-bold uppercase text-navy-900">Select Featured Services</p>
              <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 p-2 space-y-1 slim-scroll">
                {services.map((srv) => (
                  <label key={srv.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(form.featuredServiceIds || []).includes(srv.id)}
                      onChange={() => toggleFeaturedService(srv.id)}
                      className="accent-teal-600"
                    />
                    <span className="font-medium text-navy-900">{srv.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Highlight Items for stats / about / why_choose_us */}
          {['stats', 'about', 'why_choose_us'].includes(form.type || '') && (
            <div className="space-y-2 border-t border-slate-200 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-navy-900">Highlights / Cards</span>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      items: [
                        ...(form.items || []),
                        { id: `it_${Date.now()}`, title: 'New Point', description: 'Details...', metric: '' },
                      ],
                    })
                  }
                  className="text-xs font-semibold text-teal-700 inline-flex items-center gap-1"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Item
                </button>
              </div>
              {(form.items || []).map((item, idx) => (
                <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                  <div className="flex gap-2">
                    <Input placeholder="Title" value={item.title} onChange={(e) => updateItem(idx, { title: e.target.value })} />
                    {form.type === 'stats' && (
                      <Input className="w-28" placeholder="Metric" value={item.metric || ''} onChange={(e) => updateItem(idx, { metric: e.target.value })} />
                    )}
                    <button type="button" onClick={() => setForm({ ...form, items: (form.items || []).filter((_, j) => j !== idx) })} className="text-rose-600 px-1">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <Input placeholder="Description" value={item.description} onChange={(e) => updateItem(idx, { description: e.target.value })} />
                </div>
              ))}
            </div>
          )}

          <label className="flex items-center gap-2 text-xs font-semibold text-navy-900 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.enabled !== false}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
              className="accent-teal-600"
            />
            Section Enabled (Visible when published)
          </label>

          <div className="grid grid-cols-2 gap-2 pt-2">
            <Button type="button" variant="outline" loading={saving} onClick={() => handleSave('draft')}>
              <Save className="h-4 w-4" /> Save Draft
            </Button>
            <Button type="button" loading={saving} onClick={() => handleSave('published')}>
              <Rocket className="h-4 w-4" /> Publish
            </Button>
          </div>
        </Card>

        {/* Sections List */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600">
              Configured Home Sections ({sections.length})
            </h3>
            <span className="text-xs text-slate-500">Use arrows to reorder sections</span>
          </div>

          {sections.map((sec, idx) => (
            <Card key={sec.id} className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${!sec.enabled ? 'opacity-65 bg-slate-50' : ''}`}>
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {sec.imageUrl || sec.mobileImageUrl ? (
                  <img
                    src={sec.imageUrl || sec.mobileImageUrl}
                    alt={sec.title}
                    className="h-12 w-12 rounded-xl border border-slate-200 object-cover shrink-0 bg-slate-100"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-[10px] font-bold text-slate-400">
                    No Img
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge tone="navy">{sec.type}</Badge>
                    <Badge tone={sec.status === 'published' ? 'emerald' : 'amber'}>{sec.status}</Badge>
                    {sec.mobileImageUrl && <Badge tone="teal">Mobile Img</Badge>}
                    {!sec.enabled && <Badge tone="slate">Disabled</Badge>}
                  </div>
                  <h4 className="text-base font-bold text-navy-900 truncate">{sec.title}</h4>
                  <p className="text-xs text-slate-500 line-clamp-1">{sec.description || sec.subtitle || '—'}</p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => handleMove(idx, -1)} className="rounded-lg p-2 hover:bg-slate-100" title="Move up"><ArrowUp className="h-4 w-4" /></button>
                <button onClick={() => handleMove(idx, 1)} className="rounded-lg p-2 hover:bg-slate-100" title="Move down"><ArrowDown className="h-4 w-4" /></button>
                <button onClick={() => handleToggleEnabled(sec)} className="rounded-lg p-2 hover:bg-slate-100" title={sec.enabled ? 'Disable' : 'Enable'}>
                  {sec.enabled ? <Eye className="h-4 w-4 text-teal-700" /> : <EyeOff className="h-4 w-4 text-slate-400" />}
                </button>
                <Button size="sm" variant="outline" onClick={() => startEdit(sec)}>Edit</Button>
                <button onClick={() => handleDelete(sec)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50" title="Delete"><Trash2 className="h-4 w-4" /></button>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
