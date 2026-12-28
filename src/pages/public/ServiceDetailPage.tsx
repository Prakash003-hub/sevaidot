import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, FileCheck2, Info, Share2 } from 'lucide-react';
import { applicationService, catalogService } from '../../services/apiServices';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import { DynamicFormRenderer } from '../../components/forms/DynamicFormRenderer';
import { RichJobDetails } from '../../components/jobs/RichJobDetails';
import { Badge, Button, Card, ErrorState, LoadingState } from '../../components/ui/Primitives';
import { buildWhatsAppShareUrl, formatINR, getApiErrorMessage } from '../../lib/utils';
import type { ServiceItem, UploadedDocument } from '../../types';

export function ServiceDetailPage() {
  const { slugOrId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { settings } = useSite();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [service, setService] = useState<ServiceItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedOptionId = searchParams.get('option') || service?.chatbotOptions?.[0]?.id || '';

  useEffect(() => {
    if (!slugOrId) return;
    setLoading(true);
    setError(null);
    catalogService
      .getService(slugOrId)
      .then((item) => setService(item))
      .catch((err) => setError(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [slugOrId]);

  const handleSubmit = async (payload: {
    formData: Record<string, string | number | boolean>;
    documents: UploadedDocument[];
    paymentMethod: string;
    paymentRef: string;
  }) => {
    if (!service) return;
    try {
      setSubmitting(true);
      const app = await applicationService.submitApplication({
        serviceId: service.id,
        selectedOptionId: selectedOptionId || undefined,
        ...payload,
      });
      showToast(`Application submitted! Ref: ${app.id}`, 'success');
      navigate('/account');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading service details..." />;
  if (error || !service) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 space-y-4">
        <ErrorState message={error || 'Service not found.'} />
        <Link to="/services" className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700">
          <ArrowLeft className="h-4 w-4" /> Back to Services
        </Link>
      </div>
    );
  }

  const chosenOpt = service.chatbotOptions?.find((o) => o.id === selectedOptionId);
  const displayFee = Math.max(0, (service.fee || 0) + (chosenOpt?.feeDelta || 0));

  const shareText = `${service.title}${service.titleTa ? ` (${service.titleTa})` : ''}\nFee: ${formatINR(displayFee)}\nApply online: ${window.location.href}`;

  return (
    <div className="pb-16">
      <div className="bg-gradient-to-r from-[#0f7a49] to-[#128c55] text-white py-10 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-4">
          <Link to="/services" className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300 hover:text-teal-200">
            <ArrowLeft className="h-4 w-4" /> Back to All Services
          </Link>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                {service.comingSoon ? (
                  <Badge tone="amber">Coming Soon</Badge>
                ) : (
                  <Badge tone="teal">Accepting Online Applications</Badge>
                )}
                {service.processingTime && (
                  <span className="inline-flex items-center gap-1 text-xs text-slate-300">
                    <Clock className="h-3.5 w-3.5 text-teal-400" /> {service.processingTime}
                  </span>
                )}
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight">{service.title}</h1>
              {service.titleTa && <p className="text-base font-medium text-teal-300">{service.titleTa}</p>}
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-white/10 border border-white/15 px-4 py-2 text-right">
                <p className="text-[10px] uppercase tracking-wide text-teal-200 font-semibold">Service Fee</p>
                <p className="text-2xl font-extrabold">{formatINR(displayFee)}</p>
              </div>
              <a
                href={buildWhatsAppShareUrl(shareText)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-teal-500"
              >
                <Share2 className="h-4 w-4" /> Share
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Info */}
        <div className="lg:col-span-5 space-y-5">
          {service.imageUrl && (
            <img src={service.imageUrl} alt={service.title} className="w-full max-h-60 rounded-2xl border border-slate-200 object-cover shadow-xs" />
          )}

          <Card className="p-5 space-y-3">
            <h2 className="text-base font-bold text-navy-900">About this Service</h2>
            <RichJobDetails content={service.description} />
          </Card>

          {service.chatbotOptions && service.chatbotOptions.length > 0 && (
            <Card className="p-5 space-y-3">
              <h2 className="text-base font-bold text-navy-900">Available Options</h2>
              <div className="space-y-2">
                {service.chatbotOptions.map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-3 text-sm ${
                      selectedOptionId === opt.id ? 'border-teal-600 bg-teal-50' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-start gap-2">
                      <input
                        type="radio"
                        name="service_opt"
                        checked={selectedOptionId === opt.id}
                        onChange={() => setSearchParams({ option: opt.id })}
                        className="mt-1 accent-teal-600"
                      />
                      <span>
                        <strong className="block text-navy-900">{opt.label}</strong>
                        {opt.description && <span className="text-xs text-slate-600">{opt.description}</span>}
                      </span>
                    </span>
                    <span className="font-bold text-teal-800 shrink-0">
                      {formatINR(Math.max(0, (service.fee || 0) + (opt.feeDelta || 0)))}
                    </span>
                  </label>
                ))}
              </div>
            </Card>
          )}

          {service.eligibility && service.eligibility.length > 0 && (
            <Card className="p-5 space-y-3">
              <h2 className="text-base font-bold text-navy-900">Eligibility</h2>
              <ul className="space-y-2">
                {service.eligibility.map((e, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                    <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
                    <span>{e}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {service.requiredDocs && service.requiredDocs.length > 0 && (
            <Card className="p-5 space-y-3">
              <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
                <FileCheck2 className="h-5 w-5 text-teal-600" /> Required Documents
              </h2>
              <ul className="space-y-2">
                {service.requiredDocs.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2 text-sm text-slate-700 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                    <span>
                      {d.label}
                      {d.labelTa && <span className="block text-xs text-slate-500">{d.labelTa}</span>}
                    </span>
                    <Badge tone={d.required ? 'rose' : 'slate'}>
                      {d.required ? 'Required' : 'Optional'}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {service.instructions && service.instructions.length > 0 && (
            <Card className="p-5 bg-navy-50/60 border-navy-100 space-y-2">
              <h2 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
                <Info className="h-4 w-4 text-teal-600" /> Instructions
              </h2>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
                {service.instructions.map((ins, i) => (
                  <li key={i}>{ins}</li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        {/* Right: Dynamic Form */}
        <div className="lg:col-span-7">
          <Card className="p-6">
            <h2 className="text-xl font-bold text-navy-900 mb-1">Online Application Form</h2>
            <p className="text-xs text-slate-500 mb-5">
              Fields and required uploads below are dynamically configured from the Admin CMS.
            </p>

            {service.comingSoon ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center space-y-2">
                <h3 className="text-lg font-bold text-amber-900">Coming Soon</h3>
                <p className="text-sm text-amber-800">
                  Online filing for this service is opening soon. Contact our helpdesk for early assistance.
                </p>
              </div>
            ) : (
              <DynamicFormRenderer
                service={service}
                selectedOptionId={selectedOptionId}
                initialName={user.displayName}
                initialPhone={user.phone}
                paymentUpiId={settings?.general?.paymentUpiId}
                paymentInstructions={settings?.general?.paymentInstructions}
                stepped
                submitting={submitting}
                onSubmit={handleSubmit}
              />
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
