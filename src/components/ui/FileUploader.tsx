import { useRef, useState } from 'react';
import { CheckCircle2, Expand, Eye, FileText, Link2, Loader2, Plus, RefreshCw, Upload, X } from 'lucide-react';
import { uploadService } from '../../services/apiServices';
import { getAuthorizedFileUrl } from '../../lib/api';
import { resizeImageToAspect, type AspectPreset } from '../../lib/imageResize';
import { validateFile, getApiErrorMessage, formatBytes, safeExternalHref } from '../../lib/utils';
import { ImageLightbox } from './ImageLightbox';
import type { UploadedDocument } from '../../types';

export type ImageCropChoice = 'original' | AspectPreset;

const CROP_OPTIONS: Array<{ value: ImageCropChoice; label: string; previewCls: string }> = [
  { value: 'square', label: '1:1 Square (1024×1024)', previewCls: 'aspect-square max-h-60' },
  { value: 'landscape', label: '16:9 / 1.91:1 Wide (1200×630)', previewCls: 'aspect-[1.91/1]' },
  { value: 'banner', label: '2.35:1 Banner (1410×600)', previewCls: 'aspect-[2.35/1]' },
  { value: 'portrait', label: '9:16 Portrait (720×1280)', previewCls: 'aspect-[9/16] max-h-64' },
  { value: 'original', label: 'Original Size (No Crop)', previewCls: 'max-h-56' },
];

export function PublicImageUploader({
  label,
  value,
  folder,
  aspectPreset,
  allowAspectSelect = false,
  allowUrlInput = false,
  hint,
  onChange,
}: {
  label: string;
  value?: string;
  folder: 'home' | 'services' | 'jobs' | 'updates' | 'branding' | 'ads';
  aspectPreset?: ImageCropChoice;
  allowAspectSelect?: boolean;
  allowUrlInput?: boolean;
  hint?: string;
  onChange: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cropChoice, setCropChoice] = useState<ImageCropChoice>(aspectPreset || 'original');
  const [urlDraft, setUrlDraft] = useState('');

  const activeChoice: ImageCropChoice = allowAspectSelect ? cropChoice : (aspectPreset || 'original');
  const previewMeta = CROP_OPTIONS.find((o) => o.value === activeChoice) || CROP_OPTIONS[4];

  const handleFile = async (file?: File) => {
    if (!file) return;
    const validationErr = validateFile(file, 'image', 5);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    try {
      setError(null);
      setUploading(true);
      const finalFile = activeChoice !== 'original' ? await resizeImageToAspect(file, activeChoice) : file;
      const uploaded = await uploadService.uploadPublicImage(finalFile, folder);
      onChange(uploaded.url);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const applyUrl = () => {
    const cleaned = safeExternalHref(urlDraft);
    if (!cleaned) {
      setError('Enter a valid /uploads/... path or https:// image URL.');
      return;
    }
    setError(null);
    onChange(cleaned);
    setUrlDraft('');
  };

  return (
    <div className="space-y-2 rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-wide text-slate-700">{label}</div>
          {hint && <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>}
        </div>
        {allowAspectSelect && (
          <select
            value={cropChoice}
            onChange={(e) => setCropChoice(e.target.value as ImageCropChoice)}
            aria-label="Image crop aspect ratio"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 focus:border-[#128c55] focus:outline-none"
          >
            {CROP_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {value ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-center bg-slate-100">
            <img
              src={value}
              alt={label}
              className={`w-full object-cover ${previewMeta.previewCls}`}
            />
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-3 py-1.5 text-xs">
            <span className="truncate text-slate-600">{value}</span>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
                className="font-bold text-[#128c55] hover:text-emerald-900"
              >
                {uploading ? 'Uploading...' : 'Replace'}
              </button>
              <button
                type="button"
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1 font-bold text-rose-600 hover:text-rose-800"
              >
                <X className="h-3.5 w-3.5" /> Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-400/80 bg-white px-4 py-3.5 text-sm font-bold text-[#0f7a49] hover:border-[#128c55] hover:bg-emerald-50/50 transition-colors"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin text-[#128c55]" /> : <Upload className="h-4 w-4 text-[#128c55]" />}
          <span>{uploading ? 'Processing & uploading...' : 'Upload Local Image File'}</span>
        </button>
      )}

      {allowUrlInput && (
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyUrl();
                }
              }}
              placeholder="Or paste image URL /uploads/... or https://..."
              className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#128c55] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={applyUrl}
            disabled={!urlDraft.trim()}
            className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#0f7a49] hover:bg-emerald-100 disabled:opacity-40"
          >
            Use URL
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}

export function PrivateDocUploader({
  label,
  required,
  maxSizeMb = 10,
  acceptedTypes = 'image/*,.pdf,.doc,.docx',
  uploadedDoc,
  onUploaded,
  onRemove,
}: {
  label: string;
  required?: boolean;
  maxSizeMb?: number;
  acceptedTypes?: string;
  uploadedDoc?: UploadedDocument;
  onUploaded: (doc: UploadedDocument) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const handleFile = async (file?: File) => {
    if (!file) return;
    const err = validateFile(file, 'document', maxSizeMb);
    if (err) {
      setError(err);
      return;
    }
    try {
      setError(null);
      setUploading(true);
      const doc = await uploadService.uploadPrivateDocument(file, label);
      onUploaded(doc);
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const isImage = Boolean(uploadedDoc?.contentType?.startsWith('image/'));
  const authorizedUrl = uploadedDoc ? getAuthorizedFileUrl(uploadedDoc.url) : '';

  return (
    <div className="space-y-1.5">
      {uploadedDoc ? (
        /* Clear Direct Preview Card */
        <div className="overflow-hidden rounded-2xl border border-[#074d3b]/35 bg-white shadow-[0_4px_16px_rgba(4,53,40,0.06)]">
          {/* Card Status Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#edf7f3]/70 px-3.5 py-2.5">
            <div className="min-w-0 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#074d3b] shrink-0" />
              <div className="min-w-0">
                <p className="truncate text-xs sm:text-sm font-extrabold text-[#0f241d]">
                  {label}
                  {required && <span className="ml-0.5 text-rose-600">*</span>}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {uploadedDoc.fileName} · {formatBytes(uploadedDoc.size)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isImage ? (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#074d3b] hover:bg-emerald-50"
                >
                  <Expand className="h-3 w-3" /> Zoom
                </button>
              ) : (
                <a
                  href={authorizedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#074d3b] hover:bg-emerald-50"
                >
                  <Eye className="h-3 w-3" /> Open
                </a>
              )}
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className={`h-3 w-3 ${uploading ? 'animate-spin' : ''}`} /> Replace
              </button>
              <button
                type="button"
                onClick={onRemove}
                aria-label={`Remove ${label}`}
                className="inline-flex items-center justify-center rounded-lg bg-rose-50 border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Spacious Direct Preview Surface */}
          {isImage ? (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label={`Zoom preview of ${label}`}
              className="group relative block w-full bg-slate-50/80 p-2 cursor-zoom-in"
            >
              <img
                src={authorizedUrl}
                alt={uploadedDoc.fileName}
                className="mx-auto max-h-64 w-full rounded-xl object-contain bg-white border border-slate-100"
              />
              {uploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/80">
                  <Loader2 className="h-6 w-6 animate-spin text-[#074d3b]" />
                </div>
              )}
            </button>
          ) : (
            <div className="flex items-center justify-between gap-3 bg-slate-50/70 px-4 py-5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-50 border border-rose-200 text-rose-600">
                  <FileText className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#0f241d]">{uploadedDoc.fileName}</p>
                  <p className="text-[11px] text-slate-500">
                    {uploadedDoc.fileName.split('.').pop()?.toUpperCase() || 'DOCUMENT'} · {formatBytes(uploadedDoc.size)} · Ready to submit
                  </p>
                </div>
              </div>
              <a
                href={authorizedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 rounded-full bg-[#074d3b] px-3.5 py-1.5 text-xs font-bold text-[#c5ef6c] hover:bg-[#043528]"
              >
                Preview
              </a>
            </div>
          )}
        </div>
      ) : (
        /* Tall Clean Empty Upload Slot (matches reference UI!) */
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          aria-label={`Upload ${label}`}
          className="group relative flex min-h-[158px] w-full flex-col items-center justify-center gap-2.5 rounded-2xl border border-slate-200/90 bg-[#f1f3f2] px-4 py-6 text-center transition-all hover:border-[#074d3b]/50 hover:bg-[#edf7f3]/75 focus:outline-none focus:ring-2 focus:ring-[#074d3b]/20"
        >
          <span
            className={`absolute right-3 top-3 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              required ? 'bg-rose-50 text-rose-600 border border-rose-200' : 'bg-white text-slate-500 border border-slate-200'
            }`}
          >
            {required ? 'Required' : 'Optional'}
          </span>

          <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-slate-400 bg-white/60 text-slate-500 transition-all group-hover:border-[#074d3b] group-hover:bg-[#c5ef6c] group-hover:text-[#043528]">
            {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-6 w-6 stroke-[2]" />}
          </span>

          <div className="space-y-0.5">
            <p className="text-sm font-extrabold text-[#0f241d]">
              {uploading ? 'Uploading document...' : label}
            </p>
            <p className="text-[11px] font-medium text-slate-500">
              Tap to choose photo or PDF · Max {maxSizeMb} MB
            </p>
          </div>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={acceptedTypes}
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

      {isImage && uploadedDoc && (
        <ImageLightbox
          items={[
            {
              imageUrl: authorizedUrl,
              title: label,
              subtitle: `${uploadedDoc.fileName} · ${formatBytes(uploadedDoc.size)}`,
              badge: 'Uploaded Preview',
            },
          ]}
          activeIndex={lightboxOpen ? 0 : null}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </div>
  );
}
