import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, CreditCard, FileCheck2, UserCheck } from 'lucide-react';
import {
  STANDARD_FORM_FIELD_CATALOG,
  type FormFieldConfig,
  type ServiceItem,
  type UploadedDocument,
} from '../../types';
import { FieldLabel, Input, Select, Textarea, Button } from '../ui/Primitives';
import { PrivateDocUploader } from '../ui/FileUploader';
import { cn, buildUpiPayUrl, formatINR } from '../../lib/utils';

type WizardStep = 1 | 2 | 3;

export function DynamicFormRenderer({
  service,
  selectedOptionId,
  initialName = '',
  initialPhone = '',
  paymentUpiId,
  paymentInstructions,
  stepped = false,
  submitting,
  onSubmit,
}: {
  service: ServiceItem;
  selectedOptionId?: string;
  initialName?: string;
  initialPhone?: string;
  paymentUpiId?: string;
  paymentInstructions?: string;
  stepped?: boolean;
  submitting: boolean;
  onSubmit: (payload: {
    formData: Record<string, string | number | boolean>;
    documents: UploadedDocument[];
    paymentMethod: string;
    paymentRef: string;
  }) => Promise<void>;
}) {
  const stdFields: FormFieldConfig[] = (service.standardFields || [])
    .map((name) => STANDARD_FORM_FIELD_CATALOG.find((f) => f.name === name))
    .filter((f): f is FormFieldConfig => Boolean(f));

  const allFields = [...stdFields, ...(service.customFields || [])];
  const hasDocs = (service.requiredDocs || []).length > 0;

  const [step, setStep] = useState<WizardStep>(1);
  const [values, setValues] = useState<Record<string, string | number | boolean>>({
    fullName: initialName,
    phone: initialPhone,
  });
  const [docsById, setDocsById] = useState<Record<string, UploadedDocument>>({});
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [paymentRef, setPaymentRef] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const selectedOpt = service.chatbotOptions?.find((o) => o.id === selectedOptionId);
  const feeAmount = Math.max(0, (service.fee || 0) + (selectedOpt?.feeDelta || 0));

  const updateValue = (name: string, val: string | number | boolean) => {
    setValues((prev) => ({ ...prev, [name]: val }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validateFields = () => {
    const next: Record<string, string> = {};
    for (const f of allFields) {
      const val = values[f.name];
      const str = val === undefined || val === null ? '' : String(val).trim();
      if (f.required) {
        if (f.type === 'checkbox') {
          if (val !== true) next[f.name] = `${f.label} is required.`;
        } else if (!str) {
          next[f.name] = `${f.label} is required.`;
        }
      }
      if (str && f.pattern) {
        try {
          if (!new RegExp(f.pattern).test(str)) {
            next[f.name] = `Invalid format for ${f.label}.`;
          }
        } catch {
          // Ignore malformed regex from CMS
        }
      }
      if (str && f.type === 'number') {
        const num = Number(str);
        if (f.min !== undefined && num < f.min) next[f.name] = `Min value is ${f.min}.`;
        if (f.max !== undefined && num > f.max) next[f.name] = `Max value is ${f.max}.`;
      }
    }
    setErrors((prev) => ({ ...prev, ...next }));
    return Object.keys(next).length === 0;
  };

  const validateDocs = () => {
    const next: Record<string, string> = {};
    for (const d of service.requiredDocs || []) {
      if (d.required && !docsById[d.id]) {
        next[`doc_${d.id}`] = `Please upload ${d.label}.`;
      }
    }
    setErrors((prev) => ({ ...prev, ...next }));
    return Object.keys(next).length === 0;
  };

  const copyUpi = () => {
    if (!paymentUpiId) return;
    navigator.clipboard?.writeText(paymentUpiId).catch(() => {});
    setCopiedUpi(true);
    window.setTimeout(() => setCopiedUpi(false), 1800);
  };

  const handleNext = () => {
    if (step === 1) {
      if (!validateFields()) return;
      setStep(hasDocs ? 2 : 3);
    } else if (step === 2) {
      if (!validateDocs()) return;
      setStep(3);
    }
  };

  const handleBack = () => {
    if (step === 3) setStep(hasDocs ? 2 : 1);
    else if (step === 2) setStep(1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const okFields = validateFields();
    const okDocs = validateDocs();
    if (!okFields) {
      if (stepped) setStep(1);
      return;
    }
    if (!okDocs) {
      if (stepped) setStep(2);
      return;
    }
    await onSubmit({
      formData: values,
      documents: Object.values(docsById),
      paymentMethod: feeAmount === 0 ? 'Free' : paymentMethod,
      paymentRef: paymentRef.trim(),
    });
  };

  const showFields = !stepped || step === 1;
  const showDocs = hasDocs && (!stepped || step === 2);
  const showPayment = !stepped || step === 3;

  const stepItems = [
    { num: 1 as WizardStep, label: 'Fill Details', icon: UserCheck },
    ...(hasDocs ? [{ num: 2 as WizardStep, label: 'Upload Docs', icon: FileCheck2 }] : []),
    { num: 3 as WizardStep, label: 'Payment', icon: CreditCard },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {stepped && (
        <div className="flex items-center justify-between gap-1.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-1.5">
          {stepItems.map((s) => {
            const Icon = s.icon;
            const active = step === s.num;
            const done = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num < step) setStep(s.num);
                }}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] sm:text-xs font-bold transition-colors',
                  active
                    ? 'bg-[#128c55] text-white shadow-xs'
                    : done
                    ? 'bg-white text-[#0f7a49]'
                    : 'text-slate-500'
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {showFields && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {allFields.map((field) => {
            const isWide = field.type === 'textarea' || field.type === 'checkbox';
            const val = values[field.name];
            return (
              <div key={field.id || field.name} className={isWide ? 'sm:col-span-2' : ''}>
                {field.type !== 'checkbox' && (
                  <FieldLabel
                    label={field.labelTa ? `${field.label} / ${field.labelTa}` : field.label}
                    required={field.required}
                    hint={field.helpText}
                    htmlFor={`fld_${field.name}`}
                  />
                )}

                {field.type === 'textarea' ? (
                  <Textarea
                    id={`fld_${field.name}`}
                    rows={2}
                    placeholder={field.placeholder}
                    value={String(val ?? '')}
                    onChange={(e) => updateValue(field.name, e.target.value)}
                  />
                ) : field.type === 'select' ? (
                  <Select
                    id={`fld_${field.name}`}
                    value={String(val ?? '')}
                    onChange={(e) => updateValue(field.name, e.target.value)}
                  >
                    <option value="">-- Select --</option>
                    {(field.options || []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </Select>
                ) : field.type === 'radio' ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(field.options || []).map((opt) => (
                      <label
                        key={opt}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium hover:border-[#128c55]"
                      >
                        <input
                          type="radio"
                          name={field.name}
                          checked={val === opt}
                          onChange={() => updateValue(field.name, opt)}
                          className="accent-[#128c55]"
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : field.type === 'checkbox' ? (
                  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={val === true}
                      onChange={(e) => updateValue(field.name, e.target.checked)}
                      className="mt-0.5 accent-[#128c55]"
                    />
                    <span>
                      {field.label}
                      {field.required && <span className="ml-0.5 text-rose-600">*</span>}
                    </span>
                  </label>
                ) : (
                  <Input
                    id={`fld_${field.name}`}
                    type={field.type === 'phone' ? 'tel' : field.type === 'file' ? 'text' : field.type}
                    placeholder={field.placeholder}
                    min={field.min}
                    max={field.max}
                    minLength={field.minLength}
                    maxLength={field.maxLength}
                    value={String(val ?? '')}
                    onChange={(e) =>
                      updateValue(
                        field.name,
                        field.type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value
                      )
                    }
                  />
                )}
                {errors[field.name] && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors[field.name]}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showDocs && (
        <div className={cn('space-y-4', !stepped && 'border-t border-slate-200 pt-5')}>
          {/* Applicant ID Summary Card (matches clean verification card UI!) */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#074d3b] via-[#0a634b] to-[#043528] p-4 sm:p-5 text-white shadow-[0_8px_22px_rgba(4,53,40,0.18)]">
            {/* Translucent user silhouette watermark */}
            <svg
              aria-hidden="true"
              viewBox="0 0 120 120"
              className="pointer-events-none absolute -bottom-3 -right-2 h-28 w-28 text-white/12 fill-current"
            >
              <circle cx="60" cy="40" r="24" />
              <path d="M16 112c0-26 20-44 44-44s44 18 44 44z" />
            </svg>

            <div className="relative z-10 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <p className="truncate text-base sm:text-lg font-extrabold tracking-tight">
                    {String(values.fullName || 'Applicant Name')}
                  </p>
                  <p className="font-mono text-xs sm:text-sm tracking-wider text-emerald-100/90">
                    {values.aadhaarNumber
                      ? String(values.aadhaarNumber).replace(/(\d{4})(?=\d)/g, '$1 ')
                      : String(values.phone || 'Mobile not entered')}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#c5ef6c] px-2.5 py-0.5 text-[11px] font-black text-[#043528]">
                  {Object.keys(docsById).length} / {service.requiredDocs.length}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                {stepped ? (
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-[11px] font-semibold text-[#c5ef6c] hover:underline"
                  >
                    Tap to edit info
                  </button>
                ) : (
                  <span className="text-[11px] text-emerald-100/80">Upload clear documents below</span>
                )}
                <span className="text-[10px] font-semibold text-emerald-100/75">
                  {service.requiredDocs.filter((d) => d.required).length} required
                </span>
              </div>

              {/* Thin progress bar */}
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-[#c5ef6c] transition-all duration-300"
                  style={{
                    width: `${
                      service.requiredDocs.length > 0
                        ? Math.min(100, Math.round((Object.keys(docsById).length / service.requiredDocs.length) * 100))
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Stacked One-by-One Clear Upload Slots */}
          <div className="space-y-3">
            {service.requiredDocs.map((doc) => (
              <div key={doc.id}>
                <PrivateDocUploader
                  label={doc.labelTa ? `${doc.label} (${doc.labelTa})` : doc.label}
                  required={doc.required}
                  maxSizeMb={doc.maxSizeMb || 5}
                  acceptedTypes={doc.acceptedTypes || 'image/*,.pdf'}
                  uploadedDoc={docsById[doc.id]}
                  onUploaded={(uploaded) => {
                    setDocsById((prev) => ({ ...prev, [doc.id]: uploaded }));
                    setErrors((prev) => ({ ...prev, [`doc_${doc.id}`]: '' }));
                  }}
                  onRemove={() =>
                    setDocsById((prev) => {
                      const next = { ...prev };
                      delete next[doc.id];
                      return next;
                    })
                  }
                />
                {errors[`doc_${doc.id}`] && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors[`doc_${doc.id}`]}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {showPayment && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#0f7a49]">Payment Summary</p>
              <p className="text-xs font-semibold text-slate-800">{service.title}</p>
              {selectedOpt && <p className="text-[11px] text-slate-600">{selectedOpt.label}</p>}
            </div>
            <p className="text-2xl font-extrabold text-slate-900">{formatINR(feeAmount)}</p>
          </div>

          <div className="text-xs text-slate-600 flex flex-wrap gap-3 border-t border-emerald-200/70 pt-2">
            <span>Applicant: <strong className="text-slate-900">{String(values.fullName || '—')}</strong></span>
            <span>Docs uploaded: <strong className="text-slate-900">{Object.keys(docsById).length}</strong></span>
          </div>

          {feeAmount > 0 ? (
            <>
              {paymentInstructions && <p className="text-xs text-slate-700">{paymentInstructions}</p>}
              {paymentUpiId && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-emerald-200 px-3 py-2 text-xs">
                    <span className="truncate">
                      UPI ID: <strong className="font-mono text-[#0f7a49]">{paymentUpiId}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={copyUpi}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 font-bold text-[#0f7a49] hover:bg-emerald-100 shrink-0"
                    >
                      {copiedUpi ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedUpi ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <a
                    href={buildUpiPayUrl({
                      upiId: paymentUpiId,
                      payeeName: 'Subi Online Service',
                      amount: feeAmount,
                      note: `Application: ${service.title}`,
                    })}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
                  >
                    <CreditCard className="h-3.5 w-3.5 text-emerald-400" />
                    Pay {formatINR(feeAmount)} via UPI App (GPay / PhonePe)
                  </a>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <FieldLabel label="Payment Method" />
                  <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                    <option value="UPI">UPI / GPay / PhonePe</option>
                    <option value="Center Counter">Pay at Center Counter</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </Select>
                </div>
                <div>
                  <FieldLabel label="UTR / Payment Ref" hint="Optional" />
                  <Input
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="Transaction ID (if paid)"
                  />
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs font-semibold text-[#0f7a49]">No payment required — free service.</p>
          )}
        </div>
      )}

      {/* Navigation Buttons */}
      {stepped ? (
        <div className="flex items-center justify-between gap-2.5 pt-2">
          {step > 1 ? (
            <Button type="button" variant="outline" className="rounded-full px-5" onClick={handleBack}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
          ) : (
            <span />
          )}

          {step < 3 ? (
            <Button
              type="button"
              size="lg"
              className={cn('rounded-full px-6', step === 2 && 'flex-1')}
              onClick={handleNext}
            >
              {step === 1 && hasDocs ? 'Next: Upload Docs' : 'Continue to Payment'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button type="submit" size="lg" className="flex-1 rounded-full" loading={submitting}>
              {feeAmount > 0 ? `Confirm & Submit (${formatINR(feeAmount)})` : 'Submit Application'}
            </Button>
          )}
        </div>
      ) : (
        <Button type="submit" size="lg" className="w-full rounded-full" loading={submitting}>
          Submit Service Application
        </Button>
      )}
    </form>
  );
}
