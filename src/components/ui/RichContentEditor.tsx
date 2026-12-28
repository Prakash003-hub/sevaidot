import { useRef, useState } from 'react';
import {
  Bold,
  Columns2,
  Eye,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  List,
  ListOrdered,
  Megaphone,
  Minus,
  PenLine,
  Table2,
} from 'lucide-react';
import { RichJobDetails } from '../jobs/RichJobDetails';
import { cn } from '../../lib/utils';

export type RichContentPreset = 'job' | 'update' | 'service' | 'chatbot';

const TEMPLATES: Record<RichContentPreset, (title?: string) => string> = {
  job: (title) => `H1: ${title || 'Recruitment Notification 2027'}
Brief overview of the recruitment drive, posts, and application instructions.

---
table:
Organization$TNPSC / Department Name
Post Name$Combined Technical / Clerical Posts
Total Vacancies$100 Posts
Qualification$Any Degree / Diploma / SSLC
Last Date$2027-02-01
Apply Link$https://apply.tnpscexams.in/

H2: Eligibility & Age Limit
- Permanent resident of Tamil Nadu / Indian citizen.
- Minimum age 18 years (relaxation as per govt norms).

H2: தேவையான ஆவணங்கள் (Required Documents)
table:
S.No$Document Name$Note
1$Aadhaar Card$Valid copy
2$Passport Photo & Signature$Clear white background
3$Educational Certificates$SSLC / Degree marksheets
4$Community / PSTM Certificate$If applicable

---ad---

H2: குறிப்பு (Note)
Double-check all details before final submission and keep the acknowledgement copy safe.`,

  update: (title) => `H1: ${title || 'Official Announcement & Notice'}
Key summary of this scheme, deadline, or public notice.

---
table:
Category$e-Sevai Notice
Applicable For$All Citizens / Students
Last Date$Check Official Portal
Portal Link$https://www.tnesevai.tn.gov.in/

H2: முக்கிய தகவல்கள் (Key Highlights)
- Keep Aadhaar linked mobile number active for OTP verification.
- Submit clear scanned copies (PDF / JPG under 5 MB).

img: /uploads/updates/demo_upd_scholarship.jpg | Announcement Preview

H2: குறிப்பு (Note)
Visit our service center or use the online chatbot for guided filing.`,

  service: (title) => `H1: ${title || 'Online Service Details'}

H2: விளக்கம் (Description)
Apply online through Subi Online Service with quick verification and status tracking.

H2: தகுதி (Eligibility)
- Resident of Tamil Nadu with valid ID & address proof.

H2: பயன்கள் (Benefits)
- Digital QR-verified certificate delivered safely.
- Useful for scholarships, admissions, banking, and government schemes.

H2: தேவையான ஆவணங்கள் (Required Documents)
table:
S.No$Document Name$Description
1$ஆதார் அட்டை (Aadhaar Card)$Applicant Aadhaar copy
2$குடும்ப அட்டை (Ration Card)$Address proof smart card
3$புகைப்படம் (Photo)$Recent passport-size photo

H2: குறிப்பு (Note)
Ensure your name and date of birth match across all uploaded documents.`,

  chatbot: (title) => `H1: ${title || 'Service Name (சேவை பெயர்)'}

H2: விளக்கம் (Description)
சேவை தொடர்பான அதிகாரப்பூர்வ விளக்கக் குறிப்பு.

H2: தகுதி (Eligibility)
தமிழ்நாட்டில் வசிக்கும் தகுதியுடைய குடிமக்கள்.

H2: பயன்கள் (Benefits)
- அரசின் அதிகாரப்பூர்வ சான்றிதழ் மற்றும் சேவையைப் பெறலாம்.
- கல்வி, வேலைவாய்ப்பு மற்றும் நலத்திட்டங்களுக்குப் பயன்படுத்தலாம்.

H2: தேவையான ஆவணங்கள் (Required Documents)
table:
S.No$Document Name$Description
1$ஆதார் அட்டை (Aadhaar Card)$விண்ணப்பதாரரின் ஆதார் நகல்
2$குடும்ப அட்டை (Ration Card)$முகவரிச் சான்று
3$புகைப்படம் (Photo)$பாஸ்போர்ட் அளவு புகைப்படம்

H2: குறிப்பு (Note)
அனைத்து ஆவணங்களின் விவரங்களையும் சரிபார்த்து சரியான தகவல்களுடன் விண்ணப்பிக்கவும்.`,
};

const DEFAULT_PLACEHOLDERS: Record<RichContentPreset, string> = {
  job: `H1: Main Title\nH2: Sub-Heading\nH3: Paragraph Header\n--- (horizontal separator line)\ntable:\nOrganization$TNPSC\nPost Name$Combined Technical Services\nApply Link$https://apply.tnpscexams.in/`,
  update: `H1: Announcement Headline\nH2: Key Highlights\n- Important point 1\n- Important point 2\ntable:\nItem$Details\nimg: /uploads/updates/sample.jpg | Caption`,
  service: `H1: Service Overview\nH2: விளக்கம் (Description)\nH2: தகுதி (Eligibility)\ntable:\nS.No$Document$Note\n1$Aadhaar Card$Required`,
  chatbot: `H1: Main Title\nH2: விளக்கம் (Description)\nH2: தேவையான ஆவணங்கள் (Required Documents)\ntable:\nS.No$Document Name$Description\n1$Document 1$Description 1\nH2: குறிப்பு (Note)`,
};

export function RichContentEditor({
  label,
  value,
  onChange,
  preset = 'job',
  titleHint,
  placeholder,
  rows = 8,
  required = false,
  className,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  preset?: RichContentPreset;
  titleHint?: string;
  placeholder?: string;
  rows?: number;
  required?: boolean;
  className?: string;
}) {
  const [mode, setMode] = useState<'write' | 'split' | 'preview'>('write');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertSnippet = (snippet: string, wrapSelected?: { before: string; after: string }) => {
    const el = textareaRef.current;
    const current = value || '';
    if (!el) {
      onChange(current ? `${current}\n${snippet}` : snippet);
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const selected = current.slice(start, end);

    let inserted = snippet;
    if (wrapSelected) {
      inserted = `${wrapSelected.before}${selected || 'bold text'}${wrapSelected.after}`;
    } else if (snippet.startsWith('H1: ') || snippet.startsWith('H2: ') || snippet.startsWith('H3: ') || snippet.startsWith('- ') || snippet.startsWith('1. ')) {
      inserted = `${start > 0 && current[start - 1] !== '\n' ? '\n' : ''}${snippet}${selected}`;
    } else if (start > 0 && current[start - 1] !== '\n') {
      inserted = `\n\n${snippet}`;
    }

    const next = current.slice(0, start) + inserted + current.slice(end);
    onChange(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = start + inserted.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const applyTemplate = () => {
    if (
      value?.trim() &&
      !window.confirm('Replace current content with the starter template?')
    ) {
      return;
    }
    onChange(TEMPLATES[preset](titleHint));
  };

  return (
    <div className={cn('space-y-2', className)}>
      {/* Header + Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs sm:text-sm font-extrabold text-slate-900">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setMode('write')}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors',
              mode === 'write' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
            )}
          >
            <PenLine className="h-3 w-3" /> Write
          </button>
          <button
            type="button"
            onClick={() => setMode('split')}
            className={cn(
              'hidden md:inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors',
              mode === 'split' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
            )}
          >
            <Columns2 className="h-3 w-3" /> Split
          </button>
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors',
              mode === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
            )}
          >
            <Eye className="h-3 w-3" /> Preview
          </button>
        </div>
      </div>

      {/* Formatting Toolbar */}
      {mode !== 'preview' && (
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/90 px-2 py-1.5">
          <button
            type="button"
            onClick={() => insertSnippet('H1: ')}
            title="Main Title (H1)"
            className="inline-flex items-center gap-0.5 rounded-lg bg-white border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300"
          >
            <Heading1 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('H2: ')}
            title="Sub-Heading (H2)"
            className="inline-flex items-center gap-0.5 rounded-lg bg-white border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300"
          >
            <Heading2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('H3: ')}
            title="Paragraph Header (H3)"
            className="inline-flex items-center gap-0.5 rounded-lg bg-white border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300"
          >
            <Heading3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('', { before: '**', after: '**' })}
            title="Bold"
            className="inline-flex items-center rounded-lg bg-white border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('- ')}
            title="Bullet List"
            className="inline-flex items-center rounded-lg bg-white border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300"
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('1. ')}
            title="Numbered List"
            className="inline-flex items-center rounded-lg bg-white border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300"
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('---\n')}
            title="Horizontal Divider Line"
            className="inline-flex items-center gap-0.5 rounded-lg bg-white border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300"
          >
            <Minus className="h-3.5 w-3.5" /> Line
          </button>
          <button
            type="button"
            onClick={() =>
              insertSnippet(
                preset === 'job'
                  ? 'table:\nOrganization$Department Name\nPost Name$Position Title\nApply Link$https://example.com/\n'
                  : 'table:\nS.No$Document Name$Description\n1$Aadhaar Card$Valid copy\n2$Ration Card$Address proof\n'
              )
            }
            title="Insert Table"
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-300 px-2 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
          >
            <Table2 className="h-3.5 w-3.5" /> Table
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('img: /uploads/jobs/sample.jpg | Caption\n')}
            title="Insert Inline Image"
            className="inline-flex items-center gap-1 rounded-lg bg-sky-50 border border-sky-200 px-2 py-1 text-[11px] font-bold text-sky-800 hover:bg-sky-100"
          >
            <ImageIcon className="h-3.5 w-3.5" /> Image
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('---ad---\n')}
            title="Insert 16:9 Inline Ad Break"
            className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
          >
            <Megaphone className="h-3.5 w-3.5" /> Ad
          </button>
          <button
            type="button"
            onClick={applyTemplate}
            title="Insert Starter Template"
            className="ml-auto inline-flex items-center gap-1 rounded-lg bg-violet-50 border border-violet-300 px-2.5 py-1 text-[11px] font-bold text-violet-800 hover:bg-violet-100"
          >
            <FileText className="h-3.5 w-3.5" /> Template
          </button>
        </div>
      )}

      {/* Write / Split / Preview Body */}
      <div className={cn('grid gap-3', mode === 'split' ? 'md:grid-cols-2' : 'grid-cols-1')}>
        {mode !== 'preview' && (
          <textarea
            ref={textareaRef}
            rows={rows}
            required={required}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder || DEFAULT_PLACEHOLDERS[preset]}
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 font-mono text-xs sm:text-[13px] leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-[#128c55] focus:outline-none focus:ring-2 focus:ring-emerald-500/20 resize-y"
          />
        )}

        {mode !== 'write' && (
          <div className="min-h-[160px] max-h-[420px] overflow-y-auto rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs slim-scroll">
            {value?.trim() ? (
              <RichJobDetails content={value} />
            ) : (
              <p className="py-10 text-center text-xs text-slate-400">
                Nothing to preview yet. Switch to Write or click Template.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Formatting Guide (matching reference screenshot style) */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 text-[11px] text-slate-600 leading-relaxed space-y-0.5">
        <p className="font-extrabold text-slate-800">💡 Formatting Guide:</p>
        <p>
          • <code className="font-bold text-slate-900">H1:</code> Title &nbsp;|&nbsp;{' '}
          <code className="font-bold text-slate-900">H2:</code> Heading &nbsp;|&nbsp;{' '}
          <code className="font-bold text-slate-900">H3:</code> Sub-Heading &nbsp;|&nbsp;{' '}
          <code className="font-bold text-slate-900">**bold**</code>
        </p>
        <p>
          • <code className="font-bold text-slate-900">---</code> (3 hyphens for horizontal divider line) &nbsp;|&nbsp;{' '}
          <code className="font-bold text-slate-900">-</code> bullets &nbsp;|&nbsp;{' '}
          <code className="font-bold text-slate-900">1.</code> numbered list
        </p>
        <p>
          • <code className="font-bold text-slate-900">table:</code> followed by lines separated by{' '}
          <code className="font-bold text-slate-900">$</code> (or <code className="font-bold text-slate-900">,</code> /{' '}
          <code className="font-bold text-slate-900">|</code>) for styled green tables
        </p>
        <p>
          • <code className="font-bold text-slate-900">img: URL | Caption</code> for inline images &nbsp;|&nbsp;{' '}
          <code className="font-bold text-slate-900">---ad---</code> for a 16:9 ad break
        </p>
        <p>
          • URLs starting with <code className="font-semibold text-[#0f7a49]">https://</code> in tables or text automatically convert into clickable links!
        </p>
      </div>
    </div>
  );
}
