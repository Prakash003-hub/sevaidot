import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  ChevronRight,
  Clock,
  Copy,
  FileCheck2,
  IndianRupee,
  MapPin,
  MessageCircle,
  Printer,
  RotateCcw,
  Search,
  Send,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { applicationService, catalogService } from '../../services/apiServices';
import { useSite } from '../../context/SiteContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DynamicFormRenderer } from '../forms/DynamicFormRenderer';
import { RichJobDetails } from '../jobs/RichJobDetails';
import {
  buildGoogleMapsDirectionsUrl,
  buildSectionWhatsAppShareUrl,
  formatINR,
  getApiErrorMessage,
  safeExternalHref,
  splitBilingualTitle,
} from '../../lib/utils';
import { Badge, Button, LoadingState, ErrorState } from '../ui/Primitives';
import type {
  AdBannerItem,
  ChatbotFlowAction,
  ChatbotFlowNode,
  ChatbotSettings,
  ServiceApplication,
  ServiceCategory,
  ServiceItem,
  UploadedDocument,
} from '../../types';

type NavView =
  | { kind: 'categories' }
  | { kind: 'flow'; nodeId: string }
  | { kind: 'services'; categoryId: string }
  | { kind: 'all' }
  | { kind: 'assistant'; query: string }
  | { kind: 'detail'; serviceId: string }
  | { kind: 'apply'; serviceId: string; selectedOptionId?: string }
  | { kind: 'success'; serviceId: string; application: ServiceApplication };

function findFlowNode(tree: ChatbotFlowNode[], id: string): ChatbotFlowNode | null {
  for (const node of tree) {
    if (node.id === id) return node;
    if (node.children?.length) {
      const hit = findFlowNode(node.children, id);
      if (hit) return hit;
    }
  }
  return null;
}

const CATEGORY_PALETTES = [
  'border-emerald-400 hover:bg-emerald-50/60',
  'border-violet-400 hover:bg-violet-50/50',
  'border-sky-400 hover:bg-sky-50/50',
  'border-amber-400 hover:bg-amber-50/50',
  'border-teal-400 hover:bg-teal-50/50',
  'border-cyan-400 hover:bg-cyan-50/50',
  'border-pink-400 hover:bg-pink-50/50',
  'border-indigo-400 hover:bg-indigo-50/50',
];

type AssistantReply =
  | { kind: 'greeting' }
  | { kind: 'contact' }
  | { kind: 'fees' }
  | { kind: 'matches'; items: ServiceItem[]; isBusiness?: boolean }
  | { kind: 'fallback'; suggestions: ServiceItem[] };

function resolveAssistantIntent(
  rawQuery: string,
  services: ServiceItem[],
  categories: ServiceCategory[]
): AssistantReply {
  const q = rawQuery.trim().toLowerCase();

  if (/^(hi|hello|hey|vanakkam|வணக்கம்|good\s+(morning|evening|afternoon)|help|உதவி)\b/i.test(q)) {
    return { kind: 'greeting' };
  }
  if (/(time|timing|open|hours|address|location|where|map|contact|phone|number|call|whatsapp|எங்கே|நேரம்|முகவரி|நம்பர்)/i.test(q)) {
    return { kind: 'contact' };
  }
  if (/(fee|fees|charge|charges|price|cost|rate|amount|கட்டணம்|விலை|செலவு)/i.test(q)) {
    return { kind: 'fees' };
  }

  const isBusiness = /(business|msme|udyam|gst|fssai|shop|company|வணிகம்|தொழில்|உத்யம்)/i.test(q);
  const items = services.filter((s) => {
    const cat = categories.find((c) => c.id === s.categoryId);
    const haystack = [
      s.title,
      s.titleTa,
      s.description,
      ...(s.chatbotKeywords || []),
      cat?.name || '',
      cat?.nameTa || '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q) || (isBusiness && /(msme|udyam|gst|fssai|business|வணிகம்)/.test(haystack));
  });

  if (items.length > 0) {
    return { kind: 'matches', items, isBusiness };
  }
  return { kind: 'fallback', suggestions: services.slice(0, 4) };
}

export function ServiceChatbot({
  initialServiceSlug,
}: {
  mode?: 'drawer' | 'page';
  initialServiceSlug?: string;
  onClose?: () => void;
}) {
  const navigate = useNavigate();
  const { settings: siteSettings } = useSite();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<ChatbotSettings | null>(null);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [flows, setFlows] = useState<ChatbotFlowNode[]>([]);
  const [ads, setAds] = useState<AdBannerItem[]>([]);

  // Single-view navigation stack (keeps existing linked chatbot + application concept!)
  const [stack, setStack] = useState<NavView[]>([{ kind: 'categories' }]);
  const [query, setQuery] = useState('');
  const [selectedOption, setSelectedOption] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [adIndex, setAdIndex] = useState(0);
  const [adPaused, setAdPaused] = useState(false);
  const [receiptLang, setReceiptLang] = useState<'ta' | 'en'>('ta');
  const [copiedRef, setCopiedRef] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const current = stack[stack.length - 1] || { kind: 'categories' };
  const canGoBack = stack.length > 1;

  // Hide floating launcher while filling the inline application form
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('hide-chatbot-launcher', { detail: current.kind === 'apply' }));
    return () => {
      window.dispatchEvent(new CustomEvent('hide-chatbot-launcher', { detail: false }));
    };
  }, [current.kind]);

  // Auto-rotate chatbot ad banners
  useEffect(() => {
    if (ads.length <= 1 || adPaused) return;
    const t = window.setInterval(() => setAdIndex((p) => (p + 1) % ads.length), 3800);
    return () => window.clearInterval(t);
  }, [ads.length, adPaused]);

  const pushView = (next: NavView) => {
    setStack((prev) => [...prev, next]);
    containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const goBack = () => {
    setStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : [{ kind: 'categories' }]));
    containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const goHome = () => {
    setQuery('');
    setStack([{ kind: 'categories' }]);
    containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const loadCatalog = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await catalogService.getChatbotCatalog();
      setSettings(data.settings);
      setCategories(data.categories);
      setServices(data.services);
      setFlows(data.flows || []);
      setAds((data.ads || []).filter((a) => a.enabled));

      if (initialServiceSlug) {
        const match = data.services.find(
          (s) => s.slug === initialServiceSlug || s.id === initialServiceSlug
        );
        if (match) {
          const defaultOpt = match.chatbotOptions?.[0]?.id;
          if (defaultOpt) {
            setSelectedOption((prev) => ({ ...prev, [match.id]: defaultOpt }));
          }
          setStack([
            { kind: 'categories' },
            { kind: 'services', categoryId: match.categoryId },
            { kind: 'detail', serviceId: match.id },
          ]);
          return;
        }
      }
      setStack([{ kind: 'categories' }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load applications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, [initialServiceSlug]);

  const serviceCountByCat = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of services) map[s.categoryId] = (map[s.categoryId] || 0) + 1;
    return map;
  }, [services]);

  const instantMatches = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];
    return services.filter((s) => {
      const cat = categories.find((c) => c.id === s.categoryId);
      return [
        s.title,
        s.titleTa,
        s.description,
        ...(s.chatbotKeywords || []),
        cat?.name || '',
        cat?.nameTa || '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [query, services, categories]);

  const isLiveSearching =
    query.trim().length > 0 &&
    (current.kind === 'categories' || current.kind === 'services' || current.kind === 'all');

  const handleAssistantSubmit = (e?: React.FormEvent, overrideText?: string) => {
    if (e) e.preventDefault();
    const term = (overrideText ?? query).trim();
    if (!term) return;
    setQuery('');
    setStack((prev) => {
      const base = prev[prev.length - 1]?.kind === 'assistant' ? prev.slice(0, -1) : prev;
      return [...base, { kind: 'assistant', query: term }];
    });
  };

  const handleOpenService = (srv: ServiceItem) => {
    setQuery('');
    if (srv.chatbotOptions?.length && !selectedOption[srv.id]) {
      setSelectedOption((prev) => ({ ...prev, [srv.id]: srv.chatbotOptions![0].id }));
    }
    pushView({ kind: 'detail', serviceId: srv.id });
  };

  const handleOpenFlowNode = (node: ChatbotFlowNode) => {
    setQuery('');
    const enabledChildren = (node.children || []).filter((c) => c.status !== 'disabled');
    if (enabledChildren.length === 0 && !node.response && node.linkedServiceId) {
      const linked = services.find((s) => s.id === node.linkedServiceId);
      if (linked) {
        handleOpenService(linked);
        return;
      }
    }
    pushView({ kind: 'flow', nodeId: node.id });
  };

  const handleFlowAction = (act: ChatbotFlowAction, fallbackServiceId?: string) => {
    if (act.type === 'open_form') {
      const targetId = act.serviceId || fallbackServiceId;
      const srv = targetId ? services.find((s) => s.id === targetId) : undefined;
      if (srv) {
        if (srv.comingSoon) {
          handleOpenService(srv);
        } else {
          pushView({ kind: 'apply', serviceId: srv.id, selectedOptionId: selectedOption[srv.id] });
        }
        return;
      }
      showToast('Linked application form is not currently published.', 'info');
      return;
    }
    if (act.type === 'url') {
      const safe = safeExternalHref(act.url || '');
      if (!safe) return;
      if (safe.startsWith('/')) navigate(safe);
      else window.open(safe, '_blank', 'noopener,noreferrer');
      return;
    }
    if (act.type === 'whatsapp_msg') {
      window.open(buildWhatsAppLink(act.message || 'Hello, I need help.'), '_blank', 'noopener,noreferrer');
      return;
    }
    if (act.type === 'whatsapp_share') {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(act.shareContent || '')}`,
        '_blank',
        'noopener,noreferrer'
      );
    }
  };

  const handleInlineSubmit = async (
    service: ServiceItem,
    optId: string | undefined,
    payload: {
      formData: Record<string, string | number | boolean>;
      documents: UploadedDocument[];
      paymentMethod: string;
      paymentRef: string;
    }
  ) => {
    try {
      setSubmitting(true);
      const created = await applicationService.submitApplication({
        serviceId: service.id,
        selectedOptionId: optId,
        ...payload,
      });
      showToast(`Application submitted! Ref: ${created.id}`, 'success');
      setReceiptLang('ta');
      setStack([
        { kind: 'categories' },
        { kind: 'success', serviceId: service.id, application: created },
      ]);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const supportDigits = (
    siteSettings?.general?.supportWhatsApp ||
    siteSettings?.contact?.whatsapp ||
    siteSettings?.contact?.phone ||
    ''
  ).replace(/\D/g, '');
  const supportIntl = supportDigits.length === 10 ? `91${supportDigits}` : supportDigits;
  const displaySupportPhone = supportDigits.length >= 10 ? supportDigits.slice(-10) : supportDigits;
  const fullAddress = [
    siteSettings?.contact?.address,
    siteSettings?.contact?.city,
    siteSettings?.contact?.state,
    siteSettings?.contact?.pincode,
  ]
    .filter(Boolean)
    .join(', ');
  const mapsUrl = fullAddress ? buildGoogleMapsDirectionsUrl(fullAddress) : '';

  const buildWhatsAppLink = (prefill: string) =>
    supportIntl ? `https://wa.me/${supportIntl}?text=${encodeURIComponent(prefill)}` : `https://wa.me/?text=${encodeURIComponent(prefill)}`;

  const activeFlowNode =
    current.kind === 'flow' ? findFlowNode(flows, current.nodeId) : null;

  const activeCategory =
    current.kind === 'services'
      ? categories.find((c) => c.id === current.categoryId)
      : undefined;

  const activeService =
    current.kind === 'detail' || current.kind === 'apply'
      ? services.find((s) => s.id === current.serviceId)
      : undefined;

  const headerTitle =
    current.kind === 'categories'
      ? settings?.botName || 'Subi e-Sevai 2.0'
      : current.kind === 'flow'
      ? activeFlowNode?.titleTa || activeFlowNode?.title || 'Options'
      : current.kind === 'all'
      ? `All Applications (${services.length})`
      : current.kind === 'services'
      ? activeCategory?.nameTa || activeCategory?.name || 'Services'
      : current.kind === 'assistant'
      ? 'Assistant Reply'
      : current.kind === 'detail'
      ? activeService?.title || 'Service Details'
      : current.kind === 'apply'
      ? activeService?.title || 'Apply Online'
      : 'Application Submitted';

  const headerSubtitle =
    current.kind === 'categories'
      ? settings?.subtitle || 'Online · தமிழ் / English'
      : current.kind === 'flow'
      ? activeFlowNode?.titleTa
        ? activeFlowNode.title
        : activeFlowNode?.response
        ? 'Details & Quick Actions'
        : 'Select a sub-option'
      : current.kind === 'services'
      ? activeCategory?.nameTa
        ? activeCategory.name
        : 'Choose an application'
      : current.kind === 'all'
      ? 'Tap any application for details'
      : current.kind === 'assistant'
      ? `"${current.query}"`
      : current.kind === 'detail'
      ? activeService?.titleTa || 'Review details & required documents'
      : current.kind === 'apply'
      ? 'Fill Details → Upload Docs → Payment'
      : 'Saved to your applications';

  const listToRender =
    current.kind === 'services'
      ? services.filter((s) => s.categoryId === current.categoryId)
      : current.kind === 'all'
      ? services
      : [];

  const assistantReply = useMemo(() => {
    if (current.kind !== 'assistant') return null;
    return resolveAssistantIntent(current.query, services, categories);
  }, [current, services, categories]);

  const printReceipt = (app: ServiceApplication) => {
    const html = `<!doctype html><html><head><title>Receipt ${app.id}</title><style>body{font-family:system-ui,sans-serif;padding:24px;color:#0f172a}.box{max-width:460px;margin:0 auto;border:2px dashed #128c55;border-radius:14px;padding:22px}.row{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #e2e8f0;font-size:13px}.row:last-child{border:0}h2{margin:0 0 4px;color:#075e54}small{color:#64748b}</style></head><body><div class="box"><h2>${app.serviceTitle}</h2><small>Subi Online Service · Acknowledgement Receipt</small><hr/><div class="row"><span>Reference ID</span><strong>${app.id}</strong></div><div class="row"><span>Applicant</span><strong>${app.customerName}</strong></div><div class="row"><span>Phone</span><strong>${app.customerPhone || '—'}</strong></div><div class="row"><span>Fee</span><strong>₹${app.feeAmount}</strong></div><div class="row"><span>Payment Status</span><strong>${app.paymentStatus.toUpperCase()}</strong></div><div class="row"><span>Status</span><strong>${app.status.replace(/_/g, ' ').toUpperCase()}</strong></div></div><script>window.onload=function(){window.print();}</script></body></html>`;
    const win = window.open('', '_blank', 'width=560,height=680');
    if (win) {
      win.document.write(html);
      win.document.close();
    }
  };

  return (
    <div
      ref={containerRef}
      className="mx-auto max-w-3xl flex flex-col rounded-2xl border border-emerald-200/80 bg-white shadow-md overflow-hidden min-h-[calc(100vh-12rem)]"
    >
      {/* WhatsApp-Style Deep Green Header */}
      <div className="flex items-center justify-between gap-2 bg-[#075e54] px-3.5 py-3 text-white shrink-0 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          {canGoBack ? (
            <button
              type="button"
              onClick={goBack}
              aria-label="Go back"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition-colors shrink-0"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#075e54] border-2 border-emerald-300 shrink-0">
              <Bot className="h-5 w-5" />
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#075e54] bg-emerald-400" />
            </div>
          )}
          <div className="min-w-0 leading-tight">
            <h1 className="truncate text-sm sm:text-base font-extrabold">{headerTitle}</h1>
            <p className="truncate text-[11px] text-emerald-200">{headerSubtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Directions on Google Maps"
              aria-label="Directions"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/25 border border-emerald-300/60 text-white hover:bg-emerald-500/40"
            >
              <MapPin className="h-4 w-4" />
            </a>
          )}
          {current.kind === 'categories' && (
            <button
              type="button"
              onClick={() => pushView({ kind: 'all' })}
              className="rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1.5 text-[11px] font-bold"
            >
              All ({services.length})
            </button>
          )}
          {canGoBack && (
            <button
              type="button"
              onClick={goHome}
              title="Back to main menu"
              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/15"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live Search & Assistant Bar */}
      {(current.kind === 'categories' ||
        current.kind === 'services' ||
        current.kind === 'all' ||
        current.kind === 'assistant') && (
        <form
          onSubmit={handleAssistantSubmit}
          className="flex items-center gap-2 border-b border-slate-200 bg-white px-3.5 py-2.5 shrink-0"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search service or ask query (தமிழ் / Eng)..."
              className="w-full rounded-full border border-slate-300 bg-slate-50 py-2 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#128c55] focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            aria-label="Ask assistant"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#25D366] to-[#128C7E] text-white shadow hover:brightness-105 transition-all shrink-0"
          >
            {query.trim() ? <Send className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>
        </form>
      )}

      {/* Body */}
      <div className="chat-pattern flex-1 p-3.5 sm:p-4">
        {loading && <LoadingState label="Loading applications..." />}
        {!loading && error && <ErrorState message={error} onRetry={loadCatalog} />}

        {/* Instant Live Search Results */}
        {!loading && !error && isLiveSearching && (
          <div className="space-y-2.5 animate-view-in">
            <div className="flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
              <span>"{query.trim()}" — {instantMatches.length} matching service(s)</span>
              <button type="button" onClick={() => setQuery('')} className="rounded bg-white px-2 py-0.5 border border-emerald-200">
                Clear
              </button>
            </div>
            {instantMatches.length > 0 ? (
              <div className="space-y-2">
                {instantMatches.map((srv) => {
                  const cat = categories.find((c) => c.id === srv.categoryId);
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => handleOpenService(srv)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-emerald-300/80 bg-white px-3.5 py-3 text-left shadow-xs hover:bg-emerald-50/50 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-slate-900">📄 {srv.title}</p>
                        {srv.titleTa && <p className="text-xs font-semibold text-[#059669]">{srv.titleTa}</p>}
                        {cat && <p className="text-[10px] text-slate-500 mt-0.5">{cat.nameTa || cat.name}</p>}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs font-extrabold text-[#128c55]">{formatINR(srv.fee)}</span>
                        <ChevronRight className="h-4 w-4 text-[#128c55]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-5 text-center space-y-2.5">
                <p className="text-xs font-semibold text-slate-600">No direct match for "{query.trim()}".</p>
                <Button size="sm" onClick={() => handleAssistantSubmit()}>
                  <Sparkles className="h-3.5 w-3.5" /> Ask Assistant
                </Button>
              </div>
            )}
          </div>
        )}

        {/* LEVEL 1: Categories + 2.35:1 Ad Carousel */}
        {!loading && !error && !isLiveSearching && current.kind === 'categories' && (
          <div className="space-y-3 animate-view-in">
            <div className="rounded-2xl border border-emerald-200 bg-white p-3.5 shadow-xs space-y-2.5">
              {/* 2.35:1 Chatbot Ad Carousel */}
              {ads.length > 0 && (
                <div
                  onMouseEnter={() => setAdPaused(true)}
                  onMouseLeave={() => setAdPaused(false)}
                  className="relative w-full aspect-[2.35/1] overflow-hidden rounded-xl border border-emerald-300 bg-[#043831]"
                >
                  <div
                    className="flex h-full transition-transform duration-500 ease-out"
                    style={{
                      width: `${ads.length * 100}%`,
                      transform: `translateX(-${adIndex * (100 / ads.length)}%)`,
                    }}
                  >
                    {ads.map((ad) => {
                      const href = safeExternalHref(ad.targetUrl);
                      return (
                        <div
                          key={ad.id}
                          style={{ width: `${100 / ads.length}%` }}
                          className="h-full shrink-0 cursor-pointer"
                          onClick={() => {
                            if (!href) return;
                            if (href.startsWith('/')) navigate(href);
                            else window.open(href, '_blank', 'noopener,noreferrer');
                          }}
                        >
                          {ad.imageUrl ? (
                            <img src={ad.imageUrl} alt={ad.title} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-r from-[#075e54] to-[#128c55] p-4 text-center text-white">
                              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide mb-1">
                                Featured
                              </span>
                              <p className="text-sm sm:text-base font-extrabold leading-snug">{ad.title}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {ads.length > 1 && (
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5 rounded-full bg-black/40 px-2 py-1">
                      {ads.map((a, idx) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAdIndex(idx);
                          }}
                          className={`h-1.5 rounded-full transition-all ${idx === adIndex ? 'w-4 bg-emerald-400' : 'w-1.5 bg-white/50'}`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {settings?.welcomeBannerUrl && ads.length === 0 && (
                <img
                  src={settings.welcomeBannerUrl}
                  alt="Welcome banner"
                  className="h-32 w-full rounded-xl object-cover"
                />
              )}
              <p className="text-sm font-bold text-slate-900">
                {settings?.welcomeMessageTa || 'வணக்கம்! தேவையான சேவையைத் தேர்ந்தெடுக்கவும்:'}
              </p>
              <p className="text-xs text-slate-500">
                Tap a category below or search above to view documents, fees &amp; apply online.
              </p>
            </div>

            {flows.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {flows.map((node, idx) => {
                  const accentCls = CATEGORY_PALETTES[idx % CATEGORY_PALETTES.length];
                  const childCount = (node.children || []).filter((c) => c.status !== 'disabled').length;
                  const linkedSrv = node.linkedServiceId
                    ? services.find((s) => s.id === node.linkedServiceId)
                    : undefined;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => handleOpenFlowNode(node)}
                      className={`group flex items-center justify-between gap-2 rounded-xl border-2 bg-white px-3.5 py-3 text-left shadow-xs transition-colors ${accentCls}`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-slate-900 group-hover:text-[#0f7a49]">
                          {node.titleTa || node.title}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {node.titleTa ? `${node.title} · ` : ''}
                          {childCount > 0
                            ? `${childCount} option(s)`
                            : linkedSrv
                            ? `Fee ${formatINR(linkedSrv.fee)}`
                            : node.response
                            ? 'View Details'
                            : 'Open'}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-[#128c55] shrink-0" />
                    </button>
                  );
                })}
              </div>
            ) : categories.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                No categories available yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {categories.map((cat, idx) => {
                  const accentCls = CATEGORY_PALETTES[idx % CATEGORY_PALETTES.length];
                  const { primary, secondary } = splitBilingualTitle(cat.nameTa || cat.name);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => pushView({ kind: 'services', categoryId: cat.id })}
                      className={`group flex items-center justify-between gap-2 rounded-xl border-2 bg-white px-3.5 py-3 text-left shadow-xs transition-colors ${accentCls}`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-slate-900 group-hover:text-[#0f7a49]">
                          {primary}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {secondary || (cat.nameTa ? cat.name : '')}
                          {(secondary || cat.nameTa) ? ' · ' : ''}
                          {serviceCountByCat[cat.id] || 0} service(s)
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-[#128c55] shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* DYNAMIC NESTED FLOW NODE VIEW */}
        {!loading && !error && !isLiveSearching && current.kind === 'flow' && activeFlowNode && (() => {
          const childNodes = (activeFlowNode.children || []).filter((c) => c.status !== 'disabled');
          const linkedSrv = activeFlowNode.linkedServiceId
            ? services.find((s) => s.id === activeFlowNode.linkedServiceId)
            : undefined;
          return (
            <div className="space-y-3 animate-view-in">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={goBack}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0f7a49] hover:bg-emerald-50 shadow-xs"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </button>
                {linkedSrv && (
                  <button
                    type="button"
                    onClick={() => handleOpenService(linkedSrv)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#128c55] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0f7a49] shadow-xs"
                  >
                    <FileCheck2 className="h-3.5 w-3.5" /> Apply ({formatINR(linkedSrv.fee)})
                  </button>
                )}
              </div>

              {activeFlowNode.description && !activeFlowNode.response && (
                <div className="rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-xs">
                  {activeFlowNode.description}
                </div>
              )}

              {/* Child Sub-Options (unlimited nesting) */}
              {childNodes.length > 0 && (
                <div className="space-y-2">
                  {childNodes.map((child) => {
                    const cSrv = child.linkedServiceId
                      ? services.find((s) => s.id === child.linkedServiceId)
                      : undefined;
                    const grandCount = (child.children || []).filter((g) => g.status !== 'disabled').length;
                    return (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => handleOpenFlowNode(child)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-emerald-200/90 bg-white px-4 py-3 text-left shadow-xs hover:border-[#128c55] hover:bg-emerald-50/40 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-bold text-slate-900">👉 {child.buttonText || child.title}</p>
                            {cSrv?.comingSoon && <Badge tone="amber">Soon</Badge>}
                          </div>
                          {child.titleTa && <p className="text-xs text-[#128c55] font-medium pl-5">{child.titleTa}</p>}
                          <p className="text-[11px] text-slate-500 mt-0.5 pl-5">
                            {grandCount > 0
                              ? `${grandCount} sub-option(s)`
                              : cSrv?.processingTime || child.description || 'Tap to view details'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {cSrv && <span className="text-xs font-extrabold text-[#128c55]">{formatINR(cSrv.fee)}</span>}
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Final Response Card */}
              {activeFlowNode.response && (
                <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm space-y-3">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    {activeFlowNode.response.title}
                  </h2>
                  <RichJobDetails content={activeFlowNode.response.description} />
                  {(activeFlowNode.response.actions || []).length > 0 && (
                    <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 pt-2 border-t border-slate-100">
                      {activeFlowNode.response.actions.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => handleFlowAction(act, activeFlowNode.linkedServiceId)}
                          className={`inline-flex flex-1 min-w-[160px] items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold text-white transition-colors ${
                            act.type === 'open_form'
                              ? 'bg-[#128c55] hover:bg-[#0f7a49]'
                              : act.type === 'url'
                              ? 'bg-blue-600 hover:bg-blue-700'
                              : 'bg-[#25D366] hover:bg-[#1fa851]'
                          }`}
                        >
                          {act.type === 'open_form' ? (
                            <FileCheck2 className="h-4 w-4" />
                          ) : act.type === 'url' ? (
                            <ArrowRight className="h-4 w-4" />
                          ) : act.type === 'whatsapp_msg' ? (
                            <MessageCircle className="h-4 w-4" />
                          ) : (
                            <Share2 className="h-4 w-4" />
                          )}
                          {act.buttonText}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {childNodes.length === 0 && !activeFlowNode.response && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-2 shadow-xs">
                  <p className="text-sm font-medium text-slate-600">
                    No options or response configured for this step yet.
                  </p>
                  <Button size="sm" variant="outline" onClick={goBack}>
                    <ArrowLeft className="h-3.5 w-3.5" /> Back
                  </Button>
                </div>
              )}
            </div>
          );
        })()}

        {/* LEVEL 2: Services List */}
        {!loading &&
          !error &&
          !isLiveSearching &&
          (current.kind === 'services' || current.kind === 'all') && (
            <div className="space-y-3 animate-view-in">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={goBack}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0f7a49] hover:bg-emerald-50 shadow-xs"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </button>
                <span className="text-xs font-semibold text-slate-600">
                  {listToRender.length} item(s)
                </span>
              </div>

              {listToRender.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-3 shadow-xs">
                  <p className="text-sm font-medium text-slate-600">
                    No applications are published in this category yet.
                  </p>
                  <Button size="sm" variant="outline" onClick={goBack}>
                    <ArrowLeft className="h-3.5 w-3.5" /> Back
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {listToRender.map((srv) => (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => handleOpenService(srv)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-emerald-200/90 bg-white px-4 py-3 text-left shadow-xs hover:border-[#128c55] hover:bg-emerald-50/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold text-slate-900">👉 {srv.title}</p>
                          {srv.comingSoon && <Badge tone="amber">Soon</Badge>}
                        </div>
                        {srv.titleTa && <p className="text-xs text-[#128c55] font-medium pl-5">{srv.titleTa}</p>}
                        {srv.processingTime && (
                          <p className="text-[11px] text-slate-500 mt-0.5 pl-5">{srv.processingTime}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-extrabold text-[#128c55]">{formatINR(srv.fee)}</span>
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

        {/* SMART ASSISTANT VIEW */}
        {!loading && !error && current.kind === 'assistant' && assistantReply && (
          <div className="space-y-3 animate-view-in">
            {/* User bubble */}
            <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-[#dcf8c6] px-3.5 py-2 text-sm font-medium text-slate-900 shadow-xs">
              {current.query}
            </div>

            {/* Assistant reply card */}
            <div className="rounded-2xl rounded-tl-sm border border-slate-200 border-l-4 border-l-[#128c55] bg-white p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#075e54]">
                  <Bot className="h-4 w-4" /> Subi Assistant
                </span>
                <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#059669]">● Online</span>
              </div>

              {assistantReply.kind === 'greeting' && (
                <div className="space-y-2.5">
                  <p className="text-sm font-bold text-[#065f46]">
                    {settings?.welcomeMessageTa || 'வணக்கம்! உங்களுக்கு எப்படி உதவலாம்?'}
                  </p>
                  <p className="text-xs text-slate-600">{settings?.welcomeMessage}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {categories.slice(0, 5).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => pushView({ kind: 'services', categoryId: cat.id })}
                        className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-[#065f46] hover:bg-emerald-100"
                      >
                        {cat.nameTa || cat.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {assistantReply.kind === 'contact' && (
                <div className="space-y-2.5 text-xs text-slate-700">
                  <p className="text-sm font-extrabold text-[#065f46]">Contact &amp; Working Hours</p>
                  {siteSettings?.contact?.workingHours && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                      <strong className="block text-slate-900">🕒 Working Hours</strong>
                      <span>{siteSettings.contact.workingHours}</span>
                    </div>
                  )}
                  {fullAddress && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                      <strong className="block text-slate-900">📍 Address</strong>
                      <span>{fullAddress}</span>
                    </div>
                  )}
                  {siteSettings?.contact?.phone && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                      <strong className="block text-slate-900">📞 Phone / WhatsApp</strong>
                      <span>{siteSettings.contact.phone}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-[#065f46]"
                      >
                        <MapPin className="h-3.5 w-3.5" /> Directions
                      </a>
                    )}
                    <a
                      href={buildWhatsAppLink('வணக்கம் Subi Online Service, எனக்கு உதவி தேவை.')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-xs font-bold text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> Chat on WhatsApp
                    </a>
                  </div>
                </div>
              )}

              {assistantReply.kind === 'fees' && (
                <div className="space-y-2">
                  <p className="text-sm font-extrabold text-[#065f46]">Service Fees Summary</p>
                  <p className="text-xs text-slate-600">Select any service below to view exact charges &amp; required documents:</p>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto slim-scroll">
                    {services.slice(0, 8).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleOpenService(s)}
                        className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs hover:border-[#128c55]"
                      >
                        <span className="font-bold text-slate-800 truncate pr-2">{s.title}</span>
                        <span className="font-extrabold text-[#128c55] shrink-0">{formatINR(s.fee)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {assistantReply.kind === 'matches' && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-600">
                    {assistantReply.isBusiness
                      ? '🏢 Business & MSME Services available:'
                      : `Found ${assistantReply.items.length} matching service(s):`}
                  </p>
                  {assistantReply.items.map((srv) => (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => handleOpenService(srv)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50/40 px-3 py-2.5 text-left hover:bg-emerald-50"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">📄 {srv.title}</p>
                        {srv.titleTa && <p className="text-xs text-[#059669]">{srv.titleTa}</p>}
                      </div>
                      <span className="text-xs font-extrabold text-[#128c55] shrink-0">{formatINR(srv.fee)}</span>
                    </button>
                  ))}
                </div>
              )}

              {assistantReply.kind === 'fallback' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-600">
                    {settings?.fallbackMessage || `No exact match found for "${current.query}". Try a popular service below or ask us on WhatsApp:`}
                  </p>
                  <div className="space-y-1.5">
                    {assistantReply.suggestions.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleOpenService(s)}
                        className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-bold text-slate-800 hover:border-[#128c55]"
                      >
                        <span>📄 {s.title}</span>
                        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                      </button>
                    ))}
                  </div>
                  <a
                    href={buildWhatsAppLink(`வணக்கம் Subi Online Service, "${current.query}" பற்றி தகவல் தேவை.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#25D366] to-[#128C7E] px-4 py-2.5 text-xs font-extrabold text-white"
                  >
                    <MessageCircle className="h-4 w-4" /> Ask on WhatsApp
                  </a>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={goHome}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#075e54] bg-white py-2 text-xs font-extrabold text-[#075e54] hover:bg-emerald-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Main Categories
            </button>
          </div>
        )}

        {/* LEVEL 3: Service Details */}
        {!loading && !error && current.kind === 'detail' && activeService && (() => {
          const srv = activeService;
          const chosenOptId = selectedOption[srv.id] || srv.chatbotOptions?.[0]?.id;
          const chosenOpt = srv.chatbotOptions?.find((o) => o.id === chosenOptId);
          const computedFee = Math.max(0, (srv.fee || 0) + (chosenOpt?.feeDelta || 0));
          const shareHref = buildSectionWhatsAppShareUrl({
            type: 'service',
            title: srv.titleTa ? `${srv.title} (${srv.titleTa})` : srv.title,
            text: `Fee: ${formatINR(computedFee)}${srv.processingTime ? `\nProcessing: ${srv.processingTime}` : ''}`,
            url: `${window.location.origin}/services/${srv.slug || srv.id}`,
            headerOverride: siteSettings?.general?.shareTemplates?.serviceHeader,
            footerOverride: siteSettings?.general?.shareTemplates?.footerText,
            supportPhone: supportDigits,
          });

          return (
            <div className="space-y-3 animate-view-in">
              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0f7a49] hover:bg-emerald-50 shadow-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to List
              </button>

              <div className="rounded-2xl border-t-4 border-t-[#128c55] border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-3.5">
                {srv.imageUrl && (
                  <img
                    src={srv.imageUrl}
                    alt={srv.title}
                    className="h-44 w-full rounded-xl object-cover border border-slate-200"
                  />
                )}

                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-extrabold text-slate-900">{srv.title}</h2>
                      {srv.comingSoon && <Badge tone="amber">Coming Soon</Badge>}
                    </div>
                    {srv.titleTa && <p className="text-xs font-semibold text-[#128c55] mt-0.5">{srv.titleTa}</p>}
                  </div>
                  <Badge tone="teal">
                    <IndianRupee className="h-3 w-3" />
                    {formatINR(computedFee)}
                  </Badge>
                </div>

                {/* Supports both plain text and custom markdown/tables */}
                <RichJobDetails content={srv.description} compact />

                {srv.processingTime && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                    <Clock className="h-3.5 w-3.5 text-[#128c55]" /> {srv.processingTime}
                  </p>
                )}

                {srv.eligibility && srv.eligibility.length > 0 && (
                  <div className="space-y-1 text-xs text-slate-700">
                    <p className="font-bold uppercase tracking-wide text-slate-800">Eligibility</p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {srv.eligibility.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {srv.instructions && srv.instructions.length > 0 && (
                  <div className="space-y-1 text-xs text-slate-600">
                    <p className="font-bold uppercase tracking-wide text-slate-800">Instructions</p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {srv.instructions.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {srv.chatbotOptions && srv.chatbotOptions.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-800">Select Option</p>
                    {srv.chatbotOptions.map((opt) => (
                      <label
                        key={opt.id}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                          chosenOptId === opt.id
                            ? 'border-[#128c55] bg-emerald-50 text-emerald-950'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`opt_${srv.id}`}
                            checked={chosenOptId === opt.id}
                            onChange={() => setSelectedOption((prev) => ({ ...prev, [srv.id]: opt.id }))}
                            className="accent-[#128c55]"
                          />
                          <span>
                            <strong className="block">{opt.label}</strong>
                            {opt.description && <span className="text-[11px] opacity-80">{opt.description}</span>}
                          </span>
                        </span>
                        {opt.feeDelta ? (
                          <span className="font-bold">
                            {opt.feeDelta > 0 ? `+₹${opt.feeDelta}` : `-₹${Math.abs(opt.feeDelta)}`}
                          </span>
                        ) : null}
                      </label>
                    ))}
                  </div>
                )}

                {srv.requiredDocs?.length > 0 && (
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3 space-y-1">
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#0f7a49]">
                      <FileCheck2 className="h-3.5 w-3.5" /> Required Documents
                    </p>
                    <ul className="space-y-0.5 text-xs text-slate-700 list-disc pl-4">
                      {srv.requiredDocs.map((d) => (
                        <li key={d.id}>
                          <span className="font-medium">{d.label}</span>
                          {d.labelTa ? ` (${d.labelTa})` : ''}
                          {d.required ? <span className="text-rose-600"> *</span> : ' (Optional)'}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  {!srv.comingSoon && (
                    <Button
                      size="lg"
                      className="flex-1"
                      onClick={() =>
                        pushView({
                          kind: 'apply',
                          serviceId: srv.id,
                          selectedOptionId: chosenOptId,
                        })
                      }
                    >
                      Apply Now ({formatINR(computedFee)})
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  )}
                  <a
                    href={shareHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Share on WhatsApp"
                    aria-label="Share on WhatsApp"
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 text-xs font-bold text-white hover:brightness-95 shrink-0"
                  >
                    <Share2 className="h-4 w-4" />
                    {srv.comingSoon && <span>Share on WhatsApp</span>}
                  </a>
                </div>
              </div>
            </div>
          );
        })()}

        {/* LEVEL 4: 3-Step Application Wizard */}
        {!loading && !error && current.kind === 'apply' && activeService && (
          <div className="space-y-3 animate-view-in">
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0f7a49] hover:bg-emerald-50 shadow-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Details
            </button>

            <div className="rounded-2xl border-t-4 border-t-[#128c55] border border-emerald-200 bg-white p-4 sm:p-5 shadow-sm">
              <DynamicFormRenderer
                service={activeService}
                selectedOptionId={current.selectedOptionId}
                initialName={user.displayName}
                initialPhone={user.phone}
                paymentUpiId={siteSettings?.general?.paymentUpiId}
                paymentInstructions={siteSettings?.general?.paymentInstructions}
                stepped
                submitting={submitting}
                onSubmit={(payload) =>
                  handleInlineSubmit(activeService, current.selectedOptionId, payload)
                }
              />
            </div>
          </div>
        )}

        {/* LEVEL 5: Bilingual Pending Confirmation & Receipt */}
        {!loading && !error && current.kind === 'success' && (
          <div className="rounded-2xl border border-emerald-300 bg-white p-5 shadow-sm space-y-4 animate-view-in">
            {/* Tamil / English Toggle */}
            <div className="mx-auto flex w-48 rounded-full bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setReceiptLang('ta')}
                className={`flex-1 rounded-full py-1 text-xs font-bold transition-colors ${receiptLang === 'ta' ? 'bg-[#128c55] text-white' : 'text-slate-600'}`}
              >
                தமிழ்
              </button>
              <button
                type="button"
                onClick={() => setReceiptLang('en')}
                className={`flex-1 rounded-full py-1 text-xs font-bold transition-colors ${receiptLang === 'en' ? 'bg-[#128c55] text-white' : 'text-slate-600'}`}
              >
                English
              </button>
            </div>

            <div className="text-center space-y-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-2xl">
                ⏳
              </div>
              {receiptLang === 'ta' ? (
                <>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    உங்களது விண்ணப்பம் <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">Pending</span> நிலையில் உள்ளது
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    காத்திருக்கவும். எங்கள் குழுவினர் சரிபார்த்து WhatsApp மூலம் தொடர்புகொள்வார்கள்.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Your application is <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">Pending</span>
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Our team will review your submission and contact you via WhatsApp.
                  </p>
                </>
              )}
            </div>

            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Reference ID</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-slate-900">{current.application.id}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(current.application.id).catch(() => {});
                      setCopiedRef(true);
                      window.setTimeout(() => setCopiedRef(false), 1600);
                    }}
                    className="rounded bg-white px-1.5 py-0.5 border border-emerald-200 text-[#0f7a49]"
                    aria-label="Copy Reference ID"
                  >
                    {copiedRef ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  </button>
                </div>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-600">Service</span>
                <span className="font-bold text-slate-900 text-right">{current.application.serviceTitle}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-600">Fee / Payment</span>
                <span className="font-bold text-[#0f7a49]">
                  {formatINR(current.application.feeAmount)} ({current.application.paymentStatus})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-600">Documents Uploaded</span>
                <span className="font-semibold text-slate-900">{current.application.documents?.length || 0}</span>
              </div>
            </div>

            {supportIntl && (
              <div className="space-y-2">
                <a
                  href={buildWhatsAppLink(`வணக்கம் Subi Online Service, என் விண்ணப்ப எண்: ${current.application.id} (${current.application.serviceTitle}).`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#25D366] to-[#128C7E] py-2.5 text-xs font-extrabold text-white shadow"
                >
                  <MessageCircle className="h-4 w-4" />
                  Official WhatsApp: {displaySupportPhone}
                </a>
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-800">
                  {receiptLang === 'ta'
                    ? `⚠️ வேறு எண்ணிலிருந்து பணம் / GPay கேட்பவர்களை நம்ப வேண்டாம். ${displaySupportPhone} எண்ணை மட்டும் தொடர்புகொள்ளவும்.`
                    : `⚠️ Do not pay unknown callers. Contact only ${displaySupportPhone} for updates.`}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <Button onClick={() => navigate('/account')} className="flex-1">
                {receiptLang === 'ta' ? 'நிலையைப் பார்க்க' : 'Track Status'}
              </Button>
              <Button variant="outline" onClick={() => printReceipt(current.application)}>
                <Printer className="h-4 w-4" /> Print
              </Button>
              <Button variant="ghost" onClick={goHome}>
                Home
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
