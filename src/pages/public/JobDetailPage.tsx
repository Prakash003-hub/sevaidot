import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Share2,
  X,
} from 'lucide-react';
import { jobService } from '../../services/apiServices';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import { RichJobDetails } from '../../components/jobs/RichJobDetails';
import { PrivateDocUploader } from '../../components/ui/FileUploader';
import {
  Button,
  ErrorState,
  FieldLabel,
  Input,
  LoadingState,
  Textarea,
} from '../../components/ui/Primitives';
import {
  buildSectionWhatsAppShareUrl,
  formatDate,
  getApiErrorMessage,
  isDateExpired,
  safeExternalHref,
} from '../../lib/utils';
import type { AdBannerItem, JobPosting, UploadedDocument } from '../../types';

export function JobDetailPage() {
  const { slugOrId } = useParams();
  const { user } = useAuth();
  const { settings } = useSite();
  const { showToast } = useToast();

  const [job, setJob] = useState<JobPosting | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // 9:16 Interstitial Popup Ad state (driven by settings.ads.items where placement === 'job_popup')
  const [popupAd, setPopupAd] = useState<AdBannerItem | null>(null);
  const [popupRemaining, setPopupRemaining] = useState(5);
  const [popupProgress, setPopupProgress] = useState(0);

  const [applicantName, setApplicantName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [qualification, setQualification] = useState('');
  const [experience, setExperience] = useState('');
  const [coverNote, setCoverNote] = useState('');
  const [resume, setResume] = useState<UploadedDocument | undefined>();

  const inlineAds = (settings?.ads?.items || []).filter(
    (ad) => ad.enabled && ad.placement === 'job_inline'
  );
  const activePopupAd = (settings?.ads?.items || []).find(
    (ad) => ad.enabled && ad.placement === 'job_popup' && ad.imageUrl
  );

  useEffect(() => {
    if (!slugOrId) return;
    setLoading(true);
    jobService
      .getJob(slugOrId)
      .then(setJob)
      .catch((err) => setError(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [slugOrId]);

  useEffect(() => {
    if (!job || !activePopupAd) return;
    const delayMs = Math.max(1, activePopupAd.delaySeconds || 5) * 1000;
    const timer = window.setTimeout(() => {
      setPopupAd(activePopupAd);
      setPopupRemaining(Math.max(1, activePopupAd.autoCloseSeconds || 5));
      setPopupProgress(0);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [job, activePopupAd?.id]);

  useEffect(() => {
    if (!popupAd) return;
    const durationMs = Math.max(1, popupAd.autoCloseSeconds || 5) * 1000;
    const started = Date.now();
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - started;
      setPopupRemaining(Math.max(0, Math.ceil((durationMs - elapsed) / 1000)));
      setPopupProgress(Math.min(100, (elapsed / durationMs) * 100));
      if (elapsed >= durationMs) {
        window.clearInterval(interval);
        setPopupAd(null);
      }
    }, 60);
    return () => window.clearInterval(interval);
  }, [popupAd]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job) return;
    try {
      setSubmitting(true);
      await jobService.applyToJob({
        jobId: job.id,
        applicantName,
        email,
        phone,
        qualification,
        experience,
        coverNote,
        resumeUrl: resume?.url,
        resumeName: resume?.fileName,
      });
      setSubmitted(true);
      showToast('Job application submitted!', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading job details..." />;
  if (error || !job) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 space-y-4">
        <ErrorState message={error || 'Job not found.'} />
        <Link to="/jobs" className="text-sm font-bold text-[#128c55] inline-flex items-center gap-1.5">
          <ArrowLeft className="h-4 w-4" /> Back to Jobs
        </Link>
      </div>
    );
  }

  const expired = job.status === 'expired' || isDateExpired(job.deadline);
  const shareHref = buildSectionWhatsAppShareUrl({
    type: 'job',
    title: job.title,
    text: `${job.companyName} · ${job.location}${job.deadline ? `\nLast Date: ${formatDate(job.deadline)}` : ''}`,
    url: window.location.href,
    customShare: job.whatsappShareText,
    headerOverride: settings?.general?.shareTemplates?.jobHeader,
    footerOverride: settings?.general?.shareTemplates?.footerText,
    supportPhone: settings?.general?.supportWhatsApp || settings?.contact?.whatsapp,
  });

  return (
    <div className="pb-12">
      <div className="mx-auto max-w-3xl px-3 sm:px-6 pt-3 space-y-3">
        {/* Layer 1: Outer Frosted Card */}
        <div className="ui-layer-1 rounded-2xl p-4 sm:p-6 space-y-4">
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1 rounded-lg border border-[#128c55]/25 bg-white/75 backdrop-blur-xs px-3 py-1.5 text-xs font-bold text-[#0f7a49] hover:bg-emerald-50/90 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Jobs
          </Link>

          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">{job.title}</h1>
            <div className="flex flex-wrap items-center gap-2">
              {job.deadline && (
                <span className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-bold backdrop-blur-xs ${expired ? 'border-slate-300/80 bg-slate-500/10 text-slate-600' : 'border-rose-300/85 bg-rose-500/12 text-rose-700'}`}>
                  Last Date: {formatDate(job.deadline)}
                </span>
              )}
              <span className="inline-flex items-center rounded-md border border-sky-300/80 bg-sky-500/10 px-2.5 py-0.5 text-xs font-bold text-sky-800 backdrop-blur-xs">
                {job.category}
              </span>
              {expired ? (
                <span className="inline-flex items-center rounded-md border border-rose-300/80 bg-rose-500/10 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                  Expired
                </span>
              ) : (
                <span className="inline-flex items-center rounded-md border border-emerald-400/75 bg-emerald-500/12 px-2.5 py-0.5 text-xs font-bold text-[#065f46]">
                  Active
                </span>
              )}
            </div>
          </div>

          {/* Layer 2: Poster Frame or Tinted Organization Highlight */}
          {job.bannerUrl ? (
            <div className="ui-layer-2 overflow-hidden rounded-xl p-1.5">
              <img src={job.bannerUrl} alt={job.title} className="w-full max-h-[520px] rounded-lg object-contain mx-auto bg-white/95" />
            </div>
          ) : (
            <div className="ui-layer-2 rounded-xl border-l-4 border-l-[#0f7a49] p-4 sm:p-5 flex items-center gap-4">
              {job.companyLogoUrl ? (
                <img src={job.companyLogoUrl} alt={job.companyName} className="h-14 w-14 rounded-xl border border-[#0f7a49]/25 object-cover bg-white/90 shadow-xs shrink-0" />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-[#079447] to-[#0f7a49] text-white shadow-sm shrink-0">
                  <Building2 className="h-7 w-7" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-base font-extrabold text-[#065f46]">{job.companyName}</p>
                <p className="text-xs text-slate-600 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#128c55]" /> {job.location}</span>
                  {job.salary && (
                    <span className="inline-flex items-center rounded border border-amber-300/80 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                      {job.salary}
                    </span>
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Description */}
          <div className="rounded-xl border border-slate-200/80 bg-white/65 backdrop-blur-xs px-4 py-3">
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{job.description}</p>
          </div>

          {/* Layer 3: Structured Translucent Details Table */}
          <div className="ui-layer-3 overflow-x-auto rounded-xl">
            <table className="w-full text-xs sm:text-sm">
              <tbody className="divide-y divide-[#128c55]/15">
                <tr className="bg-[#0d6f45]/[0.08]">
                  <td className="px-3.5 py-2.5 font-extrabold text-[#064e3b] w-2/5 border-r border-[#128c55]/15">Organization</td>
                  <td className="px-3.5 py-2.5 text-slate-800 font-medium">{job.companyName}</td>
                </tr>
                <tr className="bg-white/75">
                  <td className="px-3.5 py-2.5 font-extrabold text-slate-800 border-r border-[#128c55]/15">Location</td>
                  <td className="px-3.5 py-2.5 text-slate-700">{job.location}</td>
                </tr>
                {job.qualifications && (
                  <tr className="bg-[#0ea5e9]/[0.045]">
                    <td className="px-3.5 py-2.5 font-extrabold text-slate-800 border-r border-[#128c55]/15">Qualification</td>
                    <td className="px-3.5 py-2.5 text-slate-700">{job.qualifications}</td>
                  </tr>
                )}
                {job.experience && (
                  <tr className="bg-white/75">
                    <td className="px-3.5 py-2.5 font-extrabold text-slate-800 border-r border-[#128c55]/15">Experience</td>
                    <td className="px-3.5 py-2.5 text-slate-700">{job.experience}</td>
                  </tr>
                )}
                {job.salary && (
                  <tr className="bg-amber-500/[0.06]">
                    <td className="px-3.5 py-2.5 font-extrabold text-slate-800 border-r border-[#128c55]/15">Salary</td>
                    <td className="px-3.5 py-2.5 text-slate-900 font-bold">{job.salary}</td>
                  </tr>
                )}
                {job.startDate && (
                  <tr className="bg-white/75">
                    <td className="px-3.5 py-2.5 font-extrabold text-slate-800 border-r border-[#128c55]/15">Start Date</td>
                    <td className="px-3.5 py-2.5 text-slate-700">{formatDate(job.startDate)}</td>
                  </tr>
                )}
                {job.deadline && (
                  <tr className={expired ? 'bg-slate-500/[0.06]' : 'bg-rose-500/[0.06]'}>
                    <td className="px-3.5 py-2.5 font-extrabold text-slate-800 border-r border-[#128c55]/15">Last Date</td>
                    <td className={`px-3.5 py-2.5 font-extrabold ${expired ? 'text-slate-600' : 'text-rose-700'}`}>
                      {formatDate(job.deadline)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Rich Formatted Sections, Green Tables & Optional 16:9 Inline Ads */}
          {job.richDetails && <RichJobDetails content={job.richDetails} inlineAds={inlineAds} />}

          {/* Contact */}
          {(job.contactPhone || job.contactEmail) && (
            <div className="flex flex-wrap gap-3 pt-1 text-xs font-bold">
              {job.contactPhone && (
                <a href={`tel:${job.contactPhone}`} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-[#0f7a49]">
                  <Phone className="h-3.5 w-3.5" /> {job.contactPhone}
                </a>
              )}
              {job.contactEmail && (
                <a href={`mailto:${job.contactEmail}`} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-[#0f7a49]">
                  <Mail className="h-3.5 w-3.5" /> {job.contactEmail}
                </a>
              )}
            </div>
          )}

          {/* Primary Actions */}
          <div className="space-y-2 pt-2">
            {job.applyUrl && !expired && (
              <a
                href={job.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#128c55] px-4 py-3 text-sm font-bold text-white hover:bg-[#0f7a49]"
              >
                {job.actionLabel || 'Apply Now'} <ExternalLink className="h-4 w-4" />
              </a>
            )}

            {!expired && !submitted && (
              <Button
                variant={job.applyUrl ? 'outline' : 'primary'}
                size="lg"
                className="w-full"
                onClick={() => setShowApplyForm((v) => !v)}
              >
                {showApplyForm ? 'Hide Application Form' : 'Apply Here / Request Filing Help'}
              </Button>
            )}

            {/* Full-width Share on WhatsApp bar */}
            <a
              href={shareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#16a364] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#128c55]"
            >
              <Share2 className="h-4 w-4" /> Share on WhatsApp
            </a>
          </div>

          {submitted && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center space-y-2">
              <p className="text-sm font-extrabold text-emerald-950">Application Submitted!</p>
              <Link to="/account">
                <Button size="sm">Track in My Applications</Button>
              </Link>
            </div>
          )}

          {showApplyForm && !expired && !submitted && (
            <form onSubmit={handleApply} className="space-y-3 rounded-2xl border-t-4 border-t-[#128c55] border border-emerald-200 bg-emerald-50/30 p-4">
              <h3 className="text-base font-extrabold text-slate-900">Submit Job Application</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <FieldLabel label="Full Name" required />
                  <Input required value={applicantName} onChange={(e) => setApplicantName(e.target.value)} />
                </div>
                <div>
                  <FieldLabel label="Mobile Number" required />
                  <Input required value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div>
                  <FieldLabel label="Email" required />
                  <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div>
                  <FieldLabel label="Qualification" required />
                  <Input required value={qualification} onChange={(e) => setQualification(e.target.value)} placeholder="e.g. B.Sc / Diploma" />
                </div>
              </div>
              <div>
                <FieldLabel label="Experience" />
                <Input value={experience} onChange={(e) => setExperience(e.target.value)} placeholder="Fresher / 2 Years" />
              </div>
              <div>
                <FieldLabel label="Notes" />
                <Textarea rows={2} value={coverNote} onChange={(e) => setCoverNote(e.target.value)} placeholder="Any details..." />
              </div>
              <PrivateDocUploader
                label="Resume / CV (Optional)"
                maxSizeMb={10}
                uploadedDoc={resume}
                onUploaded={setResume}
                onRemove={() => setResume(undefined)}
              />
              <Button type="submit" className="w-full" size="lg" loading={submitting}>
                Submit Application
              </Button>
            </form>
          )}
        </div>
      </div>

      {/* Optional 9:16 Interstitial Popup Ad */}
      {popupAd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onClick={() => setPopupAd(null)}
        >
          <div
            className="relative w-[min(90vw,calc(82vh*9/16),360px)] aspect-[9/16] max-h-[82vh] overflow-hidden rounded-3xl border-2 border-white/20 bg-slate-950 shadow-2xl cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              const href = safeExternalHref(popupAd.targetUrl);
              setPopupAd(null);
              if (href) {
                window.open(href, href.startsWith('/') ? '_self' : '_blank', 'noopener,noreferrer');
              }
            }}
          >
            <div className="absolute inset-x-0 top-0 z-10 h-1.5 bg-white/25">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-[width] duration-75 linear"
                style={{ width: `${popupProgress}%` }}
              />
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPopupAd(null);
              }}
              className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-slate-950/75 px-2.5 py-1 text-xs font-extrabold text-white backdrop-blur-sm"
            >
              <Clock className="h-3 w-3 text-emerald-300" />
              <span>{popupRemaining}s</span>
              <span className="opacity-40">|</span>
              <X className="h-3.5 w-3.5" />
            </button>
            <img src={popupAd.imageUrl} alt={popupAd.title} className="h-full w-full object-cover" />
          </div>
        </div>
      )}
    </div>
  );
}
