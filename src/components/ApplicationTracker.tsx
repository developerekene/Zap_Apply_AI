import React, { useState } from 'react';
import {
  Search,
  FileText,
  Target,
  Trash2,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  List,
  TrendingUp,
  BellRing,
  Copy,
  Check,
  UserCheck
} from 'lucide-react';
import {
  TailoredApplication,
  ApplicationStatus,
  OutreachRecord,
  OutreachStatus
} from '../types';
import { useToast } from '../context/ToastContext';

interface ApplicationTrackerProps {
  applications: TailoredApplication[];
  outreachRecords: OutreachRecord[];
  candidateName?: string;
  onUpdateStatus: (id: string, newStatus: ApplicationStatus) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onDeleteApplication: (id: string) => void;
  onSelectApplicationForView: (app: TailoredApplication) => void;
  onUpdateOutreachStatus: (id: string, status: OutreachStatus) => void;
  onDeleteOutreachRecord: (id: string) => void;
}

const STATUSES: ApplicationStatus[] = [
  'Saved',
  'Applied',
  'Interview Scheduled',
  'Offer Received',
  'Rejected'
];

const OUTREACH_STATUSES: OutreachStatus[] = [
  'Contacted',
  'Follow-Up Sent',
  'Replied',
  'Closed'
];

function daysSince(dateStr: string): number {
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return 0;
  return Math.max(0, Math.floor((Date.now() - parsed) / (1000 * 60 * 60 * 24)));
}

export const ApplicationTracker: React.FC<ApplicationTrackerProps> = ({
  applications,
  outreachRecords,
  candidateName = 'Candidate',
  onUpdateStatus,
  onUpdateNotes,
  onDeleteApplication,
  onSelectApplicationForView,
  onUpdateOutreachStatus,
  onDeleteOutreachRecord
}) => {
  const toast = useToast();
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('kanban');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [expandedAppId, setExpandedAppId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [draggedAppId, setDraggedAppId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<ApplicationStatus | null>(null);
  const [copiedFollowUpKey, setCopiedFollowUpKey] = useState<string | null>(null);

  // KPI & Conversion Analytics calculations
  const submittedPool = applications.filter((a) => a.status !== 'Saved');
  const interviewOrOffer = applications.filter(
    (a) => a.status === 'Interview Scheduled' || a.status === 'Offer Received'
  );
  const offers = applications.filter((a) => a.status === 'Offer Received');
  const nonInterview = applications.filter(
    (a) => a.status !== 'Interview Scheduled' && a.status !== 'Offer Received'
  );

  const interviewConversionRate =
    submittedPool.length > 0
      ? Math.round((interviewOrOffer.length / submittedPool.length) * 100)
      : 0;
  const offerConversionRate =
    interviewOrOffer.length > 0
      ? Math.round((offers.length / interviewOrOffer.length) * 100)
      : 0;

  const avgAtsInterviewing =
    interviewOrOffer.length > 0
      ? Math.round(
          interviewOrOffer.reduce((sum, a) => sum + (a.atsAnalysis?.score || 0), 0) /
            interviewOrOffer.length
        )
      : 0;
  const avgAtsOther =
    nonInterview.length > 0
      ? Math.round(
          nonInterview.reduce((sum, a) => sum + (a.atsAnalysis?.score || 0), 0) /
            nonInterview.length
        )
      : 0;

  const counts = {
    total: applications.length,
    applied: applications.filter((a) => a.status === 'Applied').length,
    interview: applications.filter((a) => a.status === 'Interview Scheduled').length,
    offer: offers.length,
    rejected: applications.filter((a) => a.status === 'Rejected').length,
    avgAtsScore:
      applications.length > 0
        ? Math.round(
            applications.reduce((acc, a) => acc + (a.atsAnalysis?.score || 0), 0) /
              applications.length
          )
        : 0
  };

  const filteredApps = applications.filter((app) => {
    const matchesSearch =
      app.jobTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.jobLocation.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'All' || app.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const dueOutreach = outreachRecords.filter(
    (rec) => rec.status === 'Contacted' && daysSince(rec.dateContacted) >= 3
  );

  const handleCopyFollowUp = (rec: OutreachRecord, dayMark: 3 | 7) => {
    const greeting = rec.consultantName ? `Hi ${rec.consultantName},` : `Dear ${rec.agencyName} Team,`;
    const body =
      dayMark === 3
        ? `${greeting}\n\nI hope your week is going well. I wanted to briefly follow up on my note from ${rec.dateContacted} regarding ${rec.targetRole} opportunities in ${rec.location}. I remain actively available and would welcome a short 10-minute call to discuss any live briefs.\n\nBest regards,\n${candidateName}`
        : `${greeting}\n\nChecking in once more regarding ${rec.targetRole} roles across ${rec.location}. I recently updated my ATS-tailored CV and would be glad to share it if any suitable client mandates have opened up this week.\n\nKind regards,\n${candidateName}`;
    navigator.clipboard
      .writeText(body)
      .then(() => {
        const key = `${rec.id}-${dayMark}`;
        setCopiedFollowUpKey(key);
        toast.success(`Day ${dayMark} follow-up for ${rec.agencyName} copied.`);
        onUpdateOutreachStatus(rec.id, 'Follow-Up Sent');
        setTimeout(() => setCopiedFollowUpKey(null), 2500);
      })
      .catch(() => {
        toast.error('Could not copy follow-up message.');
      });
  };

  const getStatusTextColor = (s: ApplicationStatus) => {
    switch (s) {
      case 'Offer Received':
        return 'text-emerald-700';
      case 'Interview Scheduled':
        return 'text-blue-700';
      case 'Applied':
        return 'text-sky-700';
      case 'Rejected':
        return 'text-rose-700';
      default:
        return 'text-slate-600';
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header & List / Kanban Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-600">
            Pipeline Management &amp; Conversion Analytics
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
            Application Tracker
          </h1>
        </div>

        <div className="inline-flex items-center bg-slate-200/70 p-1 rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === 'kanban'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Kanban Board</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === 'list'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>List View</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Saved', value: String(counts.total), accent: 'text-slate-950' },
          { label: 'Avg ATS Score', value: `${counts.avgAtsScore}%`, accent: 'text-blue-600' },
          { label: 'Applied', value: String(counts.applied), accent: 'text-sky-700' },
          { label: 'Interviews', value: String(counts.interview), accent: 'text-blue-700' },
          { label: 'Offers', value: String(counts.offer), accent: 'text-emerald-600' },
          { label: 'Archived', value: String(counts.rejected), accent: 'text-rose-600' }
        ].map((metric) => (
          <div
            key={metric.label}
            className="bg-white border border-slate-200/80 p-4 rounded-2xl shadow-xs space-y-1"
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
              {metric.label}
            </span>
            <span className={`font-mono tabular-nums text-2xl sm:text-3xl font-bold block ${metric.accent}`}>
              {metric.value}
            </span>
          </div>
        ))}
      </div>

      {/* Job Hunt Conversion Analytics Strip */}
      <section className="bg-[#0B1120] text-white border border-slate-800 rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-300 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Job Hunt Conversion Analytics</span>
            </p>
            <p className="text-xs sm:text-sm text-slate-300">
              Track how your ATS score translates into interviews and offers across your active pipeline.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:min-w-[520px]">
            <div className="bg-white/5 border border-white/10 rounded-xl p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                App &rarr; Interview Rate
              </span>
              <span className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-emerald-400 mt-1 block">
                {interviewConversionRate}%
              </span>
              <span className="text-[11px] text-slate-400">
                {interviewOrOffer.length} of {submittedPool.length} submitted
              </span>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-xl p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                Interview &rarr; Offer Rate
              </span>
              <span className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-blue-300 mt-1 block">
                {offerConversionRate}%
              </span>
              <span className="text-[11px] text-slate-400">
                {offers.length} offer{offers.length === 1 ? '' : 's'} received
              </span>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-xl p-3.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                ATS Score Comparison
              </span>
              <span className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-white mt-1 block">
                {avgAtsInterviewing > 0 ? `${avgAtsInterviewing}%` : '—'}{' '}
                <span className="text-xs font-normal text-slate-400">
                  vs {avgAtsOther > 0 ? `${avgAtsOther}%` : '—'}
                </span>
              </span>
              <span className="text-[11px] text-slate-400">Interviewing vs. others</span>
            </div>
          </div>
        </div>
      </section>

      {/* Search & Filter Controls */}
      <div className="bg-white border border-slate-200/80 p-4 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 shadow-xs">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Search applications"
            placeholder="Search role, company, or city..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 focus:outline-none transition-colors"
          />
        </div>

        {viewMode === 'list' ? (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {['All', ...STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Drag cards between columns on desktop, or use the stage selector on mobile.
          </p>
        )}
      </div>

      {/* Kanban Pipeline View */}
      {viewMode === 'kanban' ? (
        <div className="overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5 min-w-[280px] md:min-w-[980px]">
            {STATUSES.map((stage) => {
              const stageApps = filteredApps.filter((a) => a.status === stage);
              const isDropTarget = dragOverStage === stage;

              return (
                <div
                  key={stage}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverStage(stage);
                  }}
                  onDragLeave={() => setDragOverStage(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    const appId = e.dataTransfer.getData('text/plain') || draggedAppId;
                    if (appId) {
                      onUpdateStatus(appId, stage);
                    }
                    setDraggedAppId(null);
                    setDragOverStage(null);
                  }}
                  className={`rounded-2xl border p-3 flex flex-col gap-3 min-h-[260px] transition-colors ${
                    isDropTarget
                      ? 'bg-blue-50/70 border-blue-400'
                      : 'bg-slate-100/80 border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-200/80">
                    <span className={`text-xs font-bold ${getStatusTextColor(stage)}`}>{stage}</span>
                    <span className="font-mono tabular-nums text-xs font-bold text-slate-500">
                      {stageApps.length}
                    </span>
                  </div>

                  <div className="space-y-2.5 flex-1">
                    {stageApps.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-6 px-2">
                        Drop roles here
                      </p>
                    ) : (
                      stageApps.map((app) => (
                        <article
                          key={app.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggedAppId(app.id);
                            e.dataTransfer.setData('text/plain', app.id);
                          }}
                          onDragEnd={() => {
                            setDraggedAppId(null);
                            setDragOverStage(null);
                          }}
                          className="bg-white border border-slate-200/90 hover:border-blue-300 rounded-xl p-3.5 shadow-xs space-y-2.5 cursor-grab active:cursor-grabbing"
                        >
                          <div className="space-y-0.5">
                            <h3 className="font-display text-sm font-bold text-slate-950 leading-snug line-clamp-2">
                              {app.jobTitle}
                            </h3>
                            <p className="text-xs text-slate-600 truncate">
                              {app.companyName || 'Direct Employer'}
                            </p>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                            <span className="text-blue-700 font-bold">
                              ATS {app.atsAnalysis?.score || 0}%
                            </span>
                            <span>{app.dateCreated}</span>
                          </div>

                          <div className="pt-2 border-t border-slate-100 space-y-2">
                            <select
                              aria-label={`Move ${app.jobTitle} stage`}
                              value={app.status}
                              onChange={(e) =>
                                onUpdateStatus(app.id, e.target.value as ApplicationStatus)
                              }
                              className="w-full min-h-[36px] bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-semibold text-slate-700 cursor-pointer"
                            >
                              {STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  Move: {s}
                                </option>
                              ))}
                            </select>

                            <div className="flex items-center justify-between gap-1.5">
                              <button
                                type="button"
                                onClick={() => onSelectApplicationForView(app)}
                                className="flex-1 min-h-[34px] inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                <FileText className="w-3 h-3 text-blue-300" />
                                <span>Open Docs</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteApplication(app.id)}
                                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                aria-label={`Delete ${app.jobTitle}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Detailed List View */
        <div className="space-y-4">
          {filteredApps.length === 0 ? (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-10 sm:p-14 text-center space-y-3 shadow-xs">
              <Target className="w-10 h-10 text-slate-400 mx-auto" />
              <h3 className="font-display text-lg font-bold text-slate-900">
                No Applications Match This Filter
              </h3>
              <p className="text-sm text-slate-500 max-w-sm mx-auto leading-relaxed">
                Use the 1-Click Tailor Studio to create and save ATS-optimized applications to your pipeline.
              </p>
            </div>
          ) : (
            filteredApps.map((app) => {
              const isExpanded = expandedAppId === app.id;
              const isConfirmingDelete = confirmDeleteId === app.id;

              return (
                <article
                  key={app.id}
                  className="bg-white border border-slate-200/80 hover:border-slate-300 transition-all rounded-2xl p-5 sm:p-6 shadow-xs space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <h3 className="font-display text-lg font-bold text-slate-950 leading-snug">
                          {app.jobTitle}
                        </h3>
                        <span className={`text-xs font-bold ${getStatusTextColor(app.status)}`}>
                          · {app.status}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-slate-800">
                          {app.companyName || 'Direct Employer'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{app.jobLocation}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-xs">Created {app.dateCreated}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="min-h-[42px] inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-xs">
                        <span className="text-slate-500 font-medium">ATS</span>
                        <span className="font-mono tabular-nums text-sm font-bold text-blue-600">
                          {app.atsAnalysis?.score || 0}%
                        </span>
                      </div>

                      <select
                        aria-label={`Update status for ${app.jobTitle}`}
                        value={app.status}
                        onChange={(e) => onUpdateStatus(app.id, e.target.value as ApplicationStatus)}
                        className="min-h-[42px] flex-1 sm:flex-initial bg-slate-50 border border-slate-200 text-slate-800 text-sm sm:text-xs font-semibold rounded-xl px-3 py-2 focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 focus:outline-none cursor-pointer"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>

                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-xl p-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteApplication(app.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[34px] px-2 py-1 text-xs text-slate-600 font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(app.id)}
                          className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                          title="Delete Application"
                          aria-label={`Delete ${app.jobTitle}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectApplicationForView(app)}
                      className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-blue-300 shrink-0" />
                      <span>Open Documents &amp; Interview Prep</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedAppId(isExpanded ? null : app.id)}
                      className="min-h-[40px] inline-flex items-center justify-center sm:justify-end gap-1.5 text-xs sm:text-sm text-slate-600 hover:text-slate-950 font-semibold cursor-pointer"
                    >
                      <span>{isExpanded ? 'Hide Notes' : 'Notes & Feedback'}</span>
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-2">
                      <label className="block text-xs font-semibold text-slate-700">
                        Application Notes &amp; Interview Round Details
                      </label>
                      <textarea
                        rows={3}
                        value={app.notes || ''}
                        onChange={(e) => onUpdateNotes(app.id, e.target.value)}
                        placeholder="Add recruiter contacts, salary expectations, or interview round notes..."
                        className="w-full bg-white border border-slate-200 rounded-xl p-3 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Recruiter Outreach CRM & Follow-Up Reminders */}
      <section className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-950">
                Recruiter Outreach &amp; Follow-Up Reminders
              </h2>
              <p className="text-xs text-slate-500">
                Log specialist recruiters from Job Matches and copy ready-to-send Day 3 &amp; Day 7 follow-ups.
              </p>
            </div>
          </div>

          {dueOutreach.length > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl shrink-0">
              <BellRing className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{dueOutreach.length} follow-up{dueOutreach.length === 1 ? '' : 's'} due</span>
            </span>
          )}
        </div>

        {outreachRecords.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            No agencies logged yet. Visit <strong>Job Matches &rarr; Agencies</strong> and tap <strong>Mark Contacted</strong> to start tracking recruiter follow-ups.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {outreachRecords.map((rec) => {
              const elapsed = daysSince(rec.dateContacted);
              const isFollowUpDue = rec.status === 'Contacted' && elapsed >= 3;
              return (
                <div
                  key={rec.id}
                  className="py-4 first:pt-1 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-display text-sm sm:text-base font-bold text-slate-950">
                        {rec.agencyName}
                      </span>
                      {rec.consultantName && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="text-xs font-semibold text-slate-700">{rec.consultantName}</span>
                        </>
                      )}
                      {isFollowUpDue && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="text-xs font-bold text-amber-700">Follow-up due ({elapsed}d ago)</span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      Role: <strong className="text-slate-700">{rec.targetRole}</strong> · {rec.location} · Contacted{' '}
                      <span className="font-mono tabular-nums">{rec.dateContacted}</span>
                      {rec.contactEmail ? ` · ${rec.contactEmail}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyFollowUp(rec, 3)}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {copiedFollowUpKey === `${rec.id}-3` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                      )}
                      <span>{copiedFollowUpKey === `${rec.id}-3` ? 'Copied Day 3' : 'Day 3 Follow-Up'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyFollowUp(rec, 7)}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {copiedFollowUpKey === `${rec.id}-7` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                      )}
                      <span>{copiedFollowUpKey === `${rec.id}-7` ? 'Copied Day 7' : 'Day 7 Follow-Up'}</span>
                    </button>

                    <select
                      aria-label={`Outreach status for ${rec.agencyName}`}
                      value={rec.status}
                      onChange={(e) =>
                        onUpdateOutreachStatus(rec.id, e.target.value as OutreachStatus)
                      }
                      className="min-h-[38px] bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer"
                    >
                      {OUTREACH_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => onDeleteOutreachRecord(rec.id)}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      aria-label={`Remove outreach log for ${rec.agencyName}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
