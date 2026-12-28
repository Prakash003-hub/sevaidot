import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { catalogService, cmsService, jobService, updatesService } from '../../services/apiServices';
import { useSite } from '../../context/SiteContext';
import { HomeSectionRenderer } from '../../components/home/SectionRenderer';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/Primitives';
import { safeExternalHref } from '../../lib/utils';
import type { AdBannerItem, HomeSection, JobPosting, ServiceCategory, ServiceItem, UpdateItem } from '../../types';

function FeaturedNoticeStrip({ ads }: { ads: AdBannerItem[] }) {
  const [index, setIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (ads.length <= 1 || dismissed) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % ads.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [ads.length, dismissed]);

  if (dismissed || ads.length === 0) return null;
  const active = ads[index % ads.length];
  const href = safeExternalHref(active.targetUrl || '/services') || '/services';
  const isExternal = /^https?:\/\//i.test(href);

  const card = (
    <div className="group flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-white px-4 py-3 shadow-xs hover:border-[#128c55] transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        {active.imageUrl && (
          <img
            src={active.imageUrl}
            alt={active.title}
            className="h-10 w-16 rounded-lg border border-slate-200 object-cover shrink-0 bg-slate-50"
          />
        )}
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#128c55]">
            Featured
          </p>
          <p className="truncate text-sm font-extrabold text-slate-900">{active.title}</p>
        </div>
      </div>
      <span className="hidden sm:inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#128c55] mr-6">
        Open <ArrowRight className="h-3.5 w-3.5" />
      </span>
    </div>
  );

  return (
    <div className="mx-auto max-w-2xl px-3 sm:px-5 py-2">
      <div className="relative">
        {isExternal ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className="block">
            {card}
          </a>
        ) : (
          <Link to={href} className="block">
            {card}
          </Link>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss featured notice"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#7A8781] hover:bg-[#F2F5F3] hover:text-[#111C18]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function HomePage() {
  const { settings } = useSite();
  const [sections, setSections] = useState<HomeSection[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [updates, setUpdates] = useState<UpdateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const homeStripAds = useMemo(
    () => (settings?.ads?.items || []).filter((a) => a.enabled && a.placement === 'home_strip'),
    [settings]
  );

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const [secList, srvList, catList, jobList, updList] = await Promise.all([
        cmsService.getHomeSections(false),
        catalogService.getServices(),
        catalogService.getCategories(),
        jobService.getJobs(),
        updatesService.getUpdates(false),
      ]);
      setSections(secList);
      setServices(srvList);
      setCategories(catList);
      setJobs(jobList);
      setUpdates(updList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load homepage content.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingState label="Loading Subi Online Service..." />;
  if (error) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }
  if (sections.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <EmptyState
          title="No home page sections published yet"
          description="Open Admin Console → Home Posts to create and publish sections."
        />
      </div>
    );
  }

  return (
    <div className="pb-6">
      {sections.map((section, idx) => (
        <div key={section.id}>
          <HomeSectionRenderer
            section={section}
            services={services}
            categories={categories}
            jobs={jobs}
            updates={updates}
            contact={settings?.contact}
          />
          {idx === 1 && homeStripAds.length > 0 && <FeaturedNoticeStrip ads={homeStripAds} />}
        </div>
      ))}
    </div>
  );
}
