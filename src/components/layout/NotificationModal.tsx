import { useState } from 'react';
import { Bell, BriefcaseBusiness, Calendar, CheckCheck, CheckCircle2, ChevronRight, X } from 'lucide-react';
import type { AppNotification, JobPosting } from '../../types';
import { formatDate, formatDateTime } from '../../lib/utils';

export function NotificationModal({
  open,
  onClose,
  notifications,
  jobs,
  onMarkAllRead,
  onSelectNotification,
  onSelectJob,
}: {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  jobs: JobPosting[];
  onMarkAllRead: () => void;
  onSelectNotification: (n: AppNotification) => void;
  onSelectJob: (job: JobPosting) => void;
}) {
  const [tab, setTab] = useState<'jobs' | 'updates'>('jobs');
  const [perm, setPerm] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeJobs = jobs.filter((j) => j.status === 'published');

  const requestPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setPerm(result);
    } catch {
      // Ignore permission dialog cancellation
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-12 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[82vh] flex flex-col overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-2xl animate-view-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#075e54] to-[#128c7e] px-4 py-3.5 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20">
              <Bell className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold">Notifications &amp; Job Alerts</h3>
              <p className="truncate text-[11px] text-emerald-200">
                {activeJobs.length} active job(s) · {unreadCount} unread update(s)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 hover:bg-white/30"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Browser Push Opt-In Banner */}
        {perm === 'default' && (
          <div className="flex items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50 px-4 py-2.5">
            <span className="text-[11px] font-semibold text-emerald-950">
              Turn on browser alerts for new updates
            </span>
            <button
              type="button"
              onClick={requestPush}
              className="rounded-lg bg-[#047857] px-2.5 py-1 text-[11px] font-bold text-white shrink-0"
            >
              Turn On
            </button>
          </div>
        )}
        {perm === 'granted' && (
          <div className="flex items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-4 py-1.5 text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Browser notifications active
          </div>
        )}

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-slate-200 bg-white text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('jobs')}
            className={`py-2.5 border-b-2 transition-colors ${tab === 'jobs' ? 'border-[#128c55] text-[#0f7a49]' : 'border-transparent text-slate-500'}`}
          >
            Job Alerts ({activeJobs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('updates')}
            className={`py-2.5 border-b-2 transition-colors ${tab === 'updates' ? 'border-[#128c55] text-[#0f7a49]' : 'border-transparent text-slate-500'}`}
          >
            My Updates {unreadCount > 0 ? `(${unreadCount})` : ''}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto bg-slate-50 p-3 space-y-2.5 slim-scroll">
          {tab === 'jobs' ? (
            activeJobs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                No active job alerts right now.
              </div>
            ) : (
              activeJobs.map((job) => (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => onSelectJob(job)}
                  className="w-full rounded-xl border border-emerald-200 bg-white p-3.5 text-left shadow-xs hover:border-[#128c55] hover:shadow transition-all space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-[#065f46]">
                      <BriefcaseBusiness className="h-3 w-3" /> {job.category}
                    </span>
                    {job.deadline && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600">
                        <Calendar className="h-3 w-3" /> {formatDate(job.deadline)}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-extrabold text-slate-900 line-clamp-2">{job.title}</p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                    <span className="truncate">{job.companyName}</span>
                    <span className="inline-flex items-center gap-0.5 font-bold text-[#0f7a49] shrink-0">
                      View <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              ))
            )
          ) : (
            <>
              {unreadCount > 0 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-[#0f7a49] hover:bg-emerald-50"
                  >
                    <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
                  </button>
                </div>
              )}
              {notifications.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                  No personal updates yet.
                </div>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => onSelectNotification(n)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                      n.read ? 'border-slate-200 bg-white' : 'border-emerald-300 bg-emerald-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-slate-900">{n.title}</p>
                      {!n.read && <span className="h-2 w-2 rounded-full bg-rose-500 shrink-0" />}
                    </div>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">{n.message}</p>
                    <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                  </button>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
