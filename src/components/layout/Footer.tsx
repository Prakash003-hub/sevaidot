import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Navigation,
  PhoneCall,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { SiteSettingsBundle } from '../../services/apiServices';
import { buildGoogleMapsDirectionsUrl, safeExternalHref } from '../../lib/utils';

export function Footer({ settings }: { settings: SiteSettingsBundle | null }) {
  const general = settings?.general;
  const contact = settings?.contact;
  const footer = settings?.footer;

  const showcaseItems = (settings?.ads?.items || []).filter(
    (ad) => ad.enabled && ad.placement === 'footer_square' && ad.imageUrl
  );

  const [currentIdx, setCurrentIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [zoomItem, setZoomItem] = useState<(typeof showcaseItems)[number] | null>(null);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (showcaseItems.length <= 1 || paused) return;
    const id = window.setInterval(() => {
      setCurrentIdx((prev) => (prev + 1) % showcaseItems.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, [showcaseItems.length, paused]);

  useEffect(() => {
    if (currentIdx >= showcaseItems.length && showcaseItems.length > 0) {
      setCurrentIdx(0);
    }
  }, [showcaseItems.length, currentIdx]);

  const phoneDigits = (contact?.whatsapp || general?.supportWhatsApp || contact?.phone || '').replace(/\D/g, '');
  const intlPhone = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits;
  const callDigits = (contact?.phone || phoneDigits).replace(/[^\d+]/g, '');
  const fullAddress = [contact?.address, contact?.city, contact?.state, contact?.pincode]
    .filter(Boolean)
    .join(', ');
  const directionsUrl = fullAddress ? buildGoogleMapsDirectionsUrl(fullAddress) : '';
  const socialLinks = (footer?.socialLinks || []).filter((s) => s.label && safeExternalHref(s.url));

  const mapEmbedSrc = contact?.mapEmbedUrl && /^https:\/\/(www\.)?google\.com\/maps\/embed/i.test(contact.mapEmbedUrl)
    ? contact.mapEmbedUrl
    : '';

  return (
    <footer className="mt-8 border-t-2 border-[#128c55] bg-gradient-to-b from-[#075a50] via-[#054840] to-[#033a33] text-white px-3 sm:px-5 pt-7 pb-24">
      <div className="mx-auto max-w-2xl space-y-4">
        {/* About + Optional 1:1 Showcase Carousel */}
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 text-slate-800 shadow-lg space-y-4">
          <div className="flex items-center gap-3">
            {general?.logoUrl ? (
              <img
                src={general.logoUrl}
                alt={general.siteName}
                className="h-11 w-11 rounded-xl border border-emerald-200 object-cover shrink-0"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#047857] to-[#10b981] text-white shadow shrink-0">
                <ShieldCheck className="h-6 w-6" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-extrabold text-[#075a50] truncate">
                  {general?.siteName || 'Subi Online Service'}
                </h3>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-[#075a50]">
                  CSC Verified
                </span>
              </div>
              <p className="text-xs font-semibold text-emerald-700 truncate">
                {general?.siteNameTa || 'இ சேவை மையம் & CSC'}
              </p>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {footer?.description ||
              'Fast, transparent assistance for Tamil Nadu Government certificates, PAN, Voter ID, Ration Card, Patta, and verified job alerts.'}
          </p>

          {/* 1:1 Square Auto-Scrolling Highlight Carousel (powered by footer_square ads) */}
          {showcaseItems.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#075a50]">
                <span>✨ Highlights</span>
                <span className="text-[11px] font-semibold text-emerald-700">
                  {currentIdx + 1} / {showcaseItems.length}
                </span>
              </div>

              <div
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                onTouchStart={(e) => {
                  touchStartX.current = e.touches[0].clientX;
                  setPaused(true);
                }}
                onTouchEnd={(e) => {
                  if (touchStartX.current !== null) {
                    const diff = touchStartX.current - e.changedTouches[0].clientX;
                    if (diff > 40) setCurrentIdx((p) => (p + 1) % showcaseItems.length);
                    else if (diff < -40) setCurrentIdx((p) => (p - 1 + showcaseItems.length) % showcaseItems.length);
                  }
                  touchStartX.current = null;
                  window.setTimeout(() => setPaused(false), 2500);
                }}
                className="relative mx-auto w-full max-w-sm aspect-square overflow-hidden rounded-2xl border-2 border-emerald-200 bg-[#064e3b] shadow-md"
              >
                <div
                  className="flex h-full transition-transform duration-500 ease-out"
                  style={{
                    width: `${showcaseItems.length * 100}%`,
                    transform: `translateX(-${currentIdx * (100 / showcaseItems.length)}%)`,
                  }}
                >
                  {showcaseItems.map((item) => {
                    const href = safeExternalHref(item.targetUrl);
                    return (
                      <div
                        key={item.id}
                        style={{ width: `${100 / showcaseItems.length}%` }}
                        className="relative h-full shrink-0 cursor-pointer"
                        onClick={() => {
                          if (!href) {
                            setZoomItem(item);
                          } else if (href.startsWith('/')) {
                            setZoomItem(item);
                          } else {
                            window.open(href, '_blank', 'noopener,noreferrer');
                          }
                        }}
                      >
                        <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" />
                        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-[#064e3b]/95 via-[#064e3b]/55 to-transparent p-3 pt-8 text-white">
                          <span className="truncate text-xs font-extrabold">{item.title}</span>
                          {href && href.startsWith('/') ? (
                            <Link
                              to={href}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#10b981] px-2.5 py-1 text-[10px] font-bold text-white"
                            >
                              Open <ExternalLink className="h-3 w-3" />
                            </Link>
                          ) : (
                            <span className="shrink-0 rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                              Tap
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {showcaseItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCurrentIdx((p) => (p - 1 + showcaseItems.length) % showcaseItems.length);
                      }}
                      aria-label="Previous slide"
                      className="absolute left-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#064e3b] shadow"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCurrentIdx((p) => (p + 1) % showcaseItems.length);
                      }}
                      aria-label="Next slide"
                      className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#064e3b] shadow"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <div className="absolute top-2.5 left-1/2 -translate-x-1/2 flex gap-1.5 rounded-full bg-black/45 px-2.5 py-1 backdrop-blur-sm">
                      {showcaseItems.map((item, idx) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCurrentIdx(idx);
                          }}
                          aria-label={`Slide ${idx + 1}`}
                          className={`h-1.5 rounded-full transition-all ${idx === currentIdx ? 'w-4 bg-emerald-400' : 'w-1.5 bg-white/55'}`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Contact & Community Quick Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            <h4 className="text-sm font-extrabold text-white">Contact &amp; Connect</h4>
            <div className="grid grid-cols-2 gap-2">
              {intlPhone && (
                <a
                  href={`https://wa.me/${intlPhone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2.5 text-xs font-extrabold text-white shadow hover:brightness-95"
                >
                  <MessageCircle className="h-4 w-4" /> WhatsApp
                </a>
              )}
              {callDigits && (
                <a
                  href={`tel:${callDigits}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#047857] to-[#10b981] px-3 py-2.5 text-xs font-extrabold text-white shadow hover:brightness-105"
                >
                  <PhoneCall className="h-4 w-4" /> Call Us
                </a>
              )}
              {socialLinks
                .filter((s) => !s.url.includes('wa.me/'))
                .slice(0, 4)
                .map((s) => (
                  <a
                    key={s.label}
                    href={safeExternalHref(s.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/12 border border-white/20 px-3 py-2.5 text-xs font-bold text-white hover:bg-white/20"
                  >
                    <span className="truncate">{s.label}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ))}
            </div>
          </div>

          {/* Location Card with Optional Map & Animated LOC Directions Button */}
          <div className="rounded-2xl border border-emerald-300/60 bg-white p-4 text-slate-800 shadow space-y-2.5">
            <div className="flex items-center gap-2 text-[#075a50]">
              <MapPin className="h-4 w-4 shrink-0" />
              <h4 className="text-sm font-extrabold">Visit Our Centre</h4>
            </div>
            {fullAddress && (
              <p className="text-xs text-slate-600 leading-relaxed">{fullAddress}</p>
            )}
            {mapEmbedSrc && (
              <div className="h-32 w-full overflow-hidden rounded-xl border border-slate-200">
                <iframe
                  title="Centre Location Map"
                  src={mapEmbedSrc}
                  className="h-full w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            )}
            {directionsUrl && (
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#047857] to-[#10b981] px-3 py-2.5 text-xs font-extrabold text-white shadow hover:brightness-105"
              >
                <span className="inline-flex items-center gap-1.5 rounded-md bg-white/20 px-2 py-0.5 text-[10px] tracking-wider">
                  <span className="h-2 w-2 rounded-full bg-emerald-300 animate-subi-beacon" />
                  LOC
                </span>
                <Navigation className="h-3.5 w-3.5" />
                <span>Get Directions</span>
              </a>
            )}
          </div>
        </div>

        {/* Bottom Working Hours, Legal & Copyright */}
        <div className="rounded-2xl border border-white/15 bg-gradient-to-r from-[#043831] to-[#022621] p-4 text-xs text-emerald-100 space-y-2.5">
          {contact?.workingHours && (
            <p className="flex items-center gap-2 text-white font-semibold">
              <Clock className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Working Hours: {contact.workingHours}</span>
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-2.5">
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setLegalModal('privacy')} className="underline font-semibold hover:text-white">
                Privacy Policy
              </button>
              <span className="opacity-40">•</span>
              <button type="button" onClick={() => setLegalModal('terms')} className="underline font-semibold hover:text-white">
                Terms &amp; Conditions
              </button>
            </div>
            <span className="text-emerald-200/90">
              {footer?.copyrightText || `© ${new Date().getFullYear()} ${general?.siteName || 'Subi Online Service'}`}
            </span>
          </div>
        </div>
      </div>

      {/* Legal Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-5 text-slate-800 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#064e3b]">
                {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-full bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="text-xs text-slate-600 leading-relaxed space-y-2">
              {legalModal === 'privacy' ? (
                <>
                  <p><strong>1. Data Confidentiality:</strong> All personal documents uploaded for application processing are stored securely and used solely for your requested service.</p>
                  <p><strong>2. Public Status Tracking:</strong> Only minimal application status fields are shown during Phone + DOB status lookup; private documents remain restricted.</p>
                </>
              ) : (
                <>
                  <p><strong>1. Facilitation Services:</strong> {footer?.disclaimer || 'Authorized CSC / online facilitation desk assisting citizens with government portals.'}</p>
                  <p><strong>2. Applicant Responsibility:</strong> Please verify all entered details and uploaded scans before final submission.</p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="w-full rounded-xl bg-[#047857] py-2 text-xs font-bold text-white hover:bg-[#065f46]"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Showcase Image Lightbox */}
      {zoomItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setZoomItem(null)}
        >
          <div
            className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img src={zoomItem.imageUrl} alt={zoomItem.title} className="w-full aspect-square object-cover" />
            <button
              type="button"
              onClick={() => setZoomItem(null)}
              className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="p-4 text-center space-y-2">
              <p className="text-sm font-extrabold text-[#064e3b]">{zoomItem.title}</p>
              <button
                type="button"
                onClick={() => setZoomItem(null)}
                className="w-full rounded-xl bg-[#047857] py-2 text-xs font-bold text-white"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
