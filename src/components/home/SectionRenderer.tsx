import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Fingerprint,
  Headphones,
  IdCard,
  LayoutGrid,
  Mail,
  MapPin,
  Phone,
  Plus,
  Printer,
  Search,
  Send,
  Share2,
  Vote,
  X,
} from 'lucide-react';
import type {
  ContactSettings,
  HomeBannerSlide,
  HomeSection,
  JobPosting,
  ServiceCategory,
  ServiceItem,
  UpdateItem,
} from '../../types';
import {
  buildWhatsAppShareUrl,
  cn,
  formatDate,
  formatINR,
  safeExternalHref,
} from '../../lib/utils';
import { applicationService, type PublicApplicationStatusItem } from '../../services/apiServices';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../ui/Primitives';
import { DynamicIcon } from '../ui/DynamicIcon';
import { ImageLightbox, type LightboxItem } from '../ui/ImageLightbox';
import { RichJobDetails } from '../jobs/RichJobDetails';

function Wrap({ compact, children }: { compact?: boolean; children: React.ReactNode }) {
  return (
    <section className={cn(compact ? 'py-2 px-2.5' : 'py-2 px-3 sm:px-5')}>
      <div className={cn('mx-auto', compact ? 'max-w-full' : 'max-w-2xl')}>{children}</div>
    </section>
  );
}

const SERVICE_CATEGORIES = [
  { id: 'sc_esevai', label: 'e-Sevai Certificates', labelTa: 'இ-சேவை சான்றிதழ்கள்', icon: FileCheck2, href: '/services?category=cat_esevai' },
  { id: 'sc_aadhaar', label: 'Aadhaar Services', labelTa: 'ஆதார் சேவைகள்', icon: Fingerprint, href: '/services?category=cat_aadhaar' },
  { id: 'sc_pan', label: 'PAN Card Services', labelTa: 'PAN கார்டு சேவைகள்', icon: IdCard, href: '/services?category=cat_pan' },
  { id: 'sc_voter', label: 'Voter ID Services', labelTa: 'வாக்காளர் அட்டை', icon: Vote, href: '/services?category=cat_voter' },
  { id: 'sc_ration', label: 'Ration Card Services', labelTa: 'ரேஷன் கார்டு சேவைகள்', icon: CreditCard, href: '/services?category=cat_ration' },
  { id: 'sc_jobs', label: 'Job Information', labelTa: 'வேலைவாய்ப்பு தகவல்', icon: Briefcase, href: '/jobs' },
  { id: 'sc_pvc', label: 'PVC Card Printing', labelTa: 'PVC கார்டு பிரிண்டிங்', icon: Printer, href: '/services?q=PVC' },
  { id: 'sc_other', label: 'Other Services', labelTa: 'இதர சேவைகள்', icon: LayoutGrid, href: '/services' },
];

function TrackStatusModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<PublicApplicationStatusItem[] | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResults(null);
    try {
      setLoading(true);
      const list = await applicationService.lookupStatus(phone.trim(), dob.trim());
      setResults(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch status.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5 animate-view-in"
      role="dialog"
      aria-modal="true"
      aria-label="Track Application Status"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-emerald-100 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close tracker"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-[#0c8a43]">
            <Search className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Track Application</h3>
            <p className="text-xs text-slate-500">Enter mobile number &amp; date of birth</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-xs font-bold text-slate-700">Mobile Number</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile number"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0c8a43] focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700">Date of Birth</label>
            <input
              type="date"
              required
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0c8a43] focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#0c8a43] py-2.5 text-sm font-extrabold text-white shadow hover:bg-[#097337] disabled:opacity-60"
          >
            {loading ? 'Checking...' : 'Check Status'}
          </button>
        </form>

        {error && (
          <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}

        {results && (
          <div className="space-y-2 max-h-56 overflow-y-auto slim-scroll">
            {results.length === 0 ? (
              <p className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-3 text-center text-xs text-slate-600">
                No matching applications found.
              </p>
            ) : (
              results.map((item) => (
                <div key={item.id} className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-slate-900 truncate">{item.serviceTitle}</p>
                    <span className="rounded-full bg-[#0c8a43] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      {item.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-slate-600">{item.id}</p>
                  {item.adminNotes && <p className="text-[11px] text-slate-700">{item.adminNotes}</p>}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function HeroDashboardModel({
  section,
  services,
  jobs,
  updates,
  preview,
  compact,
}: {
  section: HomeSection;
  services: ServiceItem[];
  jobs: JobPosting[];
  updates: UpdateItem[];
  preview?: boolean;
  compact?: boolean;
}) {
  const { user } = useAuth();
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [hideStats, setHideStats] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [trackOpen, setTrackOpen] = useState(false);

  const activeJobsCount = jobs.filter((j) => j.status === 'published').length;
  const firstName = user?.displayName?.split(' ')[0] || 'Citizen';
  const avatarSrc = user?.photoURL || '/uploads/branding/subi_logo.svg';

  const slides = useMemo<HomeBannerSlide[]>(() => {
    if (section.slides && section.slides.length > 0) {
      return section.slides.filter((s) => Boolean(s.imageUrl || s.mobileImageUrl));
    }
    const img = section.imageUrl || section.mobileImageUrl || '/uploads/home/demo_hero_desktop.jpg';
    return [
      {
        id: 'default_banner',
        imageUrl: img,
        title: section.title || 'Apply Online Fast',
        subtitle: section.description || 'Certificates, IDs & Govt Job Alerts in one place.',
        ctaLabel: 'Open Now',
        ctaHref: '/services',
      },
    ];
  }, [section]);

  const safeIdx = slides.length > 0 ? slideIdx % slides.length : 0;
  const activeSlide = slides[safeIdx];

  const lightboxItems = useMemo<LightboxItem[]>(
    () =>
      slides.map((s) => ({
        imageUrl: s.imageUrl || s.mobileImageUrl || '',
        title: s.title,
        subtitle: s.subtitle,
        badge: s.badge,
        ctaLabel: s.ctaLabel || 'Explore Services',
        ctaHref: s.ctaHref || '/services',
      })),
    [slides]
  );

  return (
    <Wrap compact={compact}>
      <div className="space-y-3 pt-1">
        {/* 1. Greeting Row with 3 Circular Utility Icons */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={avatarSrc}
              alt={firstName}
              className="h-10 w-10 rounded-full border border-emerald-200 bg-white p-0.5 object-contain shrink-0"
            />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm sm:text-base font-extrabold text-slate-900">
                {lang === 'ta' ? `வணக்கம், ${firstName}` : `Hello, ${firstName}`}
              </p>
              <p className="truncate text-[11px] font-medium text-slate-500">
                {lang === 'ta' ? 'ஆன்லைன் இ-சேவை & வேலைவாய்ப்புகள்' : 'Apply services & track status easily.'}
              </p>
            </div>
          </div>

          {!preview && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setTrackOpen(true)}
                aria-label="Track application"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs hover:border-[#0c8a43] hover:text-[#0c8a43]"
              >
                <ClipboardList className="h-4 w-4" />
              </button>
              <Link
                to="/chatbot"
                aria-label="Support assistant"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs hover:border-[#0c8a43] hover:text-[#0c8a43]"
              >
                <Headphones className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('open-notifications'))}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs hover:border-[#0c8a43] hover:text-[#0c8a43]"
              >
                <Bell className="h-4 w-4" />
                {updates.length > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </button>
            </div>
          )}
        </div>

        {/* 2. Main Solid Vibrant Green Hero Card with 3 White Square Icon Actions */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#079447] via-[#05853d] to-[#046e32] p-5 text-white shadow-[0_10px_24px_rgba(5,133,61,0.28)]">
          {/* Subtle geometric background lines */}
          <svg
            aria-hidden="true"
            viewBox="0 0 360 180"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.1]"
            fill="none"
          >
            <rect x="18" y="20" width="90" height="58" rx="8" stroke="white" strokeWidth="1.5" />
            <circle cx="290" cy="48" r="34" stroke="white" strokeWidth="1.5" />
            <path d="M140 150L220 90L310 150" stroke="white" strokeWidth="1.5" />
            <polygon points="328,110 344,126 320,132" fill="white" />
            <polygon points="62,126 78,136 62,146" fill="white" />
          </svg>

          <div className="relative z-10 space-y-5">
            {/* Top row: Label + Language Pill */}
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-emerald-100/95">
                  {lang === 'ta' ? 'கிடைக்கும் சேவைகள்' : 'Available Services'}
                </p>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-white">
                    {hideStats
                      ? 'Subi e-Sevai'
                      : lang === 'ta'
                      ? `${services.length} சேவை · ${activeJobsCount} வேலை`
                      : `${services.length} Services · ${activeJobsCount} Jobs`}
                  </h1>
                  <button
                    type="button"
                    onClick={() => setHideStats((v) => !v)}
                    aria-label="Toggle count display"
                    className="text-emerald-100 hover:text-white"
                  >
                    {hideStats ? <Eye className="h-4.5 w-4.5" /> : <EyeOff className="h-4.5 w-4.5" />}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-extrabold text-[#05853d] shadow-sm hover:bg-emerald-50"
              >
                <span className="h-2 w-2 rounded-full bg-[#05853d]" />
                {lang === 'en' ? 'தமிழ்' : 'EN'}
              </button>
            </div>

            {/* 3 White Rounded-Square Icon Action Tiles (Exact Model Match!) */}
            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              <Link
                to={preview ? '#' : '/services'}
                onClick={(e) => preview && e.preventDefault()}
                className="group flex flex-col items-center gap-1.5"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#05853d] shadow-md transition-transform group-hover:scale-105">
                  <Plus className="h-5 w-5 stroke-[2.6]" />
                </span>
                <span className="text-[11px] sm:text-xs font-bold text-white">
                  {lang === 'ta' ? 'விண்ணப்பிக்க' : 'Apply Now'}
                </span>
              </Link>

              <Link
                to={preview ? '#' : '/chatbot'}
                onClick={(e) => preview && e.preventDefault()}
                className="group flex flex-col items-center gap-1.5"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#05853d] shadow-md transition-transform group-hover:scale-105">
                  <Send className="h-5 w-5" />
                </span>
                <span className="text-[11px] sm:text-xs font-bold text-white">
                  {lang === 'ta' ? 'உதவி மையம்' : 'Chatbot'}
                </span>
              </Link>

              <button
                type="button"
                disabled={preview}
                onClick={() => !preview && setTrackOpen(true)}
                className="group flex flex-col items-center gap-1.5"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#05853d] shadow-md transition-transform group-hover:scale-105">
                  <Search className="h-5 w-5 stroke-[2.4]" />
                </span>
                <span className="text-[11px] sm:text-xs font-bold text-white">
                  {lang === 'ta' ? 'நிலை அறிக' : 'Track'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* 3. Horizontal Mint Promo Banner with Real Demo Image */}
        {activeSlide && (
          <div className="ui-layer-2 relative overflow-hidden rounded-2xl p-3.5 sm:p-4">
            <div className="grid grid-cols-12 items-center gap-3">
              <div className="col-span-7 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#0c8a43]">
                  {activeSlide.badge || 'Subi – e seva'}
                </p>
                <h2 className="text-sm sm:text-lg font-black leading-tight text-[#074d26]">
                  {activeSlide.title}
                </h2>
                {activeSlide.subtitle && (
                  <p className="text-[11px] sm:text-xs text-slate-600 line-clamp-2">
                    {activeSlide.subtitle}
                  </p>
                )}
                {!preview && (
                  <Link
                    to={safeExternalHref(activeSlide.ctaHref || '/services') || '/services'}
                    className="inline-flex items-center gap-1 rounded-full bg-[#05853d] px-3.5 py-1 text-[11px] font-bold text-white hover:bg-[#046e32]"
                  >
                    {activeSlide.ctaLabel || 'Open here'} <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </div>

              <div className="col-span-5 flex justify-end">
                <button
                  type="button"
                  disabled={preview}
                  onClick={() => !preview && setLightboxIdx(safeIdx)}
                  className="overflow-hidden rounded-xl border border-emerald-200 bg-white shadow-xs cursor-zoom-in"
                  aria-label={`View banner: ${activeSlide.title}`}
                >
                  <img
                    src={activeSlide.imageUrl || activeSlide.mobileImageUrl}
                    alt={activeSlide.title}
                    className="h-24 sm:h-28 w-full object-cover"
                  />
                </button>
              </div>
            </div>

            {slides.length > 1 && (
              <div className="mt-2 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  {slides.map((s, i) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSlideIdx(i)}
                      aria-label={`Slide ${i + 1}`}
                      className={cn(
                        'h-1.5 rounded-full transition-all',
                        i === safeIdx ? 'w-4 bg-[#05853d]' : 'w-1.5 bg-emerald-200'
                      )}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSlideIdx((p) => (p - 1 + slides.length) % slides.length)}
                    aria-label="Previous"
                    className="rounded-md bg-white border border-emerald-200 p-1 text-[#05853d] hover:bg-emerald-50"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIdx((p) => (p + 1) % slides.length)}
                    aria-label="Next"
                    className="rounded-md bg-white border border-emerald-200 p-1 text-[#05853d] hover:bg-emerald-50"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4. Service Categories — Premium Green 2-Column Grid */}
        <div className="rounded-[20px] border border-[#D4E8DC] bg-[#FFFFFF] p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(16,92,53,0.05)] space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h3 className="text-[15px] font-bold tracking-[-0.01em] text-[#172B22]">
              {lang === 'ta' ? 'சேவை பிரிவுகள்' : 'Service Categories'}
            </h3>
            {!preview && (
              <Link
                to="/services"
                className="text-xs font-semibold text-[#167A45] hover:text-[#105C35] transition-colors"
              >
                {lang === 'ta' ? 'அனைத்தும்' : 'View All'}
              </Link>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {SERVICE_CATEGORIES.map(({ id, label, labelTa, icon: Icon, href }, idx) => (
              <Link
                key={id}
                to={preview ? '#' : href}
                onClick={(e) => preview && e.preventDefault()}
                className={cn(
                  'group flex h-full min-h-[76px] items-center justify-between gap-2 rounded-[16px] border border-[#CEE6D8] px-3 py-3 shadow-[0_2px_6px_rgba(16,92,53,0.045)] transition-colors hover:border-[#28A66A] hover:bg-[#EAF6EF] active:bg-[#EAF6EF]',
                  idx % 3 === 0 ? 'bg-[#F7FCF9]' : 'bg-[#FFFFFF]'
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-[#CEE6D8] bg-[#EAF6EF] text-[#167A45] transition-colors group-hover:bg-[#FFFFFF] group-hover:border-[#28A66A]/60">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.85} />
                  </span>
                  <span className="text-[12.5px] sm:text-[13px] font-semibold leading-snug text-[#105C35] line-clamp-2">
                    {lang === 'ta' ? labelTa : label}
                  </span>
                </div>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-[#28A66A] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#105C35]"
                  strokeWidth={2.2}
                />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {!preview && (
        <>
          <ImageLightbox
            items={lightboxItems}
            activeIndex={lightboxIdx}
            onChangeIndex={setLightboxIdx}
            onClose={() => setLightboxIdx(null)}
          />
          <TrackStatusModal open={trackOpen} onClose={() => setTrackOpen(false)} />
        </>
      )}
    </Wrap>
  );
}

function ServicesActivityList({
  section,
  services,
  preview,
  compact,
}: {
  section: HomeSection;
  services: ServiceItem[];
  categories?: ServiceCategory[];
  preview?: boolean;
  compact?: boolean;
}) {
  const baseServices = useMemo(() => {
    const selected =
      section.featuredServiceIds && section.featuredServiceIds.length > 0
        ? section.featuredServiceIds
            .map((id) => services.find((s) => s.id === id))
            .filter((s): s is ServiceItem => Boolean(s))
        : services.filter((s) => s.featured).slice(0, 6);
    return selected.length > 0 ? selected : services.slice(0, 6);
  }, [section.featuredServiceIds, services]);

  const [quickView, setQuickView] = useState<ServiceItem | null>(null);

  return (
    <Wrap compact={compact}>
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
            {section.title || 'Popular Services'}
          </h2>
          {!preview && (
            <Link to="/services" className="text-xs font-bold text-slate-600 hover:text-[#05853d]">
              View All
            </Link>
          )}
        </div>

        <div className="space-y-2">
          {baseServices.map((srv) => (
            <button
              key={srv.id}
              type="button"
              disabled={preview}
              onClick={() => !preview && setQuickView(srv)}
              className="ui-layer-1 flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left hover:border-[#05853d]/60 hover:bg-white/95 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {srv.imageUrl ? (
                  <img
                    src={srv.imageUrl}
                    alt={srv.title}
                    className="h-11 w-11 rounded-xl border border-slate-100 bg-emerald-50 object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-11 w-11 rounded-xl bg-emerald-50 text-[#05853d] items-center justify-center shrink-0">
                    <FileText className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-slate-900">{srv.title}</p>
                  <p className="truncate text-[11px] text-slate-500">
                    {srv.titleTa || srv.processingTime || 'Fast online filing'}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0 space-y-1">
                <p className="text-sm font-black tabular-nums text-slate-900">
                  {srv.comingSoon ? 'Soon' : formatINR(srv.fee)}
                </p>
                <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#05853d]">
                  {srv.comingSoon ? 'Upcoming' : 'Active'}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {!preview && quickView && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-5 animate-view-in"
          onClick={() => setQuickView(null)}
        >
          <div
            className="relative w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-3xl bg-white shadow-2xl p-5 space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQuickView(null)}
              className="absolute right-3.5 top-3.5 rounded-full bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="text-lg font-extrabold text-slate-900 pr-8">{quickView.title}</h3>
            {quickView.titleTa && (
              <p className="text-sm font-semibold text-[#05853d] -mt-2">{quickView.titleTa}</p>
            )}
            {quickView.imageUrl && (
              <img
                src={quickView.imageUrl}
                alt={quickView.title}
                className="w-full max-h-56 rounded-2xl border border-slate-200 object-contain bg-slate-50"
              />
            )}
            <div className="flex flex-wrap gap-2">
              <Badge tone="teal">
                {quickView.comingSoon ? 'Coming Soon' : `Fee: ${formatINR(quickView.fee)}`}
              </Badge>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                <Clock className="h-3 w-3" /> {quickView.processingTime || 'Fast'}
              </span>
            </div>
            <RichJobDetails content={quickView.description} compact />
            <div className="flex gap-2 pt-2">
              <Link
                to={`/services?service=${encodeURIComponent(quickView.slug || quickView.id)}`}
                onClick={() => setQuickView(null)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#05853d] py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#046e32]"
              >
                Apply Now <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={`/services/${encodeURIComponent(quickView.slug || quickView.id)}`}
                onClick={() => setQuickView(null)}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Details
              </Link>
            </div>
          </div>
        </div>
      )}
    </Wrap>
  );
}

function JobsActivityList({
  section,
  jobs,
  preview,
  compact,
}: {
  section: HomeSection;
  jobs: JobPosting[];
  preview?: boolean;
  compact?: boolean;
}) {
  const activeJobs = jobs.filter((j) => j.status === 'published').slice(0, 4);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const withImg = useMemo(() => activeJobs.filter((j) => Boolean(j.bannerUrl)), [activeJobs]);

  const lightboxItems = useMemo<LightboxItem[]>(
    () =>
      withImg.map((j) => ({
        imageUrl: j.bannerUrl || '',
        title: j.title,
        subtitle: `${j.companyName} · ${j.location}`,
        badge: j.deadline ? `Last Date: ${formatDate(j.deadline)}` : j.category,
        ctaLabel: 'View Details & Apply',
        ctaHref: `/jobs/${j.slug || j.id}`,
      })),
    [withImg]
  );

  return (
    <Wrap compact={compact}>
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
            {section.title || 'Latest Job Alerts'}
          </h2>
          {!preview && (
            <Link to="/jobs" className="text-xs font-bold text-slate-600 hover:text-[#05853d]">
              View All
            </Link>
          )}
        </div>

        <div className="space-y-2">
          {activeJobs.map((job) => {
            const imgIdx = withImg.findIndex((x) => x.id === job.id);
            const shareUrl = buildWhatsAppShareUrl(
              `${job.title}${job.deadline ? `\nLast Date: ${formatDate(job.deadline)}` : ''}\n${window.location.origin}/jobs/${job.slug || job.id}`
            );
            return (
              <div
                key={job.id}
                className="ui-layer-1 flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3 hover:border-[#05853d]/60 hover:bg-white/95 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {job.bannerUrl ? (
                    <button
                      type="button"
                      disabled={preview}
                      onClick={() => !preview && imgIdx >= 0 && setLightboxIdx(imgIdx)}
                      aria-label={`View poster for ${job.title}`}
                      className="h-11 w-11 rounded-xl border border-slate-100 bg-emerald-50 overflow-hidden shrink-0 cursor-zoom-in"
                    >
                      <img src={job.bannerUrl} alt={job.title} className="h-full w-full object-cover" />
                    </button>
                  ) : (
                    <div className="flex h-11 w-11 rounded-xl bg-emerald-50 text-[#05853d] items-center justify-center shrink-0">
                      <Briefcase className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <Link
                      to={preview ? '#' : `/jobs/${job.slug || job.id}`}
                      onClick={(e) => preview && e.preventDefault()}
                      className="block truncate text-sm font-extrabold text-slate-900 hover:text-[#05853d]"
                    >
                      {job.title}
                    </Link>
                    <p className="truncate text-[11px] text-slate-500">
                      {job.companyName} · {job.location}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0 space-y-1 flex flex-col items-end">
                  <span className="text-xs font-black tabular-nums text-slate-900">
                    {job.salary ? job.salary.split(' ')[0] : job.category}
                  </span>
                  <div className="flex items-center gap-1">
                    {job.deadline && (
                      <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#05853d]">
                        {formatDate(job.deadline)}
                      </span>
                    )}
                    {!preview && (
                      <a
                        href={shareUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Share job"
                        className="text-slate-400 hover:text-[#05853d]"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {!preview && (
        <ImageLightbox
          items={lightboxItems}
          activeIndex={lightboxIdx}
          onChangeIndex={setLightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </Wrap>
  );
}

function UpdatesActivityList({
  section,
  updates,
  preview,
  compact,
}: {
  section: HomeSection;
  updates: UpdateItem[];
  preview?: boolean;
  compact?: boolean;
}) {
  const shown = updates.slice(0, 4);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const withImg = useMemo(() => shown.filter((u) => Boolean(u.imageUrl)), [shown]);

  const lightboxItems = useMemo<LightboxItem[]>(
    () =>
      withImg.map((u) => ({
        imageUrl: u.imageUrl || '',
        title: u.title,
        subtitle: u.description,
        badge: u.category,
        ctaLabel: u.actionLabel || 'Open Info',
        ctaHref: u.actionUrl || '/updates',
      })),
    [withImg]
  );

  return (
    <Wrap compact={compact}>
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
            {section.title || 'Updates & Notices'}
          </h2>
          {!preview && (
            <Link to="/updates" className="text-xs font-bold text-slate-600 hover:text-[#05853d]">
              View All
            </Link>
          )}
        </div>

        <div className="space-y-2">
          {shown.map((u) => {
            const imgIdx = withImg.findIndex((x) => x.id === u.id);
            return (
              <button
                key={u.id}
                type="button"
                disabled={preview}
                onClick={() => !preview && imgIdx >= 0 && setLightboxIdx(imgIdx)}
                className="ui-layer-1 flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left hover:border-[#05853d]/60 hover:bg-white/95 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {u.imageUrl ? (
                    <img
                      src={u.imageUrl}
                      alt={u.title}
                      className="h-11 w-11 rounded-xl border border-slate-100 bg-emerald-50 object-cover shrink-0"
                    />
                  ) : (
                    <div className="flex h-11 w-11 rounded-xl bg-emerald-50 text-[#05853d] items-center justify-center shrink-0">
                      <Bell className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-slate-900">{u.title}</p>
                    <p className="truncate text-[11px] text-slate-500">{u.description}</p>
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <p className="text-[11px] font-bold text-slate-500">{formatDate(u.publishDate)}</p>
                  <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#05853d]">
                    {u.featured ? 'Featured' : 'Notice'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {!preview && (
        <ImageLightbox
          items={lightboxItems}
          activeIndex={lightboxIdx}
          onChangeIndex={setLightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </Wrap>
  );
}

export function HomeSectionRenderer({
  section,
  services,
  categories,
  jobs,
  updates,
  contact,
  preview = false,
  compact = false,
}: {
  section: HomeSection;
  services: ServiceItem[];
  categories?: ServiceCategory[];
  jobs: JobPosting[];
  updates: UpdateItem[];
  contact?: ContactSettings;
  preview?: boolean;
  compact?: boolean;
}) {
  if (section.type === 'hero') {
    return (
      <HeroDashboardModel
        section={section}
        services={services}
        jobs={jobs}
        updates={updates}
        preview={preview}
        compact={compact}
      />
    );
  }

  if (section.type === 'services_grid') {
    return (
      <ServicesActivityList
        section={section}
        services={services}
        categories={categories}
        preview={preview}
        compact={compact}
      />
    );
  }

  if (section.type === 'jobs_preview') {
    return <JobsActivityList section={section} jobs={jobs} preview={preview} compact={compact} />;
  }

  if (section.type === 'updates_preview') {
    return (
      <UpdatesActivityList
        section={section}
        updates={updates}
        preview={preview}
        compact={compact}
      />
    );
  }

  if (section.type === 'promo_banner' || section.type === 'custom_cta') {
    const img = section.imageUrl || section.mobileImageUrl;
    return (
      <Wrap compact={compact}>
        <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-r from-[#079447] to-[#046e32] text-white shadow-sm">
          {img && <img src={img} alt={section.title} className="w-full max-h-40 object-cover opacity-90" />}
          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-base font-extrabold">{section.title}</h2>
              {section.description && <p className="text-xs text-emerald-50">{section.description}</p>}
            </div>
            {!preview && section.buttons?.[0] && (
              <Link
                to={safeExternalHref(section.buttons[0].href) || '/chatbot'}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-[#05853d] hover:bg-emerald-50"
              >
                {section.buttons[0].label} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      </Wrap>
    );
  }

  if (section.type === 'stats') {
    return (
      <Wrap compact={compact}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(section.items || []).map((item) => (
            <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-xs">
              <p className="text-lg font-extrabold text-[#05853d]">{item.metric || '—'}</p>
              <p className="text-[11px] font-semibold text-slate-600">{item.title}</p>
            </div>
          ))}
        </div>
      </Wrap>
    );
  }

  if (section.type === 'about' || section.type === 'why_choose_us') {
    return (
      <Wrap compact={compact}>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <h2 className="text-base font-extrabold text-slate-900">{section.title}</h2>
          {section.description && <p className="text-xs text-slate-600">{section.description}</p>}
          <div className="grid sm:grid-cols-2 gap-2">
            {(section.items || []).map((item) => (
              <div key={item.id} className="flex items-start gap-2.5 rounded-xl bg-emerald-50/70 p-3">
                <DynamicIcon name={item.icon} className="h-4 w-4 text-[#05853d] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-slate-900">{item.title}</p>
                  <p className="text-[11px] text-slate-600">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Wrap>
    );
  }

  if (section.type === 'contact') {
    return (
      <Wrap compact={compact}>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-extrabold text-slate-900">{section.title}</h2>
            {contact?.address && (
              <p className="text-xs text-slate-600 inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#05853d]" /> {contact.address}, {contact.city} – {contact.pincode}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            {contact?.phone && (
              <a href={`tel:${contact.phone}`} className="inline-flex items-center gap-1.5 rounded-xl bg-[#05853d] px-3.5 py-2 text-white">
                <Phone className="h-3.5 w-3.5" /> {contact.phone}
              </a>
            )}
            {contact?.email && (
              <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[#05853d]">
                <Mail className="h-3.5 w-3.5" /> Email
              </a>
            )}
          </div>
        </div>
      </Wrap>
    );
  }

  return null;
}
