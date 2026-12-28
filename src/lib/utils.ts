import type { TimestampLike, ApplicationStatus, PaymentStatus } from '../types';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || `item-${Date.now()}`;
}

export function formatINR(amount: number | undefined | null): string {
  if (amount === undefined || amount === null || Number.isNaN(amount)) {
    return '₹0';
  }
  if (amount === 0) return 'Free';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function toDateValue(ts: TimestampLike | string | Date | null | undefined): Date | null {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof ts.toDate === 'function') return ts.toDate();
  if (typeof ts.seconds === 'number') return new Date(ts.seconds * 1000);
  return null;
}

export function formatDate(ts: TimestampLike | string | Date | null | undefined): string {
  const d = toDateValue(ts);
  if (!d) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(ts: TimestampLike | string | Date | null | undefined): string {
  const d = toDateValue(ts);
  if (!d) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isDateExpired(dateStr?: string): boolean {
  if (!dateStr) return false;
  const today = new Date().toISOString().slice(0, 10);
  return dateStr.slice(0, 10) < today;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getApiErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return 'Something went wrong. Please try again.';
}

export const getFirebaseErrorMessage = getApiErrorMessage;

export const APPLICATION_STATUS_META: Record<
  ApplicationStatus,
  { label: string; tone: 'blue' | 'amber' | 'teal' | 'emerald' | 'rose' | 'slate' }
> = {
  submitted: { label: 'Submitted', tone: 'blue' },
  under_review: { label: 'Under Review', tone: 'amber' },
  documents_required: { label: 'Documents Required', tone: 'rose' },
  processing: { label: 'Processing', tone: 'teal' },
  approved: { label: 'Approved', tone: 'emerald' },
  completed: { label: 'Completed', tone: 'emerald' },
  rejected: { label: 'Rejected', tone: 'rose' },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; tone: 'slate' | 'amber' | 'emerald' | 'blue' }
> = {
  unpaid: { label: 'Unpaid', tone: 'slate' },
  pending: { label: 'Pending Verification', tone: 'amber' },
  paid: { label: 'Paid', tone: 'emerald' },
  refunded: { label: 'Refunded', tone: 'blue' },
};

export function validateFile(
  file: File,
  kind: 'image' | 'document',
  maxSizeMb = kind === 'image' ? 5 : 10
): string | null {
  const maxBytes = maxSizeMb * 1024 * 1024;
  if (file.size <= 0) return 'File is empty.';
  if (file.size > maxBytes) {
    return `File exceeds maximum size of ${maxSizeMb} MB.`;
  }
  if (kind === 'image') {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      return 'Only JPG, PNG, WEBP, or GIF images are allowed.';
    }
  } else {
    const allowed = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    if (!allowed.includes(file.type)) {
      return 'Only PDF, DOC, DOCX, JPG, PNG, or WEBP files are allowed.';
    }
  }
  return null;
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export const DEFAULT_SHARE_HEADERS: Record<'job' | 'info' | 'service' | 'general', string> = {
  job: '📢 வேலைவாய்ப்பு அறிவிப்பு (Job Alert)',
  info: 'ℹ️ முக்கிய தகவல் (Info & Update)',
  service: '📄 ஆன்லைன் சேவை (Online Service)',
  general: '✨ Subi Online Service',
};

export const DEFAULT_SHARE_FOOTER =
  '📲 உடனடி சேவை & வேலைவாய்ப்பு தகவல்களுக்கு எங்களை தொடர்பு கொள்ளவும்.';

export function buildSectionWhatsAppShareUrl({
  type = 'general',
  title,
  text,
  url,
  customShare,
  headerOverride,
  footerOverride,
  supportPhone,
}: {
  type?: 'job' | 'info' | 'service' | 'general';
  title: string;
  text?: string;
  url?: string;
  customShare?: string;
  headerOverride?: string;
  footerOverride?: string;
  supportPhone?: string;
}): string {
  const header = (headerOverride || DEFAULT_SHARE_HEADERS[type]).trim();
  const body = (customShare || '').trim() || [title.trim(), (text || '').trim()].filter(Boolean).join('\n');
  const linkLine = url ? `\n\n🔗 ${url}` : '';
  const footerBase = (footerOverride || DEFAULT_SHARE_FOOTER).trim();
  const phoneDigits = (supportPhone || '').replace(/\D/g, '');
  const contactLine = phoneDigits ? `\nWhatsApp: +${phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits}` : '';
  const message = `${header}\n\n${body}${linkLine}\n\n${footerBase}${contactLine}`;
  return buildWhatsAppShareUrl(message);
}

/**
 * Splits bilingual titles like "வருமானச் சான்றிதழ் (Income Certificate)"
 * into { primary, secondary }.
 */
export function splitBilingualTitle(text?: string): { primary: string; secondary: string } {
  if (!text) return { primary: '', secondary: '' };
  const clean = text.replace(/^[^\w\s\u0B80-\u0BFF]+/gu, '').trim();
  const match = clean.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (match) {
    return { primary: match[1].trim(), secondary: match[2].trim() };
  }
  return { primary: clean || text.trim(), secondary: '' };
}

export function buildUpiPayUrl({
  upiId,
  payeeName,
  amount,
  note,
}: {
  upiId: string;
  payeeName: string;
  amount: number;
  note?: string;
}): string {
  const trimmed = upiId.trim();
  const pa = /^\d{10}$/.test(trimmed) ? `${trimmed}@okaxis` : trimmed;
  const params = new URLSearchParams({
    pa,
    pn: payeeName,
    am: String(amount),
    cu: 'INR',
    tn: note || `Payment for ${payeeName}`,
  });
  return `upi://pay?${params.toString()}`;
}

export function buildGoogleMapsDirectionsUrl(address: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}

export function safeExternalHref(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return trimmed;
  if (/^(https?:\/\/|tel:|mailto:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('wa.me/')) return `https://${trimmed}`;
  return '';
}
