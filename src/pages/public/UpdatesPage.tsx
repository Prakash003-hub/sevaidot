import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, CheckCircle2, ChevronDown, ChevronUp, Megaphone, Phone, Search, Share2, Star } from 'lucide-react';
import { applicationService, updatesService, type PublicApplicationStatusItem } from '../../services/apiServices';
import { useSite } from '../../context/SiteContext';
import { APPLICATION_STATUS_META, PAYMENT_STATUS_META, buildSectionWhatsAppShareUrl, formatDate, getApiErrorMessage } from '../../lib/utils';
import { Badge, Button, EmptyState, ErrorState, FieldLabel, Input, LoadingState } from '../../components/ui/Primitives';
import { RichJobDetails } from '../../components/jobs/RichJobDetails';
import type { UpdateItem } from '../../types';

export function UpdatesPage() {
  const { settings } = useSite();
  const [updates, setUpdates] = useState<UpdateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCat, setSelectedCat] = useState('All');

  // Collapsible Phone + DOB Application Status Lookup
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupDob, setLookupDob] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupErr, setLookupErr] = useState('');
  const [lookupSearched, setLookupSearched] = useState(false);
  const [lookupResults, setLookupResults] = useState<PublicApplicationStatusItem[]>([]);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      setUpdates(await updatesService.getUpdates(false));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load updates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = lookupPhone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10 || !lookupDob) {
      setLookupErr('Enter a valid 10-digit mobile number and Date of Birth.');
      return;
    }
    try {
      setLookupErr('');
      setLookupBusy(true);
      const items = await applicationService.lookupStatus(digits, lookupDob);
      setLookupResults(items);
      setLookupSearched(true);
    } catch (err) {
      setLookupErr(getApiErrorMessage(err));
    } finally {
      setLookupBusy(false);
    }
  };

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(updates.map((u) => u.category).filter(Boolean)))],
    [updates]
  );

  const featured = updates.find((u) => u.featured);
  const filtered = updates.filter((u) => selectedCat === 'All' || u.category === selectedCat);
  const inlineAds = (settings?.ads?.items || []).filter(
    (ad) => ad.enabled && ad.placement === 'job_inline'
  );

  const shareUpdateUrl = (u: UpdateItem) =>
    buildSectionWhatsAppShareUrl({
      type: 'info',
      title: u.title,
      text: u.description.slice(0, 180),
      url: `${window.location.origin}/updates`,
      headerOverride: settings?.general?.shareTemplates?.infoHeader,
      footerOverride: settings?.general?.shareTemplates?.footerText,
      supportPhone: settings?.general?.supportWhatsApp || settings?.contact?.whatsapp,
    });

  return (
    <div className="pb-12">
      <div className="mx-auto max-w-4xl px-3 sm:px-6 pt-4 space-y-4">
        <div className="rounded-2xl border-t-4 border-t-[#128c55] border border-slate-200 bg-white p-4 shadow-sm flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Info &amp; Updates</h1>
            <p className="text-xs text-slate-500">Latest notices, guides &amp; application status check</p>
          </div>
          <Badge tone="teal">{updates.length}</Badge>
        </div>

        {/* Collapsible Phone + DOB Application Status Lookup */}
        <div className="rounded-2xl border border-emerald-200 bg-white shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setLookupOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-emerald-50/40 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#128c55] shrink-0" />
              <div>
                <p className="text-sm font-extrabold text-slate-900">Check Application Status</p>
                <p className="text-[11px] text-slate-500">விண்ணப்ப நிலையை அறிய (Phone + Date of Birth)</p>
              </div>
            </div>
            {lookupOpen ? <ChevronUp className="h-4 w-4 text-[#128c55]" /> : <ChevronDown className="h-4 w-4 text-[#128c55]" />}
          </button>

          {lookupOpen && (
            <div className="border-t border-slate-200 p-4 space-y-4 bg-slate-50/50 animate-view-in">
              <form onSubmit={handleLookup} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-5">
                  <FieldLabel label="Mobile Number" required />
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      type="tel"
                      maxLength={10}
                      placeholder="10-digit number"
                      className="pl-9"
                      value={lookupPhone}
                      onChange={(e) => setLookupPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      required
                    />
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <FieldLabel label="Date of Birth" required />
                  <Input type="date" value={lookupDob} onChange={(e) => setLookupDob(e.target.value)} required />
                </div>
                <div className="sm:col-span-3">
                  <Button type="submit" className="w-full" loading={lookupBusy}>
                    <Search className="h-4 w-4" /> Check
                  </Button>
                </div>
              </form>

              {lookupErr && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {lookupErr}
                </p>
              )}

              {lookupSearched && lookupResults.length === 0 && (
                <p className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-center text-xs font-semibold text-slate-500">
                  No applications matched this mobile number and date of birth.
                </p>
              )}

              {lookupResults.length > 0 && (
                <div className="space-y-2.5">
                  {lookupResults.map((item) => {
                    const st = APPLICATION_STATUS_META[item.status] || APPLICATION_STATUS_META.submitted;
                    const pm = PAYMENT_STATUS_META[item.paymentStatus] || PAYMENT_STATUS_META.unpaid;
                    return (
                      <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-mono text-[11px] text-slate-500">{item.id}</p>
                            <p className="text-sm font-extrabold text-slate-900">{item.serviceTitle}</p>
                            {item.selectedOption && <p className="text-xs text-slate-500">{item.selectedOption}</p>}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge tone={st.tone}>{st.label}</Badge>
                            <Badge tone={pm.tone}>{pm.label}</Badge>
                          </div>
                        </div>
                        {item.adminNotes && (
                          <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                            <strong>Note:</strong> {item.adminNotes}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400">Submitted: {formatDate(item.createdAt)}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {loading && <LoadingState label="Loading..." />}
        {!loading && error && <ErrorState message={error} onRetry={load} />}

        {!loading && !error && updates.length === 0 && (
          <EmptyState title="No published updates yet" />
        )}

        {!loading && !error && featured && (
          <div className="rounded-3xl bg-gradient-to-r from-navy-900 to-teal-800 text-white overflow-hidden shadow-lg grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 p-6 sm:p-8 space-y-3.5">
              <div className="flex items-center gap-2">
                <Badge tone="amber">
                  <Star className="h-3 w-3" /> Featured Update
                </Badge>
                <span className="text-xs text-teal-200">{formatDate(featured.publishDate)}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold">{featured.title}</h2>
              {/^(H[123]:|table:|img:|---|\s*[-*]\s)/m.test(featured.description || '') ? (
                <div className="rounded-xl bg-white/95 p-3.5 text-slate-800 shadow-xs">
                  <RichJobDetails content={featured.description} inlineAds={inlineAds} compact />
                </div>
              ) : (
                <p className="text-sm sm:text-base text-slate-200 leading-relaxed">{featured.description}</p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {featured.actionUrl && (
                  featured.actionUrl.startsWith('/') ? (
                    <Link
                      to={featured.actionUrl}
                      className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-400"
                    >
                      {featured.actionLabel || 'Learn More'} <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <a
                      href={featured.actionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-400"
                    >
                      {featured.actionLabel || 'Learn More'} <ArrowRight className="h-4 w-4" />
                    </a>
                  )
                )}
                <a
                  href={shareUpdateUrl(featured)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-bold text-white hover:brightness-95"
                >
                  <Share2 className="h-3.5 w-3.5" /> Share
                </a>
              </div>
            </div>
            {featured.imageUrl && (
              <div className="lg:col-span-5 bg-slate-900/20 flex items-center justify-center overflow-hidden">
                <img src={featured.imageUrl} alt={featured.title} className="w-full h-full max-h-80 lg:max-h-full object-cover" />
              </div>
            )}
          </div>
        )}

        {!loading && !error && updates.length > 0 && (
          <>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCat(cat)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    selectedCat === cat ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filtered.map((u) => (
                <article key={u.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                  {u.imageUrl && (
                    <div className="overflow-hidden border-b border-slate-200 bg-slate-50">
                      <img src={u.imageUrl} alt={u.title} className="w-full aspect-square object-cover" />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={u.featured ? 'teal' : 'navy'}>
                        <Megaphone className="h-3 w-3" /> {u.category}
                      </Badge>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Calendar className="h-3 w-3" /> {formatDate(u.publishDate)}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-navy-900">{u.title}</h3>
                    <div className="flex-1">
                      <RichJobDetails content={u.description} inlineAds={inlineAds} compact />
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                      {u.actionUrl ? (
                        u.actionUrl.startsWith('/') ? (
                          <Link to={u.actionUrl} className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-900">
                            {u.actionLabel || 'Open Link'} <ArrowRight className="h-4 w-4" />
                          </Link>
                        ) : (
                          <a href={u.actionUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-900">
                            {u.actionLabel || 'Open Link'} <ArrowRight className="h-4 w-4" />
                          </a>
                        )
                      ) : <span />}
                      <a
                        href={shareUpdateUrl(u)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-[#0f7a49] hover:bg-emerald-100"
                      >
                        <Share2 className="h-3 w-3" /> Share
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
