import { useEffect, useState } from 'react';
import { Clock, Eye, Plus, Trash2, X } from 'lucide-react';
import { cmsService, type SiteSettingsBundle } from '../../services/apiServices';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import { PublicImageUploader } from '../../components/ui/FileUploader';
import { Button, Card, FieldLabel, Input, LoadingState, Select, Textarea } from '../../components/ui/Primitives';
import { DEFAULT_SHARE_FOOTER, DEFAULT_SHARE_HEADERS, getApiErrorMessage } from '../../lib/utils';
import type { AspectPreset } from '../../lib/imageResize';
import type { AdBannerItem, NavItem } from '../../types';

const AD_PLACEMENTS: Array<{
  id: AdBannerItem['placement'];
  label: string;
  ratio: string;
  preset: AspectPreset;
  hint: string;
}> = [
  { id: 'job_popup', label: 'Job Details Popup', ratio: '9:16 Portrait', preset: 'portrait', hint: 'Auto-shows after watch delay on job pages' },
  { id: 'job_inline', label: 'Job Inner Content', ratio: '16:9 Landscape', preset: 'landscape', hint: 'Inserts at ---ad--- or after 2nd heading' },
  { id: 'chatbot_card', label: 'Chatbot Carousel', ratio: '2.35:1 Banner', preset: 'banner', hint: 'Shown at top of chatbot categories' },
  { id: 'footer_square', label: 'Footer Showcase', ratio: '1:1 Square', preset: 'square', hint: 'Auto-scrolling highlight card in footer' },
  { id: 'home_strip', label: 'Home Strip', ratio: '16:9 Banner', preset: 'landscape', hint: 'General promotional banner slot' },
];

export function AdminSettingsPage() {
  const { refreshSite } = useSite();
  const { showToast } = useToast();
  const [tab, setTab] = useState<'general' | 'contact' | 'footer' | 'navigation' | 'chatbot' | 'ads' | 'maintenance'>('general');
  const [bundle, setBundle] = useState<SiteSettingsBundle | null>(null);
  const [navItems, setNavItems] = useState<NavItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [adPlacementFilter, setAdPlacementFilter] = useState<AdBannerItem['placement']>('job_popup');
  const [previewAd, setPreviewAd] = useState<AdBannerItem | null>(null);

  const [newNav, setNewNav] = useState({ label: '', labelTa: '', path: '/', order: 1, location: 'both' as NavItem['location'], enabled: true });

  const load = async () => {
    try {
      setLoading(true);
      const [s, n] = await Promise.all([cmsService.getSettings(), cmsService.getNavigation(true)]);
      setBundle(s);
      setNavItems(n);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveKey = async <K extends keyof SiteSettingsBundle>(key: K) => {
    if (!bundle) return;
    try {
      setSaving(true);
      await cmsService.updateSettings(key, bundle[key]);
      await refreshSite();
      showToast(`Saved ${key} settings.`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !bundle) return <LoadingState label="Loading website settings..." />;

  const activePlacementMeta = AD_PLACEMENTS.find((p) => p.id === adPlacementFilter) || AD_PLACEMENTS[0];
  const allAds = bundle.ads.items || [];
  const filteredAds = allAds.filter((ad) => ad.placement === adPlacementFilter);

  const addAd = (placement: AdBannerItem['placement']) => {
    const item: AdBannerItem = {
      id: `ad_${Date.now()}`,
      title: 'New Promotional Banner',
      placement,
      imageUrl: '',
      targetUrl: '/services',
      delaySeconds: placement === 'job_popup' ? 5 : undefined,
      autoCloseSeconds: placement === 'job_popup' ? 5 : undefined,
      enabled: true,
    };
    setBundle({ ...bundle, ads: { ...bundle.ads, items: [item, ...allAds] } });
  };

  const updateAd = (id: string, patch: Partial<AdBannerItem>) => {
    setBundle({
      ...bundle,
      ads: {
        ...bundle.ads,
        items: allAds.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      },
    });
  };

  const removeAd = (id: string) => {
    setBundle({
      ...bundle,
      ads: { ...bundle.ads, items: allAds.filter((a) => a.id !== id) },
    });
  };

  const share = bundle.general.shareTemplates || {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-navy-900">Website Settings</h2>
        <p className="text-sm text-slate-600">Configure branding, payment, WhatsApp share templates, navigation, contact, footer, chatbot, ad placements &amp; maintenance mode.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'general', label: 'Branding & Payment' },
          { id: 'contact', label: 'Contact & Map' },
          { id: 'footer', label: 'Footer Content' },
          { id: 'navigation', label: 'Navigation Menu' },
          { id: 'chatbot', label: 'Chatbot Config' },
          { id: 'ads', label: `Ad-Set Manager (${allAds.length})` },
          { id: 'maintenance', label: 'Maintenance Mode' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
              tab === t.id ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'general' && (
        <Card className="max-w-2xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel label="Site Name (English)" />
              <Input value={bundle.general.siteName || ''} onChange={(e) => setBundle({ ...bundle, general: { ...bundle.general, siteName: e.target.value } })} />
            </div>
            <div>
              <FieldLabel label="Site Name (Tamil)" />
              <Input value={bundle.general.siteNameTa || ''} onChange={(e) => setBundle({ ...bundle, general: { ...bundle.general, siteNameTa: e.target.value } })} />
            </div>
          </div>
          <div>
            <FieldLabel label="Tagline" />
            <Input value={bundle.general.tagline || ''} onChange={(e) => setBundle({ ...bundle, general: { ...bundle.general, tagline: e.target.value } })} />
          </div>
          <PublicImageUploader
            label="Site Logo"
            value={bundle.general.logoUrl}
            folder="branding"
            aspectPreset="square"
            onChange={(url) => setBundle({ ...bundle, general: { ...bundle.general, logoUrl: url } })}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel label="UPI ID for Payments" />
              <Input value={bundle.general.paymentUpiId || ''} onChange={(e) => setBundle({ ...bundle, general: { ...bundle.general, paymentUpiId: e.target.value } })} />
            </div>
            <div>
              <FieldLabel label="WhatsApp Support Number" />
              <Input value={bundle.general.supportWhatsApp || ''} onChange={(e) => setBundle({ ...bundle, general: { ...bundle.general, supportWhatsApp: e.target.value } })} />
            </div>
          </div>
          <div>
            <FieldLabel label="Payment Instructions" />
            <Textarea rows={2} value={bundle.general.paymentInstructions || ''} onChange={(e) => setBundle({ ...bundle, general: { ...bundle.general, paymentInstructions: e.target.value } })} />
          </div>

          {/* WhatsApp Share Content Templates */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">WhatsApp Share Templates</h3>
              <p className="text-xs text-slate-500">Custom header &amp; footer automatically attached when sharing jobs, info updates, or services.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <FieldLabel label="Job Share Header" />
                <Input
                  value={share.jobHeader ?? DEFAULT_SHARE_HEADERS.job}
                  onChange={(e) => setBundle({ ...bundle, general: { ...bundle.general, shareTemplates: { ...share, jobHeader: e.target.value } } })}
                />
              </div>
              <div>
                <FieldLabel label="Info / Update Share Header" />
                <Input
                  value={share.infoHeader ?? DEFAULT_SHARE_HEADERS.info}
                  onChange={(e) => setBundle({ ...bundle, general: { ...bundle.general, shareTemplates: { ...share, infoHeader: e.target.value } } })}
                />
              </div>
              <div>
                <FieldLabel label="Service Share Header" />
                <Input
                  value={share.serviceHeader ?? DEFAULT_SHARE_HEADERS.service}
                  onChange={(e) => setBundle({ ...bundle, general: { ...bundle.general, shareTemplates: { ...share, serviceHeader: e.target.value } } })}
                />
              </div>
              <div>
                <FieldLabel label="General Share Header" />
                <Input
                  value={share.generalHeader ?? DEFAULT_SHARE_HEADERS.general}
                  onChange={(e) => setBundle({ ...bundle, general: { ...bundle.general, shareTemplates: { ...share, generalHeader: e.target.value } } })}
                />
              </div>
            </div>
            <div>
              <FieldLabel label="Common Share Footer Text" />
              <Textarea
                rows={2}
                value={share.footerText ?? DEFAULT_SHARE_FOOTER}
                onChange={(e) => setBundle({ ...bundle, general: { ...bundle.general, shareTemplates: { ...share, footerText: e.target.value } } })}
              />
            </div>
          </div>

          <Button loading={saving} onClick={() => saveKey('general')}>Save General Settings</Button>
        </Card>
      )}

      {tab === 'contact' && (
        <Card className="max-w-2xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><FieldLabel label="Phone" /><Input value={bundle.contact.phone || ''} onChange={(e) => setBundle({ ...bundle, contact: { ...bundle.contact, phone: e.target.value } })} /></div>
            <div><FieldLabel label="WhatsApp" /><Input value={bundle.contact.whatsapp || ''} onChange={(e) => setBundle({ ...bundle, contact: { ...bundle.contact, whatsapp: e.target.value } })} /></div>
            <div><FieldLabel label="Email" /><Input value={bundle.contact.email || ''} onChange={(e) => setBundle({ ...bundle, contact: { ...bundle.contact, email: e.target.value } })} /></div>
            <div><FieldLabel label="Working Hours" /><Input value={bundle.contact.workingHours || ''} onChange={(e) => setBundle({ ...bundle, contact: { ...bundle.contact, workingHours: e.target.value } })} /></div>
          </div>
          <div><FieldLabel label="Street Address" /><Input value={bundle.contact.address || ''} onChange={(e) => setBundle({ ...bundle, contact: { ...bundle.contact, address: e.target.value } })} /></div>
          <div className="grid grid-cols-3 gap-3">
            <div><FieldLabel label="City" /><Input value={bundle.contact.city || ''} onChange={(e) => setBundle({ ...bundle, contact: { ...bundle.contact, city: e.target.value } })} /></div>
            <div><FieldLabel label="State" /><Input value={bundle.contact.state || ''} onChange={(e) => setBundle({ ...bundle, contact: { ...bundle.contact, state: e.target.value } })} /></div>
            <div><FieldLabel label="PIN Code" /><Input value={bundle.contact.pincode || ''} onChange={(e) => setBundle({ ...bundle, contact: { ...bundle.contact, pincode: e.target.value } })} /></div>
          </div>
          <div>
            <FieldLabel label="Google Maps Embed URL (Optional)" hint="https://www.google.com/maps/embed?..." />
            <Input
              value={bundle.contact.mapEmbedUrl || ''}
              placeholder="https://www.google.com/maps/embed?pb=..."
              onChange={(e) => setBundle({ ...bundle, contact: { ...bundle.contact, mapEmbedUrl: e.target.value } })}
            />
          </div>
          <Button loading={saving} onClick={() => saveKey('contact')}>Save Contact Info</Button>
        </Card>
      )}

      {tab === 'footer' && (
        <Card className="max-w-2xl p-6 space-y-4">
          <div><FieldLabel label="Footer Description" /><Textarea rows={3} value={bundle.footer.description || ''} onChange={(e) => setBundle({ ...bundle, footer: { ...bundle.footer, description: e.target.value } })} /></div>
          <div><FieldLabel label="Disclaimer" /><Textarea rows={2} value={bundle.footer.disclaimer || ''} onChange={(e) => setBundle({ ...bundle, footer: { ...bundle.footer, disclaimer: e.target.value } })} /></div>
          <div><FieldLabel label="Copyright Line" /><Input value={bundle.footer.copyrightText || ''} onChange={(e) => setBundle({ ...bundle, footer: { ...bundle.footer, copyrightText: e.target.value } })} /></div>
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold uppercase text-navy-900">Social / Community Links</span>
              <button
                type="button"
                className="text-xs font-semibold text-teal-700 inline-flex items-center gap-1"
                onClick={() => setBundle({ ...bundle, footer: { ...bundle.footer, socialLinks: [...(bundle.footer.socialLinks || []), { label: '', url: '' }] } })}
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
            {(bundle.footer.socialLinks || []).map((s, i) => (
              <div key={i} className="grid grid-cols-12 gap-2">
                <Input className="col-span-4" placeholder="Label" value={s.label} onChange={(e) => {
                  const next = [...bundle.footer.socialLinks];
                  next[i] = { ...next[i], label: e.target.value };
                  setBundle({ ...bundle, footer: { ...bundle.footer, socialLinks: next } });
                }} />
                <Input className="col-span-7" placeholder="https://..." value={s.url} onChange={(e) => {
                  const next = [...bundle.footer.socialLinks];
                  next[i] = { ...next[i], url: e.target.value };
                  setBundle({ ...bundle, footer: { ...bundle.footer, socialLinks: next } });
                }} />
                <button type="button" className="col-span-1 text-rose-600 flex items-center justify-center" onClick={() => setBundle({ ...bundle, footer: { ...bundle.footer, socialLinks: bundle.footer.socialLinks.filter((_, j) => j !== i) } })}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <Button loading={saving} onClick={() => saveKey('footer')}>Save Footer Settings</Button>
        </Card>
      )}

      {tab === 'navigation' && (
        <div className="max-w-3xl space-y-4">
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-navy-900">Add Navigation Item</h3>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <Input className="sm:col-span-3" placeholder="Label" value={newNav.label} onChange={(e) => setNewNav({ ...newNav, label: e.target.value })} />
              <Input className="sm:col-span-3" placeholder="Tamil label" value={newNav.labelTa} onChange={(e) => setNewNav({ ...newNav, labelTa: e.target.value })} />
              <Input className="sm:col-span-3" placeholder="/path" value={newNav.path} onChange={(e) => setNewNav({ ...newNav, path: e.target.value })} />
              <Select className="sm:col-span-2" value={newNav.location} onChange={(e) => setNewNav({ ...newNav, location: e.target.value as NavItem['location'] })}>
                <option value="both">Both</option>
                <option value="header">Header</option>
                <option value="footer">Footer</option>
              </Select>
              <Button
                className="sm:col-span-1"
                onClick={async () => {
                  if (!newNav.label.trim()) return;
                  await cmsService.createNavItem({ ...newNav, order: navItems.length + 1 });
                  setNewNav({ label: '', labelTa: '', path: '/', order: 1, location: 'both', enabled: true });
                  await load();
                  await refreshSite();
                  showToast('Navigation link added.', 'success');
                }}
              >
                Add
              </Button>
            </div>
          </Card>

          <Card className="divide-y divide-slate-100">
            {navItems.map((n) => (
              <div key={n.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-navy-900">{n.label} {n.labelTa ? `(${n.labelTa})` : ''}</p>
                  <p className="text-xs text-slate-500">{n.path} · {n.location} · order {n.order}</p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={n.enabled}
                      onChange={async (e) => {
                        await cmsService.updateNavItem(n.id, { enabled: e.target.checked });
                        await load();
                        await refreshSite();
                      }}
                      className="accent-teal-600"
                    />
                    Enabled
                  </label>
                  <button
                    onClick={async () => {
                      await cmsService.deleteNavItem(n.id);
                      await load();
                      await refreshSite();
                    }}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab === 'chatbot' && (
        <Card className="max-w-2xl p-6 space-y-4">
          <label className="flex items-center gap-2 text-sm font-bold text-navy-900 cursor-pointer">
            <input type="checkbox" checked={bundle.chatbot.enabled !== false} onChange={(e) => setBundle({ ...bundle, chatbot: { ...bundle.chatbot, enabled: e.target.checked } })} className="accent-teal-600" />
            Enable Floating Chatbot Widget
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><FieldLabel label="Bot Name" /><Input value={bundle.chatbot.botName || ''} onChange={(e) => setBundle({ ...bundle, chatbot: { ...bundle.chatbot, botName: e.target.value } })} /></div>
            <div><FieldLabel label="Launcher Label" /><Input value={bundle.chatbot.launcherLabel || ''} onChange={(e) => setBundle({ ...bundle, chatbot: { ...bundle.chatbot, launcherLabel: e.target.value } })} /></div>
          </div>
          <div><FieldLabel label="Subtitle" /><Input value={bundle.chatbot.subtitle || ''} onChange={(e) => setBundle({ ...bundle, chatbot: { ...bundle.chatbot, subtitle: e.target.value } })} /></div>
          <div><FieldLabel label="Welcome Message (English)" /><Textarea rows={3} value={bundle.chatbot.welcomeMessage || ''} onChange={(e) => setBundle({ ...bundle, chatbot: { ...bundle.chatbot, welcomeMessage: e.target.value } })} /></div>
          <div><FieldLabel label="Welcome Message (Tamil)" /><Textarea rows={2} value={bundle.chatbot.welcomeMessageTa || ''} onChange={(e) => setBundle({ ...bundle, chatbot: { ...bundle.chatbot, welcomeMessageTa: e.target.value } })} /></div>
          <PublicImageUploader label="Chatbot Welcome Banner" value={bundle.chatbot.welcomeBannerUrl} folder="ads" aspectPreset="banner" onChange={(url) => setBundle({ ...bundle, chatbot: { ...bundle.chatbot, welcomeBannerUrl: url } })} />
          <div><FieldLabel label="No Match Fallback Message" /><Input value={bundle.chatbot.fallbackMessage || ''} onChange={(e) => setBundle({ ...bundle, chatbot: { ...bundle.chatbot, fallbackMessage: e.target.value } })} /></div>
          <Button loading={saving} onClick={() => saveKey('chatbot')}>Save Chatbot Settings</Button>
        </Card>
      )}

      {tab === 'ads' && (
        <div className="space-y-5">
          {/* Placement Selector Cards (4 core placements + Home Strip) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {AD_PLACEMENTS.map((p) => {
              const count = allAds.filter((a) => a.placement === p.id && a.enabled).length;
              const active = adPlacementFilter === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setAdPlacementFilter(p.id)}
                  className={`rounded-2xl border-2 p-3.5 text-left transition-all ${
                    active
                      ? 'border-[#128c55] bg-emerald-50 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-emerald-300'
                  }`}
                >
                  <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold ${active ? 'bg-[#128c55] text-white' : 'bg-slate-100 text-slate-600'}`}>
                    {p.ratio}
                  </span>
                  <p className="mt-2 text-xs font-extrabold text-slate-900">{p.label}</p>
                  <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">{count} active</p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {activePlacementMeta.label} ({activePlacementMeta.ratio})
              </h3>
              <p className="text-xs text-slate-500">{activePlacementMeta.hint}</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => addAd(adPlacementFilter)}>
                <Plus className="h-4 w-4" /> Add Banner
              </Button>
              <Button size="sm" loading={saving} onClick={() => saveKey('ads')}>
                Save Ad Banners
              </Button>
            </div>
          </div>

          {filteredAds.length === 0 ? (
            <Card className="p-8 text-center text-sm text-slate-500">
              No banners configured for <strong>{activePlacementMeta.label}</strong> yet. Click <strong>Add Banner</strong> to upload one.
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredAds.map((ad) => (
                <Card key={ad.id} className={`p-4 space-y-3 border-t-4 ${ad.enabled ? 'border-t-[#128c55]' : 'border-t-slate-300 opacity-75'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-extrabold text-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ad.enabled}
                        onChange={(e) => updateAd(ad.id, { enabled: e.target.checked })}
                        className="accent-[#128c55]"
                      />
                      {ad.enabled ? 'Active' : 'Disabled'}
                    </label>
                    <div className="flex items-center gap-1.5">
                      {ad.placement === 'job_popup' && ad.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewAd(ad)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-emerald-50"
                        >
                          <Eye className="h-3.5 w-3.5" /> Test
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeAd(ad.id)}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        aria-label="Delete ad"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <FieldLabel label="Banner Title" />
                    <Input value={ad.title} onChange={(e) => updateAd(ad.id, { title: e.target.value })} />
                  </div>

                  <PublicImageUploader
                    label={`Upload Image (Auto-fit ${activePlacementMeta.ratio})`}
                    value={ad.imageUrl}
                    folder="ads"
                    aspectPreset={activePlacementMeta.preset}
                    onChange={(url) => updateAd(ad.id, { imageUrl: url })}
                  />

                  <div>
                    <FieldLabel label="Target URL" hint="/services or https://..." />
                    <Input value={ad.targetUrl} onChange={(e) => updateAd(ad.id, { targetUrl: e.target.value })} />
                  </div>

                  {ad.placement === 'job_popup' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <FieldLabel label="Watch Delay (sec)" />
                        <Input
                          type="number"
                          min={1}
                          max={60}
                          value={ad.delaySeconds ?? 5}
                          onChange={(e) => updateAd(ad.id, { delaySeconds: Math.max(1, Number(e.target.value) || 5) })}
                        />
                      </div>
                      <div>
                        <FieldLabel label="Auto-Close (sec)" />
                        <Input
                          type="number"
                          min={1}
                          max={30}
                          value={ad.autoCloseSeconds ?? 5}
                          onChange={(e) => updateAd(ad.id, { autoCloseSeconds: Math.max(1, Number(e.target.value) || 5) })}
                        />
                      </div>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}

          {/* Admin 9:16 Live Preview Modal */}
          {previewAd && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
              onClick={() => setPreviewAd(null)}
            >
              <div
                className="relative w-[min(90vw,calc(82vh*9/16),340px)] aspect-[9/16] max-h-[82vh] overflow-hidden rounded-3xl border-2 border-white/25 bg-slate-950 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="absolute inset-x-0 top-0 z-10 h-1.5 bg-gradient-to-r from-emerald-400 to-teal-500" />
                <button
                  type="button"
                  onClick={() => setPreviewAd(null)}
                  className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 rounded-full bg-slate-950/75 px-2.5 py-1 text-xs font-bold text-white"
                >
                  <Clock className="h-3 w-3 text-emerald-300" /> {previewAd.autoCloseSeconds ?? 5}s | <X className="h-3.5 w-3.5" />
                </button>
                <img src={previewAd.imageUrl} alt={previewAd.title} className="h-full w-full object-cover" />
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'maintenance' && (
        <Card className="max-w-xl p-6 space-y-4">
          <label className="flex items-center gap-2.5 text-sm font-bold text-navy-900 cursor-pointer">
            <input type="checkbox" checked={Boolean(bundle.maintenance.enabled)} onChange={(e) => setBundle({ ...bundle, maintenance: { ...bundle.maintenance, enabled: e.target.checked } })} className="accent-amber-500 h-4 w-4" />
            Show Maintenance Banner Across Public Website
          </label>
          <div>
            <FieldLabel label="Offline / Maintenance Notice" />
            <Textarea rows={3} value={bundle.maintenance.notice || ''} onChange={(e) => setBundle({ ...bundle, maintenance: { ...bundle.maintenance, notice: e.target.value } })} />
          </div>
          <Button loading={saving} onClick={() => saveKey('maintenance')}>Save Maintenance Settings</Button>
        </Card>
      )}
    </div>
  );
}
