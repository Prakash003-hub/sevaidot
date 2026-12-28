import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Plus, Share2, Trash2 } from 'lucide-react';
import { catalogService } from '../../services/apiServices';
import { useToast } from '../../context/ToastContext';
import { FormFieldBuilder, RequiredDocsBuilder } from '../../components/forms/FormFieldBuilder';
import { PublicImageUploader } from '../../components/ui/FileUploader';
import { RichContentEditor } from '../../components/ui/RichContentEditor';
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
import {
  COMMON_DOCUMENT_PRESETS,
  STANDARD_FORM_FIELD_CATALOG,
  type ServiceCategory,
  type ServiceItem,
} from '../../types';
import { buildWhatsAppShareUrl, formatINR, getApiErrorMessage } from '../../lib/utils';

const EMPTY_SERVICE: Partial<ServiceItem> = {
  title: '',
  titleTa: '',
  categoryId: '',
  description: '',
  imageUrl: '',
  ogImageUrl: '',
  fee: 100,
  processingTime: '5 – 7 Working Days',
  eligibility: [],
  instructions: [],
  standardFields: ['fullName', 'dob', 'gender', 'phone', 'aadhaarNumber', 'address'],
  customFields: [],
  requiredDocs: [],
  chatbotOptions: [],
  chatbotKeywords: [],
  comingSoon: false,
  featured: false,
  enabled: true,
  status: 'published',
};

export function AdminServicesPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'services' | 'categories'>('services');
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Service Form
  const [editingSrvId, setEditingSrvId] = useState<string | null>(null);
  const [srvForm, setSrvForm] = useState<Partial<ServiceItem>>(EMPTY_SERVICE);
  const [eligibilityText, setEligibilityText] = useState('');
  const [instructionsText, setInstructionsText] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [ogAspect, setOgAspect] = useState<'landscape' | 'square'>('landscape');

  // Category Form
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catForm, setCatForm] = useState<Partial<ServiceCategory>>({
    name: '',
    nameTa: '',
    description: '',
    icon: 'FileCheck2',
    color: '#0d9488',
    enabled: true,
  });

  const load = async () => {
    try {
      setLoading(true);
      const [cats, srvs] = await Promise.all([
        catalogService.getCategories(true),
        catalogService.getServices({ all: true }),
      ]);
      setCategories(cats);
      setServices(srvs);
      if (!srvForm.categoryId && cats[0]) {
        setSrvForm((p) => ({ ...p, categoryId: cats[0].id }));
      }
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const editService = (srv: ServiceItem) => {
    setEditingSrvId(srv.id);
    setSrvForm({ ...srv });
    setEligibilityText((srv.eligibility || []).join('\n'));
    setInstructionsText((srv.instructions || []).join('\n'));
    setKeywordsText((srv.chatbotKeywords || []).join(', '));
  };

  const resetServiceForm = () => {
    setEditingSrvId(null);
    setSrvForm({ ...EMPTY_SERVICE, categoryId: categories[0]?.id || '' });
    setEligibilityText('');
    setInstructionsText('');
    setKeywordsText('');
  };

  const saveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!srvForm.title?.trim() || !srvForm.categoryId) {
      showToast('Title and category are required.', 'error');
      return;
    }
    try {
      setSaving(true);
      const payload: Partial<ServiceItem> = {
        ...srvForm,
        eligibility: eligibilityText.split('\n').map((s) => s.trim()).filter(Boolean),
        instructions: instructionsText.split('\n').map((s) => s.trim()).filter(Boolean),
        chatbotKeywords: keywordsText.split(',').map((s) => s.trim()).filter(Boolean),
      };
      if (editingSrvId) {
        await catalogService.updateService(editingSrvId, payload);
        showToast('Service updated.', 'success');
      } else {
        await catalogService.createService(payload);
        showToast('Service created.', 'success');
      }
      resetServiceForm();
      await load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleStandardField = (name: string) => {
    const curr = srvForm.standardFields || [];
    setSrvForm({
      ...srvForm,
      standardFields: curr.includes(name) ? curr.filter((x) => x !== name) : [...curr, name],
    });
  };

  const togglePresetDoc = (preset: (typeof COMMON_DOCUMENT_PRESETS)[number]) => {
    const curr = srvForm.requiredDocs || [];
    const exists = curr.some((d) => d.id === preset.id);
    setSrvForm({
      ...srvForm,
      requiredDocs: exists ? curr.filter((d) => d.id !== preset.id) : [...curr, { ...preset }],
    });
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catForm.name?.trim()) return showToast('Category name is required.', 'error');
    try {
      setSaving(true);
      if (editingCatId) {
        await catalogService.updateCategory(editingCatId, catForm);
        showToast('Category updated.', 'success');
      } else {
        await catalogService.createCategory(catForm);
        showToast('Category created.', 'success');
      }
      setEditingCatId(null);
      setCatForm({ name: '', nameTa: '', description: '', icon: 'FileCheck2', color: '#0d9488', enabled: true });
      await load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading services catalog..." />;

  const filteredServices = services.filter((s) =>
    `${s.title} ${s.titleTa || ''} ${s.description}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-navy-900">Services &amp; Dynamic Form Builder</h2>
          <p className="text-sm text-slate-600">Changes here automatically update the public Services catalogue AND the live Chatbot.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/flows"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#128c55] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0f7a49]"
          >
            Chatbot Flow Builder →
          </Link>
          <div className="inline-flex rounded-xl border border-slate-300 bg-white p-0.5">
          <button
            onClick={() => setTab('services')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${tab === 'services' ? 'bg-navy-900 text-white' : 'text-slate-600'}`}
          >
            Services ({services.length})
          </button>
          <button
            onClick={() => setTab('categories')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${tab === 'categories' ? 'bg-navy-900 text-white' : 'text-slate-600'}`}
          >
            Categories ({categories.length})
          </button>
          </div>
        </div>
      </div>

      {tab === 'categories' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5 p-5 h-fit">
            <h3 className="text-base font-bold text-navy-900 mb-4">
              {editingCatId ? 'Edit Category' : 'Add Service Category'}
            </h3>
            <form onSubmit={saveCategory} className="space-y-3">
              <div>
                <FieldLabel label="Category Name (English)" required />
                <Input required value={catForm.name || ''} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
              </div>
              <div>
                <FieldLabel label="Category Name (Tamil)" />
                <Input value={catForm.nameTa || ''} onChange={(e) => setCatForm({ ...catForm, nameTa: e.target.value })} />
              </div>
              <div>
                <FieldLabel label="Description" />
                <Textarea rows={2} value={catForm.description || ''} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input type="checkbox" checked={catForm.enabled !== false} onChange={(e) => setCatForm({ ...catForm, enabled: e.target.checked })} className="accent-teal-600" />
                Enabled (Visible on website &amp; chatbot)
              </label>
              <div className="flex gap-2">
                <Button type="submit" loading={saving}>{editingCatId ? 'Update' : 'Create Category'}</Button>
                {editingCatId && <Button type="button" variant="outline" onClick={() => { setEditingCatId(null); setCatForm({ name: '', nameTa: '', description: '', enabled: true }); }}>Cancel</Button>}
              </div>
            </form>
          </Card>

          <div className="lg:col-span-7 space-y-2.5">
            {categories.map((cat) => (
              <Card key={cat.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-navy-900">{cat.name}</h4>
                    <Badge tone={cat.enabled ? 'emerald' : 'slate'}>{cat.enabled ? 'Enabled' : 'Hidden'}</Badge>
                  </div>
                  {cat.nameTa && <p className="text-xs text-teal-700 font-medium">{cat.nameTa}</p>}
                  <p className="text-xs text-slate-500">{services.filter((s) => s.categoryId === cat.id).length} service(s)</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => { setEditingCatId(cat.id); setCatForm(cat); }}>Edit</Button>
                  <button
                    onClick={async () => {
                      if (!window.confirm(`Delete category "${cat.name}"?`)) return;
                      await catalogService.deleteCategory(cat.id);
                      await load();
                    }}
                    className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Dynamic Service Builder Form */}
          <Card className="xl:col-span-6 p-5 h-fit border-t-4 border-t-[#128c55]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {editingSrvId ? 'Edit Service Form Template' : 'Google Forms Style Builder'}
                </h3>
                <p className="text-xs text-slate-500">Configure custom inputs, images, OG share preview, fee &amp; documents.</p>
              </div>
              {editingSrvId && (
                <button onClick={resetServiceForm} className="text-xs font-semibold text-[#128c55] hover:underline">
                  + New Template
                </button>
              )}
            </div>

            <form onSubmit={saveService} className="space-y-4">
              <div>
                <FieldLabel label="Form Title (Supports Multi-line / Line-by-Line)" required />
                <Textarea
                  rows={2}
                  required
                  value={srvForm.title || ''}
                  onChange={(e) => setSrvForm({ ...srvForm, title: e.target.value })}
                  placeholder="e.g. New Voter ID Card&#10;Apply & Corrections"
                />
                <p className="mt-1 text-[11px] text-slate-500">Tip: Press Enter to break long form names into multiple lines.</p>
              </div>

              <div>
                <FieldLabel label="Form Title (Tamil — Optional)" />
                <Input value={srvForm.titleTa || ''} onChange={(e) => setSrvForm({ ...srvForm, titleTa: e.target.value })} placeholder="வருமானச் சான்றிதழ்" />
              </div>

              <RichContentEditor
                label="Form Description / Service Details (Word-like Markdown Formatting)"
                value={srvForm.description || ''}
                onChange={(val) => setSrvForm({ ...srvForm, description: val })}
                preset="service"
                titleHint={srvForm.title}
                rows={6}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <FieldLabel label="Form Category" required />
                  <Select required value={srvForm.categoryId || ''} onChange={(e) => setSrvForm({ ...srvForm, categoryId: e.target.value })}>
                    <option value="">Select...</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </div>
                <div>
                  <FieldLabel label="Processing Time" />
                  <Input value={srvForm.processingTime || ''} onChange={(e) => setSrvForm({ ...srvForm, processingTime: e.target.value })} placeholder="5 - 7 Days" />
                </div>
              </div>

              <PublicImageUploader label="Form Image (Optional)" value={srvForm.imageUrl} folder="services" onChange={(url) => setSrvForm({ ...srvForm, imageUrl: url })} />

              {/* OG Share Image Box with real auto-crop/resize */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-slate-800">Form OG Image (WhatsApp Share Preview - Optional)</p>
                <Select value={ogAspect} onChange={(e) => setOgAspect(e.target.value as 'landscape' | 'square')}>
                  <option value="landscape">1.91:1 Landscape (1200×630)</option>
                  <option value="square">1:1 Square (1024×1024)</option>
                </Select>
                <PublicImageUploader
                  label="Select OG Image"
                  value={srvForm.ogImageUrl}
                  folder="services"
                  aspectPreset={ogAspect}
                  onChange={(url) => setSrvForm({ ...srvForm, ogImageUrl: url })}
                />
                <p className="text-[11px] text-slate-500">
                  Stored automatically for <code>/services/{srvForm.slug || '[slug]'}</code> when you save this template.
                </p>
              </div>

              <div>
                <FieldLabel label="Service Fee (Receipt Amount in INR)" required />
                <Input type="number" min={0} value={srvForm.fee ?? 0} onChange={(e) => setSrvForm({ ...srvForm, fee: Number(e.target.value) })} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <FieldLabel label="Eligibility (one per line)" />
                  <Textarea rows={3} value={eligibilityText} onChange={(e) => setEligibilityText(e.target.value)} placeholder="Tamil Nadu resident..." />
                </div>
                <div>
                  <FieldLabel label="Instructions (one per line)" />
                  <Textarea rows={3} value={instructionsText} onChange={(e) => setInstructionsText(e.target.value)} placeholder="Upload clear scans..." />
                </div>
              </div>

              <div>
                <FieldLabel label="Chatbot Search Keywords (comma-separated)" hint="English & Tamil" />
                <Input value={keywordsText} onChange={(e) => setKeywordsText(e.target.value)} placeholder="income, salary, வருமானம்" />
              </div>

              {/* Chatbot Service Options */}
              <div className="space-y-2 border-t border-slate-200 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-navy-900">Service-Specific Options (Shown in Chatbot &amp; Form)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSrvForm({
                        ...srvForm,
                        chatbotOptions: [
                          ...(srvForm.chatbotOptions || []),
                          { id: `opt_${Date.now()}`, label: 'Standard', description: '', feeDelta: 0 },
                        ],
                      })
                    }
                    className="text-xs font-semibold text-teal-700 inline-flex items-center gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Option
                  </button>
                </div>
                {(srvForm.chatbotOptions || []).map((opt, idx) => (
                  <div key={opt.id} className="grid grid-cols-12 gap-2 items-center">
                    <Input className="col-span-5" placeholder="Option Label" value={opt.label} onChange={(e) => {
                      const next = [...(srvForm.chatbotOptions || [])];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setSrvForm({ ...srvForm, chatbotOptions: next });
                    }} />
                    <Input className="col-span-4" placeholder="Short note" value={opt.description || ''} onChange={(e) => {
                      const next = [...(srvForm.chatbotOptions || [])];
                      next[idx] = { ...next[idx], description: e.target.value };
                      setSrvForm({ ...srvForm, chatbotOptions: next });
                    }} />
                    <Input className="col-span-2" type="number" placeholder="+/-₹" value={opt.feeDelta ?? 0} onChange={(e) => {
                      const next = [...(srvForm.chatbotOptions || [])];
                      next[idx] = { ...next[idx], feeDelta: Number(e.target.value) };
                      setSrvForm({ ...srvForm, chatbotOptions: next });
                    }} />
                    <button type="button" onClick={() => setSrvForm({ ...srvForm, chatbotOptions: (srvForm.chatbotOptions || []).filter((_, j) => j !== idx) })} className="col-span-1 text-rose-600 flex justify-center">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Standard Fields Checklist */}
              <div className="space-y-2 border-t border-slate-200 pt-3">
                <p className="text-xs font-bold uppercase text-navy-900">Select Standard Application Fields</p>
                <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto rounded-xl border border-slate-200 p-2.5 slim-scroll">
                  {STANDARD_FORM_FIELD_CATALOG.map((f) => (
                    <label key={f.name} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={(srvForm.standardFields || []).includes(f.name)}
                        onChange={() => toggleStandardField(f.name)}
                        className="accent-teal-600"
                      />
                      <span className="truncate">{f.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Document Upload Presets + Custom */}
              <div className="space-y-2 border-t border-slate-200 pt-3">
                <p className="text-xs font-bold uppercase text-navy-900">Quick Document Presets</p>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_DOCUMENT_PRESETS.map((p) => {
                    const active = (srvForm.requiredDocs || []).some((d) => d.id === p.id);
                    return (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => togglePresetDoc(p)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                          active ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-300 bg-white text-slate-600'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}{p.label}
                      </button>
                    );
                  })}
                </div>
                <RequiredDocsBuilder
                  docs={srvForm.requiredDocs || []}
                  onChange={(docs) => setSrvForm({ ...srvForm, requiredDocs: docs })}
                />
              </div>

              {/* Dynamic Custom Fields */}
              <div className="border-t border-slate-200 pt-3">
                <FormFieldBuilder
                  customFields={srvForm.customFields || []}
                  onChange={(fields) => setSrvForm({ ...srvForm, customFields: fields })}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200 text-xs">
                <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                  <input type="checkbox" checked={srvForm.enabled !== false} onChange={(e) => setSrvForm({ ...srvForm, enabled: e.target.checked })} className="accent-teal-600" />
                  Enabled
                </label>
                <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                  <input type="checkbox" checked={srvForm.status === 'published'} onChange={(e) => setSrvForm({ ...srvForm, status: e.target.checked ? 'published' : 'draft' })} className="accent-teal-600" />
                  Published
                </label>
                <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                  <input type="checkbox" checked={Boolean(srvForm.featured)} onChange={(e) => setSrvForm({ ...srvForm, featured: e.target.checked })} className="accent-teal-600" />
                  Featured
                </label>
                <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                  <input type="checkbox" checked={Boolean(srvForm.comingSoon)} onChange={(e) => setSrvForm({ ...srvForm, comingSoon: e.target.checked })} className="accent-amber-500" />
                  Coming Soon
                </label>
              </div>

              <div className="flex gap-2">
                <Button type="submit" className="flex-1" loading={saving}>
                  {editingSrvId ? 'Save Changes' : 'Save Form Template'}
                </Button>
                <Button type="button" variant="outline" onClick={resetServiceForm}>Reset</Button>
              </div>
            </form>
          </Card>

          {/* Configured Services List */}
          <div className="xl:col-span-6 space-y-3">
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search configured services..."
            />
            <div className="space-y-2.5 max-h-[82vh] overflow-y-auto pr-1 slim-scroll">
              {filteredServices.map((srv) => {
                const cat = categories.find((c) => c.id === srv.categoryId);
                const shareUrl = buildWhatsAppShareUrl(`${srv.title}\nFee: ${formatINR(srv.fee)}\n${window.location.origin}/services/${srv.slug}`);
                return (
                  <Card key={srv.id} className={`p-4 ${!srv.enabled ? 'opacity-65 bg-slate-50' : ''}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap mb-1">
                          <Badge tone="navy">{cat?.name || 'Uncategorized'}</Badge>
                          <Badge tone={srv.status === 'published' ? 'emerald' : 'amber'}>{srv.status}</Badge>
                          {srv.comingSoon && <Badge tone="amber">Coming Soon</Badge>}
                          <Badge tone="teal">{formatINR(srv.fee)}</Badge>
                        </div>
                        <h4 className="font-bold text-navy-900">{srv.title}</h4>
                        {srv.titleTa && <p className="text-xs text-teal-700">{srv.titleTa}</p>}
                        <p className="text-[11px] text-slate-500 mt-1">
                          {srv.standardFields?.length || 0} std · {srv.customFields?.length || 0} custom fields · {srv.requiredDocs?.length || 0} docs
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <a href={shareUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg p-1.5 text-teal-700 hover:bg-teal-50" title="Share on WhatsApp">
                          <Share2 className="h-4 w-4" />
                        </a>
                        <button
                          onClick={async () => {
                            await catalogService.updateService(srv.id, { enabled: !srv.enabled });
                            await load();
                          }}
                          className="rounded-lg p-1.5 hover:bg-slate-100"
                          title={srv.enabled ? 'Disable' : 'Enable'}
                        >
                          {srv.enabled ? <Eye className="h-4 w-4 text-teal-700" /> : <EyeOff className="h-4 w-4 text-slate-400" />}
                        </button>
                        <Button size="sm" variant="outline" onClick={() => editService(srv)}>Edit</Button>
                        <button
                          onClick={async () => {
                            if (!window.confirm(`Delete "${srv.title}"?`)) return;
                            await catalogService.deleteService(srv.id);
                            if (editingSrvId === srv.id) resetServiceForm();
                            await load();
                          }}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
