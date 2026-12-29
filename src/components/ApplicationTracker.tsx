import React, { useState } from 'react';
import { Search, FileText, Target, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { TailoredApplication, ApplicationStatus } from '../types';

interface ApplicationTrackerProps {
  applications: TailoredApplication[];
  onUpdateStatus: (id: string, newStatus: ApplicationStatus) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onDeleteApplication: (id: string) => void;
  onSelectApplicationForView: (app: TailoredApplication) => void;
}

export const ApplicationTracker: React.FC<ApplicationTrackerProps> = ({
  applications,
  onUpdateStatus,
  onUpdateNotes,
  onDeleteApplication,
  onSelectApplicationForView
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [expandedAppId, setExpandedAppId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const statuses: ApplicationStatus[] = [
    'Saved',
    'Applied',
    'Interview Scheduled',
    'Offer Received',
    'Rejected'
  ];

  const counts = {
    total: applications.length,
    applied: applications.filter((a) => a.status === 'Applied').length,
    interview: applications.filter((a) => a.status === 'Interview Scheduled').length,
    offer: applications.filter((a) => a.status === 'Offer Received').length,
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
      {/* Page Header */}
      <div className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-600">
          Pipeline Management
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
          Application Tracker
        </h1>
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

      {/* Search & Status Filter Surface */}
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

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {['All', ...statuses].map((st) => (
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
      </div>

      {/* Applications List */}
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
                {/* Header Row */}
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

                  {/* Controls Cluster */}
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
                      {statuses.map((s) => (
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

                {/* Action Footer */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectApplicationForView(app)}
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-blue-300 shrink-0" />
                    <span>Open Tailored Documents</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedAppId(isExpanded ? null : app.id)}
                    className="min-h-[40px] inline-flex items-center justify-center sm:justify-end gap-1.5 text-xs sm:text-sm text-slate-600 hover:text-slate-950 font-semibold cursor-pointer"
                  >
                    <span>{isExpanded ? 'Hide Notes' : 'Notes & Interview Prep'}</span>
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>

                {/* Expanded Notes Panel */}
                {isExpanded && (
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Application Notes &amp; Interview Preparation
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
    </div>
  );
};
