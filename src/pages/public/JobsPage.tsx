import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Calendar, ChevronRight, MapPin, Search, Share2 } from 'lucide-react';
import { jobService } from '../../services/apiServices';
import { buildWhatsAppShareUrl, formatDate, isDateExpired } from '../../lib/utils';
import { Badge, EmptyState, ErrorState, LoadingState, Select } from '../../components/ui/Primitives';
import type { JobPosting } from '../../types';

export function JobsPage() {
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      setJobs(await jobService.getJobs());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load job alerts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(jobs.map((j) => j.category).filter(Boolean))).sort(),
    [jobs]
  );
  const locations = useMemo(
    () => Array.from(new Set(jobs.map((j) => j.location).filter(Boolean))).sort(),
    [jobs]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter((j) => {
      if (category && j.category !== category) return false;
      if (location && j.location !== location) return false;
      if (!q) return true;
      return [j.title, j.companyName, j.location, j.qualifications, j.description]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [jobs, query, category, location]);

  return (
    <div className="pb-10">
      <div className="mx-auto max-w-4xl px-3 sm:px-6 pt-3 space-y-3">
        {/* Frosted Layer 1 Search & Filters */}
        <div className="ui-layer-1 rounded-2xl p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search jobs (தமிழ் / Eng)..."
              className="w-full rounded-full border border-slate-300 bg-slate-50 py-1.5 pl-9 pr-4 text-sm focus:border-[#128c55] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="sm:col-span-3">
            <Select className="py-1.5 text-xs" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-3">
            <Select className="py-1.5 text-xs" value={location} onChange={(e) => setLocation(e.target.value)}>
              <option value="">All Locations</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </Select>
          </div>
        </div>

        {loading && <LoadingState label="Loading job alerts..." />}
        {!loading && error && <ErrorState message={error} onRetry={load} />}
        {!loading && !error && filtered.length === 0 && (
          <EmptyState title="No job alerts found" description="Clear filters to see all listings." />
        )}

        {/* 2-Column Poster Card Grid (matches reference screenshot!) */}
        {!loading && !error && filtered.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {filtered.map((job) => {
              const expired = job.status === 'expired' || isDateExpired(job.deadline);
              const shareText =
                job.whatsappShareText ||
                `${job.title}\n${job.companyName} · ${job.location}\nLast Date: ${formatDate(job.deadline)}\n${window.location.origin}/jobs/${job.slug || job.id}`;

              return (
                <article
                  key={job.id}
                  className="ui-layer-1 flex flex-col rounded-2xl p-3.5 hover:border-[#128c55]/50 hover:shadow-md transition-all space-y-2.5"
                >
                  <div className="space-y-1.5">
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug line-clamp-2 min-h-[2.6rem]">
                      {job.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {job.deadline && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                            expired
                              ? 'border-slate-200 bg-slate-100 text-slate-500'
                              : 'border-rose-200 bg-rose-50 text-rose-600'
                          }`}
                        >
                          Last Date: {formatDate(job.deadline)}
                        </span>
                      )}
                      {expired && <Badge tone="rose">Expired</Badge>}
                      {job.comingSoon && !expired && <Badge tone="amber">Soon</Badge>}
                    </div>
                  </div>

                  {job.bannerUrl ? (
                    <Link to={`/jobs/${job.slug || job.id}`} className="block overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                      <img
                        src={job.bannerUrl}
                        alt={job.title}
                        className="w-full aspect-square object-cover"
                      />
                    </Link>
                  ) : (
                    <Link
                      to={`/jobs/${job.slug || job.id}`}
                      className="flex flex-col items-center justify-center text-center rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-lime-50 p-5 aspect-[4/3] space-y-2"
                    >
                      {job.companyLogoUrl ? (
                        <img src={job.companyLogoUrl} alt={job.companyName} className="h-14 w-14 rounded-xl border border-emerald-200 object-cover bg-white" />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#128c55] text-white shadow-sm">
                          <Building2 className="h-6 w-6" />
                        </div>
                      )}
                      <p className="text-xs font-extrabold text-[#0f7a49] line-clamp-2">{job.companyName}</p>
                      <p className="text-[11px] text-slate-600 inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-[#128c55]" /> {job.location}
                      </p>
                      {job.salary && (
                        <span className="rounded-full bg-[#128c55]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#0f7a49]">
                          {job.salary}
                        </span>
                      )}
                      {job.qualifications && (
                        <span className="text-[10px] font-medium text-slate-500 line-clamp-1">
                          {job.qualifications}
                        </span>
                      )}
                    </Link>
                  )}

                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-3 flex-1">
                    {job.description}
                  </p>

                  {/* Full-width emerald CTA + WhatsApp Share square icon */}
                  <div className="flex items-center gap-2 pt-1">
                    <Link
                      to={`/jobs/${job.slug || job.id}`}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#128c55] px-3 py-2 text-xs font-bold text-white hover:bg-[#0f7a49] transition-colors"
                    >
                      View Details &amp; Apply <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                    <a
                      href={buildWhatsAppShareUrl(shareText)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Share on WhatsApp"
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#128c55] text-white hover:bg-[#0f7a49] shrink-0"
                    >
                      <Share2 className="h-4 w-4" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
