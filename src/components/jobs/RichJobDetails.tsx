import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Megaphone } from 'lucide-react';
import type { AdBannerItem } from '../../types';
import { safeExternalHref } from '../../lib/utils';

type Block =
  | { type: 'h1'; text: string }
  | { type: 'h2'; text: string; isNote?: boolean }
  | { type: 'h3'; text: string }
  | { type: 'p'; text: string }
  | { type: 'note'; text: string }
  | { type: 'bullet'; text: string }
  | { type: 'numbered'; num: string; text: string }
  | { type: 'hr' }
  | { type: 'ad' }
  | { type: 'img'; url: string; caption?: string }
  | { type: 'table'; rows: string[][] };

function decorateH2(raw: string): { title: string; isNote: boolean } {
  const clean = raw.replace(/^[^\w\s\u0B80-\u0BFF]+/gu, '').trim();
  if (/^விளக்கம்/i.test(clean)) return { title: raw.includes('📌') ? raw : `📌 ${raw}`, isNote: false };
  if (/^தகுதி/i.test(clean)) return { title: raw.includes('✅') ? raw : `✅ ${raw}`, isNote: false };
  if (/^பயன்கள்/i.test(clean)) return { title: raw.includes('🎯') ? raw : `🎯 ${raw}`, isNote: false };
  if (/^தேவையான ஆவணங்கள்/i.test(clean)) return { title: raw.includes('📄') ? raw : `📄 ${raw}`, isNote: false };
  if (/^குறிப்பு/i.test(clean)) return { title: raw.includes('💡') ? raw : `💡 ${raw}`, isNote: true };
  return { title: raw, isNote: false };
}

function parseBlocks(content: string): Block[] {
  const lines = content.split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();
    if (!line) {
      i += 1;
      continue;
    }
    if (line === '---') {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }
    if (/^(---ad---|---img---|\[ad\]|\[img\])$/i.test(line)) {
      blocks.push({ type: 'ad' });
      i += 1;
      continue;
    }
    if (/^img:\s*/i.test(line)) {
      const rest = line.replace(/^img:\s*/i, '').trim();
      const [rawUrl, ...capParts] = rest.split('|');
      const url = safeExternalHref(rawUrl);
      if (url) {
        blocks.push({ type: 'img', url, caption: capParts.join('|').trim() || undefined });
      }
      i += 1;
      continue;
    }
    if (line.toLowerCase() === 'table:') {
      i += 1;
      const rows: string[][] = [];
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !lines[i].trim().startsWith('H1:') &&
        !lines[i].trim().startsWith('H2:') &&
        !lines[i].trim().startsWith('H3:') &&
        lines[i].trim() !== '---' &&
        (lines[i].includes('$') || lines[i].includes('|') || lines[i].includes(','))
      ) {
        const sep = lines[i].includes('$') ? '$' : lines[i].includes('|') ? '|' : ',';
        rows.push(lines[i].split(sep).map((cell) => cell.trim()));
        i += 1;
      }
      if (rows.length > 0) blocks.push({ type: 'table', rows });
      continue;
    }
    if (line.startsWith('H1:')) {
      blocks.push({ type: 'h1', text: line.slice(3).trim() });
    } else if (line.startsWith('H2:')) {
      const decorated = decorateH2(line.slice(3).trim());
      blocks.push({ type: 'h2', text: decorated.title, isNote: decorated.isNote });
    } else if (line.startsWith('H3:')) {
      blocks.push({ type: 'h3', text: line.slice(3).trim() });
    } else if (line.startsWith('- ') || (line.startsWith('* ') && !line.startsWith('**'))) {
      blocks.push({ type: 'bullet', text: line.replace(/^[-*]\s+/, '').trim() });
    } else {
      const numMatch = line.match(/^(\d+)\.\s+(.*)/);
      if (numMatch) {
        blocks.push({ type: 'numbered', num: numMatch[1], text: numMatch[2].trim() });
      } else {
        const prev = blocks[blocks.length - 1];
        if (prev && (prev.type === 'note' || (prev.type === 'h2' && prev.isNote))) {
          blocks.push({ type: 'note', text: line });
        } else {
          blocks.push({ type: 'p', text: line });
        }
      }
    }
    i += 1;
  }

  return blocks;
}

function renderInlineFormatting(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|https?:\/\/[^\s)]+)/g);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#0f7a49] underline hover:text-emerald-900 break-all"
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function InlineAdCard({ ad }: { ad: AdBannerItem }) {
  const href = safeExternalHref(ad.targetUrl);
  const content = (
    <div className="relative my-3 overflow-hidden rounded-2xl border border-emerald-300/70 bg-slate-900 aspect-[16/9] shadow-sm group">
      {ad.imageUrl ? (
        <img
          src={ad.imageUrl}
          alt={ad.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#075e54] to-[#128c55] p-6 text-center text-white">
          <p className="text-lg font-extrabold">{ad.title}</p>
        </div>
      )}
      <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border border-white/25 bg-slate-950/75 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 backdrop-blur-sm">
        <Megaphone className="h-3 w-3" /> Sponsored
      </span>
      <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-[#128c55] px-3 py-1.5 text-[11px] font-bold text-white shadow">
        Open <ExternalLink className="h-3 w-3" />
      </span>
    </div>
  );

  if (!href) return content;
  if (href.startsWith('/')) return <Link to={href}>{content}</Link>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {content}
    </a>
  );
}

export function RichJobDetails({
  content,
  inlineAds = [],
  compact = false,
}: {
  content?: string;
  inlineAds?: AdBannerItem[];
  compact?: boolean;
}) {
  if (!content || !content.trim()) return null;

  const activeAds = inlineAds.filter((a) => a.enabled);
  const blocks = parseBlocks(content);
  const hasExplicitAd = blocks.some((b) => b.type === 'ad');
  let adCursor = 0;
  let headingCount = 0;
  let autoInjected = false;

  const nextAd = () => {
    if (activeAds.length === 0) return null;
    const item = activeAds[adCursor % activeAds.length];
    adCursor += 1;
    return <InlineAdCard key={`inline-ad-${adCursor}`} ad={item} />;
  };

  return (
    <div className={compact ? 'space-y-2 text-slate-800' : 'space-y-3 text-slate-800'}>
      {blocks.map((block, idx) => {
        if (block.type === 'ad') {
          return nextAd();
        }
        if (block.type === 'img') {
          return (
            <figure key={idx} className="my-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-xs">
              <img
                src={block.url}
                alt={block.caption || 'Detail image'}
                className="w-full max-h-96 object-contain mx-auto bg-white"
              />
              {block.caption && (
                <figcaption className="border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-center text-xs italic text-slate-600">
                  {block.caption}
                </figcaption>
              )}
            </figure>
          );
        }
        if (block.type === 'hr') {
          return <hr key={idx} className="my-3 border-emerald-200" />;
        }
        if (block.type === 'h1' || block.type === 'h2' || block.type === 'h3') {
          headingCount += 1;
          const injectBefore = !hasExplicitAd && !autoInjected && activeAds.length > 0 && headingCount === 2;
          if (injectBefore) autoInjected = true;
          return (
            <div key={idx}>
              {injectBefore && nextAd()}
              {block.type === 'h1' && (
                <h3 className={compact ? 'text-sm font-extrabold text-slate-900 border-b-2 border-[#128c55] pb-1 pt-1' : 'text-base sm:text-lg font-extrabold text-slate-900 pt-2 border-b-2 border-emerald-200 pb-1'}>
                  {renderInlineFormatting(block.text)}
                </h3>
              )}
              {block.type === 'h2' && (
                <h4 className={compact ? 'text-xs sm:text-sm font-extrabold text-[#0f7a49] pt-1.5' : 'text-sm sm:text-base font-extrabold text-[#0f7a49] pt-2'}>
                  {renderInlineFormatting(block.text)}
                </h4>
              )}
              {block.type === 'h3' && (
                <h5 className="text-xs sm:text-sm font-bold text-slate-800 pt-1">
                  {renderInlineFormatting(block.text)}
                </h5>
              )}
            </div>
          );
        }
        if (block.type === 'bullet') {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1 text-xs sm:text-sm leading-relaxed text-slate-700">
              <span className="font-bold text-[#128c55] mt-0.5">•</span>
              <span className="flex-1">{renderInlineFormatting(block.text)}</span>
            </div>
          );
        }
        if (block.type === 'numbered') {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1 text-xs sm:text-sm leading-relaxed text-slate-700">
              <span className="font-extrabold text-[#0f7a49] min-w-[1.25rem]">{block.num}.</span>
              <span className="flex-1">{renderInlineFormatting(block.text)}</span>
            </div>
          );
        }
        if (block.type === 'note') {
          return (
            <div key={idx} className="rounded-xl border border-amber-300/80 border-l-4 border-l-amber-500 bg-amber-500/[0.08] backdrop-blur-xs px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed text-amber-950">
              {renderInlineFormatting(block.text)}
            </div>
          );
        }
        if (block.type === 'table') {
          const maxCols = Math.max(...block.rows.map((r) => r.length));
          const isMultiColHeader = maxCols >= 3 && block.rows.length >= 2;
          return (
            <div key={idx} className="ui-layer-3 overflow-x-auto rounded-xl">
              <table className="w-full text-xs sm:text-sm border-collapse">
                {isMultiColHeader && (
                  <thead>
                    <tr className="bg-[#0d6f45]/[0.10] border-b-2 border-[#128c55]/60 text-left">
                      {block.rows[0].map((cell, cIdx) => (
                        <th key={cIdx} className="px-3.5 py-2.5 font-extrabold text-[#064e3b] border-r border-[#128c55]/15 last:border-r-0">
                          {renderInlineFormatting(cell)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                )}
                <tbody className="divide-y divide-[#128c55]/15">
                  {(isMultiColHeader ? block.rows.slice(1) : block.rows).map((row, rIdx) => (
                    <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white/80' : 'bg-[#0d6f45]/[0.05]'}>
                      {isMultiColHeader ? (
                        row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={
                              cIdx === 0
                                ? 'px-3.5 py-2 font-bold text-slate-900 border-r border-[#128c55]/15 last:border-r-0'
                                : 'px-3.5 py-2 text-slate-700 border-r border-[#128c55]/15 last:border-r-0 break-words'
                            }
                          >
                            {renderInlineFormatting(cell)}
                          </td>
                        ))
                      ) : (
                        <>
                          <td className="px-3.5 py-2 font-bold text-[#064e3b] w-2/5 border-r border-[#128c55]/15 bg-[#0d6f45]/[0.04]">
                            {renderInlineFormatting(row[0] || '')}
                          </td>
                          <td className="px-3.5 py-2 text-slate-700 break-words">
                            {renderInlineFormatting(row.slice(1).join(' '))}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <p key={idx} className="text-xs sm:text-sm leading-relaxed text-slate-700">
            {renderInlineFormatting(block.text)}
          </p>
        );
      })}
    </div>
  );
}
