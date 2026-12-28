import { useEffect, useState } from 'react';
import { CalendarClock, Check, Copy, Edit3, ExternalLink, Image as ImageIcon, Trash2 } from 'lucide-react';
import { jobService } from '../../services/apiServices';
import { useToast } from '../../context/ToastContext';
import { PublicImageUploader } from '../../components/ui/FileUploader';
import { RichContentEditor } from '../../components/ui/RichContentEditor';
import { Badge, Button, Card, FieldLabel, Input, LoadingState, Select, Textarea } from '../../components/ui/Primitives';
import { formatDate, formatDateTime, getApiErrorMessage } from '../../lib/utils';
import type { JobApplication, JobPosting, JobStatus } from '../../types';

const EMPTY_JOB: Partial<JobPosting> = {
  title: '',
  companyName: '',
  companyLogoUrl: '',
  bannerUrl: '',
  category: 'State Government',
  location: 'Tamil Nadu',
  qualifications: '',
  experience: '',
  salary: '',
  description: '',
  richDetails: '',
  applyUrl: '',
  actionLabel: 'Apply Now',
  contactEmail: '',
  contactPhone: '',
  startDate: '',
  deadline: '',
  status: 'published',
  comingSoon: false,
  displayOrder: 0,
  whatsappShareText: '',
};

export function AdminJobsPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'jobs' | 'applicants'>('jobs');
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [applicants, setApplicants] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<JobPosting>>(EMPTY_JOB);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      const [jb, ja] = await Promise.all([
        jobService.getJobs({ all: true }),
        jobService.getJobApplications(),
      ]);
      setJobs(jb);
      setApplicants(ja);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title?.trim()) {
      return showToast('Job title is required.', 'error');
    }
    try {
      setSaving(true);
      const payload = {
        ...form,
        companyName: form.companyName?.trim() || 'Recruitment Notice',
      };
      if (editingId) {
        await jobService.updateJob(editingId, payload);
        showToast('Job alert updated.', 'success');
      } else {
        await jobService.createJob(payload);
        showToast('Job alert published.', 'success');
      }
      setEditingId(null);
      setForm(EMPTY_JOB);
      await load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const quickStatus = async (job: JobPosting, status: JobStatus) => {
    await jobService.updateJob(job.id, { status });
    showToast(`Marked as ${status}.`, 'success');
    await load();
  };

  const copyRoute = (job: JobPosting) => {
    const url = `${window.location.origin}/jobs/${job.slug || job.id}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(job.id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  if (loading) return <LoadingState label="Loading job alerts..." />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            onClick={() => setTab('jobs')}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold ${tab === 'jobs' ? 'bg-[#128c55] text-white' : 'text-slate-600'}`}
          >
            Job Alerts ({jobs.length})
          </button>
          <button
            onClick={() => setTab('applicants')}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold ${tab === 'applicants' ? 'bg-[#128c55] text-white' : 'text-slate-600'}`}
          >
            Applicants ({applicants.length})
          </button>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            const res = await jobService.expireOverdue();
            showToast(`Marked ${res.expiredCount} overdue job(s) expired.`, 'success');
            await load();
          }}
        >
          <CalendarClock className="h-4 w-4" /> Auto-Expire Overdue
        </Button>
      </div>

      {tab === 'applicants' ? (
        <Card className="p-4 overflow-x-auto">
          {applicants.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No job applications submitted yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Applicant</th>
                  <th className="py-2 pr-3">Job</th>
                  <th className="py-2 pr-3">Qualification</th>
                  <th className="py-2 pr-3">Submitted</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applicants.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 pr-3">
                      <p className="font-bold text-slate-900">{a.applicantName}</p>
                      <p className="text-xs text-slate-500">{a.phone} · {a.email}</p>
                    </td>
                    <td className="py-3 pr-3 text-slate-700 text-xs">{a.jobTitle}</td>
                    <td className="py-3 pr-3 text-xs text-slate-600">{a.qualification} {a.experience ? `(${a.experience})` : ''}</td>
                    <td className="py-3 pr-3 text-xs text-slate-500">{formatDateTime(a.createdAt)}</td>
                    <td className="py-3">
                      <Select
                        className="py-1 text-xs"
                        value={a.status}
                        onChange={async (e) => {
                          await jobService.updateJobApplicationStatus(a.id, e.target.value as JobApplication['status']);
                          showToast('Applicant status updated.', 'success');
                          await load();
                        }}
                      >
                        <option value="submitted">Submitted</option>
                        <option value="reviewed">Reviewed</option>
                        <option value="shortlisted">Shortlisted</option>
                        <option value="rejected">Rejected</option>
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left Form Card matching Screenshot 4 */}
          <Card className="xl:col-span-5 p-5 h-fit border-t-4 border-t-[#128c55]">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {editingId ? 'Edit Job Alert' : 'Add New Job Alert'}
                </h3>
                <p className="text-[11px] text-slate-500">Publish government &amp; recruitment alerts.</p>
              </div>
              {editingId && (
                <button
                  onClick={() => { setEditingId(null); setForm(EMPTY_JOB); }}
                  className="text-xs font-bold text-[#128c55] hover:underline"
                >
                  + New
                </button>
              )}
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <FieldLabel label="Job Title" required />
                <Input required value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. TNPSC Group 4 VAO Notification" />
              </div>

              <div>
                <FieldLabel label="Description (Requirements / Details)" required />
                <Textarea required rows={3} value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Qualification, age limit, pay scale, key dates..." />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <FieldLabel label="Start Date (Optional)" />
                  <Input type="date" value={form.startDate || ''} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                </div>
                <div>
                  <FieldLabel label="End Date (Optional)" />
                  <Input type="date" value={form.deadline || ''} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
                </div>
              </div>

              <PublicImageUploader
                label="Job Poster / Banner Image (Optional)"
                hint="Defaults to 1:1 Square to match the Job Alerts grid, or switch aspect ratio."
                value={form.bannerUrl}
                folder="jobs"
                aspectPreset="square"
                allowAspectSelect
                allowUrlInput
                onChange={(url) => setForm({ ...form, bannerUrl: url })}
              />

              <PublicImageUploader
                label="Organization / Company Logo (Optional)"
                hint="Shown on job card & detail header when no full poster is uploaded."
                value={form.companyLogoUrl}
                folder="jobs"
                aspectPreset="square"
                allowUrlInput
                onChange={(url) => setForm({ ...form, companyLogoUrl: url })}
              />

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <FieldLabel label="Organization" />
                  <Input value={form.companyName || ''} onChange={(e) => setForm({ ...form, companyName: e.target.value })} placeholder="TNPSC / DHS" />
                </div>
                <div>
                  <FieldLabel label="Category" />
                  <Input value={form.category || ''} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="State Government" />
                </div>
                <div>
                  <FieldLabel label="Location" />
                  <Input value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} />
                </div>
                <div>
                  <FieldLabel label="Salary" />
                  <Input value={form.salary || ''} onChange={(e) => setForm({ ...form, salary: e.target.value })} placeholder="₹18,000 / mo" />
                </div>
              </div>

              <div>
                <FieldLabel label="Apply Link URL (Optional)" />
                <Input value={form.applyUrl || ''} onChange={(e) => setForm({ ...form, applyUrl: e.target.value })} placeholder="https://www.tnpsc.gov.in" />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <FieldLabel label="Custom Action Button Name" />
                  <Input value={form.actionLabel || ''} onChange={(e) => setForm({ ...form, actionLabel: e.target.value })} placeholder="Apply Now" />
                </div>
                <div>
                  <FieldLabel label="Display Order Index" />
                  <Input type="number" value={form.displayOrder ?? 0} onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })} />
                </div>
              </div>

              <RichContentEditor
                label="Rich Document Details (Word-like Markdown Formatting)"
                value={form.richDetails || ''}
                onChange={(val) => setForm({ ...form, richDetails: val })}
                preset="job"
                titleHint={form.title}
                rows={8}
              />

              <div>
                <FieldLabel label="Custom WhatsApp Share Content (Optional)" />
                <Textarea rows={2} value={form.whatsappShareText || ''} onChange={(e) => setForm({ ...form, whatsappShareText: e.target.value })} placeholder="Leave blank to auto-generate..." />
              </div>

              <div className="grid grid-cols-2 gap-2.5 items-center pt-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.comingSoon)}
                    onChange={(e) => setForm({ ...form, comingSoon: e.target.checked })}
                    className="accent-[#128c55]"
                  />
                  Coming Soon
                </label>
                <Select className="py-1.5 text-xs" value={form.status || 'published'} onChange={(e) => setForm({ ...form, status: e.target.value as JobStatus })}>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="expired">Expired</option>
                </Select>
              </div>

              <Button type="submit" size="lg" className="w-full" loading={saving}>
                {editingId ? 'Save Job Alert' : 'Publish Job Alert'}
              </Button>
            </form>
          </Card>

          {/* Right List Column matching Screenshot 4 */}
          <div className="xl:col-span-7 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-600 px-1">
              Active Job Alerts ({jobs.length} Listings)
            </p>
            {jobs.map((job) => (
              <Card key={job.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {job.bannerUrl || job.companyLogoUrl ? (
                      <img
                        src={job.bannerUrl || job.companyLogoUrl}
                        alt={job.title}
                        className="h-14 w-14 rounded-xl border border-slate-200 object-cover shrink-0 bg-slate-50"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-[10px] font-bold text-slate-400">
                        No Img
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <h4 className="text-sm font-extrabold text-slate-900 leading-snug">{job.title}</h4>
                      <p className="text-xs text-slate-600 line-clamp-2">{job.description}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0f7a49]">
                        /jobs/{job.slug || job.id}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyRoute(job)}
                        title="Copy link"
                        className="text-slate-400 hover:text-[#128c55]"
                      >
                        {copiedId === job.id ? <Check className="h-3.5 w-3.5 text-[#128c55]" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                      <a
                        href={`/jobs/${job.slug || job.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open job page"
                        className="text-slate-400 hover:text-[#128c55]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      {job.deadline && (
                        <span className="text-[11px] font-bold text-rose-600">
                          End: {formatDate(job.deadline)}
                        </span>
                      )}
                    </div>
                  </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {job.bannerUrl && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-extrabold text-[#0f7a49]">
                        <ImageIcon className="h-3 w-3" /> OG
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => { setEditingId(job.id); setForm(job); }}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-emerald-50 hover:text-[#0f7a49]"
                      title="Edit"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Delete "${job.title}"?`)) return;
                        await jobService.deleteJob(job.id);
                        await load();
                      }}
                      className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px]">
                  <Badge tone={job.status === 'published' ? 'emerald' : job.status === 'expired' ? 'rose' : 'amber'}>
                    {job.status}
                  </Badge>
                  <div className="flex gap-3 font-bold">
                    {job.status !== 'published' && (
                      <button onClick={() => quickStatus(job, 'published')} className="text-[#128c55] hover:underline">Publish</button>
                    )}
                    {job.status === 'published' && (
                      <button onClick={() => quickStatus(job, 'draft')} className="text-amber-700 hover:underline">Unpublish</button>
                    )}
                    {job.status !== 'expired' && (
                      <button onClick={() => quickStatus(job, 'expired')} className="text-rose-600 hover:underline">Mark Expired</button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
