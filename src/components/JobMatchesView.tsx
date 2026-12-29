import React, { useState, useEffect } from 'react';
import {
  Search,
  Briefcase,
  ExternalLink,
  MapPin,
  Clock,
  Zap,
  TrendingUp,
  Filter,
  RefreshCw,
  Building2,
  ArrowRight,
  Crown,
  Globe,
  Mail,
  Phone,
  UserCheck,
  Send,
  Check,
  Compass,
  Bell,
  BookmarkPlus,
  Trash2,
  CheckCircle2,
  Copy
} from 'lucide-react';
import {
  ResumeData,
  JobMatchItem,
  RecruitmentAgency,
  MembershipTier,
  OutreachRecord,
  SavedJobAlert
} from '../types';
import { calculateTotalYearsOfExperience } from '../utils/experienceCalculator';
import { formatApiErrorForClient } from '../utils/formatClientError';
import heroBackdrop from '../assets/images/hero_editorial_backdrop_1798540091789.jpg';
import { useToast } from '../context/ToastContext';

interface JobMatchesViewProps {
  masterProfile: ResumeData;
  membershipTier: MembershipTier;
  outreachRecords: OutreachRecord[];
  savedJobAlerts: SavedJobAlert[];
  onLogOutreach: (record: OutreachRecord) => void;
  onSaveJobAlert: (alert: SavedJobAlert) => void;
  onUpdateJobAlert: (alert: SavedJobAlert) => void;
  onDeleteJobAlert: (alertId: string) => void;
  onOpenMembershipModal: () => void;
  onTailorForJob: (job: {
    jobTitle: string;
    companyName: string;
    jobLocation: string;
    jobDescription: string;
  }) => void;
}

export const JobMatchesView: React.FC<JobMatchesViewProps> = ({
  masterProfile,
  membershipTier,
  outreachRecords,
  savedJobAlerts,
  onLogOutreach,
  onSaveJobAlert,
  onUpdateJobAlert,
  onDeleteJobAlert,
  onOpenMembershipModal,
  onTailorForJob
}) => {
  const toast = useToast();
  const expAudit = calculateTotalYearsOfExperience(masterProfile.experience);
  const detectedTitle =
    masterProfile.experience?.[0]?.role ||
    masterProfile.summary?.match(
      /^(?:Accomplished|Experienced|Results-driven|Senior|Lead)?\s*([A-Za-z\s]+?)(?:\s+with|\s+specializing|\s+focused|\s+building|$)/i
    )?.[1]?.trim() ||
    'Software Engineer';
  const detectedLocation = masterProfile.contact.location || 'London, UK';

  const [searchTitle, setSearchTitle] = useState(detectedTitle);
  const [searchLocation, setSearchLocation] = useState(detectedLocation);
  const [activeTab, setActiveTab] = useState<'direct_company' | 'recruitment_agencies'>('direct_company');
  const [workModeFilter, setWorkModeFilter] = useState<'All' | 'Remote' | 'Hybrid' | 'On-site'>('All');
  const [jobs, setJobs] = useState<JobMatchItem[]>([]);
  const [agencies, setAgencies] = useState<RecruitmentAgency[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorDevDetails, setErrorDevDetails] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [copiedFollowUpId, setCopiedFollowUpId] = useState<string | null>(null);
  const [loggingAgencyId, setLoggingAgencyId] = useState<string | null>(null);
  const [consultantDraft, setConsultantDraft] = useState('');
  const [alertSavedToast, setAlertSavedToast] = useState(false);

  const encodedTitle = encodeURIComponent(searchTitle || detectedTitle);
  const encodedLoc = encodeURIComponent(searchLocation || detectedLocation);
  const isUK = /london|uk|united kingdom|manchester|birmingham|edinburgh|bristol|leeds/i.test(searchLocation);

  const globalPortals = {
    directCompanySearch: `https://www.google.com/search?q=${encodeURIComponent(`${searchTitle} careers direct apply hiring ${searchLocation}`)}`,
    recruitmentAgenciesSearch: `https://www.google.com/search?q=${encodeURIComponent(`best ${searchTitle} recruitment agencies headhunters ${searchLocation}`)}`,
    linkedin: `https://www.linkedin.com/jobs/search/?keywords=${encodedTitle}&location=${encodedLoc}`,
    indeed: isUK
      ? `https://uk.indeed.com/jobs?q=${encodedTitle}&l=${encodedLoc}`
      : `https://www.indeed.com/jobs?q=${encodedTitle}&l=${encodedLoc}`,
    googleJobs: `https://www.google.com/search?q=${encodeURIComponent(`${searchTitle} jobs in ${searchLocation} apply`)}&ibp=htl;jobs`
  };

  const fetchMatchingJobs = async (override?: {
    title?: string;
    location?: string;
    workMode?: 'All' | 'Remote' | 'Hybrid' | 'On-site';
    alertToUpdate?: SavedJobAlert;
  }) => {
    const queryTitle = override?.title || searchTitle || detectedTitle;
    const queryLocation = override?.location || searchLocation || detectedLocation;
    const modeToApply = override?.workMode || workModeFilter;

    if (override?.title) setSearchTitle(override.title);
    if (override?.location) setSearchLocation(override.location);
    if (override?.workMode) setWorkModeFilter(override.workMode);

    setIsLoading(true);
    setErrorMsg(null);
    setErrorDevDetails(null);
    try {
      const res = await fetch('/api/gemini/search-matching-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobTitle: queryTitle,
          yearsOfExperience: expAudit.text,
          location: queryLocation,
          skills: masterProfile.skills.technical,
          keywords: masterProfile.skills.toolsAndFrameworks?.slice(0, 4).join(', ')
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        const formatted = formatApiErrorForClient(
          data,
          'We could not load live job matches right now. Please try again shortly.'
        );
        setErrorMsg(formatted.message);
        setErrorDevDetails(formatted.devDetails || null);
        toast.error(formatted.message);
        return;
      }

      const returnedJobs: JobMatchItem[] = data.data.jobs || [];
      setJobs(returnedJobs);
      setAgencies(data.data.recruitmentAgencies || []);

      if (override?.alertToUpdate) {
        const matchingCount = returnedJobs.filter((j) =>
          modeToApply === 'All' ? true : j.workMode === modeToApply
        ).length;
        onUpdateJobAlert({
          ...override.alertToUpdate,
          lastCheckedAt: new Date().toISOString().split('T')[0],
          lastMatchCount: matchingCount
        });
        toast.success(`Refreshed alert "${override.alertToUpdate.roleTitle}" (${matchingCount} matches).`);
      }
    } catch (err: any) {
      if (import.meta.env.DEV) {
        console.error('Job search error:', err);
      }
      const formatted = formatApiErrorForClient(
        null,
        'We could not retrieve live job listings right now. Please try again shortly.',
        err
      );
      setErrorMsg(formatted.message);
      setErrorDevDetails(formatted.devDetails || null);
      toast.error(formatted.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMatchingJobs();
  }, [detectedTitle, expAudit.text]);

  const filteredJobs = jobs.filter((job) => {
    if (workModeFilter === 'All') return true;
    return job.workMode === workModeFilter;
  });

  const handleCopyEmail = (email: string) => {
    navigator.clipboard
      .writeText(email)
      .then(() => {
        setCopiedEmail(email);
        toast.success(`Copied ${email} to clipboard.`);
        setTimeout(() => setCopiedEmail(null), 2500);
      })
      .catch(() => {
        toast.error('Could not copy email address.');
      });
  };

  const handleCreateJobAlert = () => {
    const newAlert: SavedJobAlert = {
      id: `alert-${Date.now()}`,
      roleTitle: searchTitle.trim() || detectedTitle,
      location: searchLocation.trim() || detectedLocation,
      workMode: workModeFilter,
      createdAt: new Date().toISOString().split('T')[0],
      lastCheckedAt: new Date().toISOString().split('T')[0],
      lastMatchCount: filteredJobs.length
    };
    onSaveJobAlert(newAlert);
    setAlertSavedToast(true);
    setTimeout(() => setAlertSavedToast(false), 3000);
  };

  const handleConfirmOutreachLog = (agency: RecruitmentAgency) => {
    const record: OutreachRecord = {
      id: `outreach-${Date.now()}`,
      agencyId: agency.id,
      agencyName: agency.name,
      consultantName: consultantDraft.trim() || undefined,
      contactEmail: agency.contactEmail,
      location: agency.location,
      targetRole: searchTitle || detectedTitle,
      dateContacted: new Date().toISOString().split('T')[0],
      status: 'Contacted'
    };
    onLogOutreach(record);
    setLoggingAgencyId(null);
    setConsultantDraft('');
  };

  const handleCopyAgencyFollowUp = (agency: RecruitmentAgency) => {
    const followUp = `Dear ${agency.name} Recruitment Team,\n\nI am following up on my recent inquiry regarding ${searchTitle || detectedTitle} opportunities in ${searchLocation || detectedLocation}. With ${expAudit.text} of verified experience in ${masterProfile.skills.technical.slice(0, 4).join(', ') || 'my core discipline'}, I remain actively open to new mandates and would welcome a brief introductory call.\n\nBest regards,\n${masterProfile.contact.fullName || 'Candidate'}\n${masterProfile.contact.phone || ''}`;
    navigator.clipboard
      .writeText(followUp)
      .then(() => {
        setCopiedFollowUpId(agency.id);
        toast.success(`Follow-up template for ${agency.name} copied.`);
        setTimeout(() => setCopiedFollowUpId(null), 2500);
      })
      .catch(() => {
        toast.error('Could not copy follow-up message.');
      });
  };

  return (
    <div className="space-y-6">
      {/* Editorial Obsidian Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-[#0B1120] text-white border border-slate-800/80 shadow-xl">
        <img
          src={heroBackdrop}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-luminosity pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B1120] via-[#0B1120]/90 to-[#0B1120]/55 pointer-events-none"
        />

        <div className="relative z-10 p-5 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-300">
              <span>Direct Careers, Job Alerts &amp; Headhunter CRM</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-emerald-300">{expAudit.text} Verified</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-300">{detectedLocation}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white leading-[1.12]">
              Direct Company Careers &amp; Specialist Recruiters
            </h1>

            <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
              Discover live openings, save reusable job alerts, and track direct headhunter outreach for{' '}
              <span className="font-semibold text-white">{detectedTitle}</span> roles in{' '}
              <span className="font-semibold text-white">{detectedLocation}</span>.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {membershipTier === 'silver' ? (
              <button
                type="button"
                onClick={onOpenMembershipModal}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-amber-300 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Silver Mode · Upgrade</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs sm:text-sm font-semibold whitespace-nowrap">
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="uppercase tracking-wider">{membershipTier} Member</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Search, Save Alert & Filter Controls Surface */}
      <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchMatchingJobs();
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-3"
        >
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Role title"
              placeholder="Role Title (e.g. Senior Frontend Developer)"
              value={searchTitle}
              onChange={(e) => setSearchTitle(e.target.value)}
              className="w-full min-h-[46px] bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 focus:outline-none transition-colors"
            />
          </div>

          <div className="md:col-span-3 relative">
            <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Location"
              placeholder="Location (e.g. London, UK or Remote)"
              value={searchLocation}
              onChange={(e) => setSearchLocation(e.target.value)}
              className="w-full min-h-[46px] bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 focus:outline-none transition-colors"
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-semibold shadow-xs transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                  <span>Searching...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 shrink-0" />
                  <span>Search Roles</span>
                </>
              )}
            </button>
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              id="btn-save-job-alert"
              onClick={handleCreateJobAlert}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              {alertSavedToast ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Saved</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-4 h-4 text-blue-300 shrink-0" />
                  <span>Save Alert</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Saved Job Alerts Strip */}
        {savedJobAlerts.length > 0 && (
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Bell className="w-3.5 h-3.5 text-blue-600" />
              <span>Saved Job Alerts ({savedJobAlerts.length})</span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {savedJobAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="inline-flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs shrink-0"
                >
                  <button
                    type="button"
                    onClick={() =>
                      fetchMatchingJobs({
                        title: alert.roleTitle,
                        location: alert.location,
                        workMode: alert.workMode,
                        alertToUpdate: alert
                      })
                    }
                    className="text-left hover:text-blue-600 transition-colors cursor-pointer"
                  >
                    <span className="font-bold text-slate-900">{alert.roleTitle}</span>
                    <span className="text-slate-500"> · {alert.location}</span>
                    {alert.workMode !== 'All' && (
                      <span className="text-slate-500"> · {alert.workMode}</span>
                    )}
                    {typeof alert.lastMatchCount === 'number' && (
                      <span className="ml-1.5 font-mono tabular-nums font-bold text-emerald-700">
                        ({alert.lastMatchCount})
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteJobAlert(alert.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded-md cursor-pointer"
                    aria-label={`Delete alert for ${alert.roleTitle}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Primary Mode Tabs + Direct Web Portals */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-4 border-t border-slate-100">
          <div
            role="tablist"
            className="grid grid-cols-2 sm:inline-flex items-center bg-slate-100 p-1 rounded-xl gap-1 w-full lg:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'direct_company'}
              onClick={() => setActiveTab('direct_company')}
              className={`min-h-[40px] flex items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'direct_company'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="truncate">Direct Roles</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-500">({filteredJobs.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'recruitment_agencies'}
              onClick={() => setActiveTab('recruitment_agencies')}
              className={`min-h-[40px] flex items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'recruitment_agencies'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">Agencies</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-500">({agencies.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 text-xs">
            <span className="text-slate-400 font-semibold uppercase tracking-wider text-[11px] shrink-0">
              Web Portals:
            </span>
            <a
              href={globalPortals.directCompanySearch}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200 font-medium whitespace-nowrap transition-colors shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-600" />
              <span>Company Careers</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
            <a
              href={globalPortals.recruitmentAgenciesSearch}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200 font-medium whitespace-nowrap transition-colors shrink-0"
            >
              <UserCheck className="w-3.5 h-3.5 text-blue-600" />
              <span>Headhunters</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
            <a
              href={globalPortals.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-medium whitespace-nowrap transition-colors shrink-0"
            >
              <span>LinkedIn</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
            <a
              href={globalPortals.indeed}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-medium whitespace-nowrap transition-colors shrink-0"
            >
              <span>Indeed</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
          </div>
        </div>

        {activeTab === 'direct_company' && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
            <span className="text-slate-500 font-medium text-xs flex items-center gap-1.5 shrink-0 mr-1">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span>Work Mode</span>
            </span>
            {(['All', 'Remote', 'Hybrid', 'On-site'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setWorkModeFilter(mode)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  workModeFilter === mode
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Error Alert */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950 text-sm flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <span className="block font-medium">{errorMsg}</span>
            {import.meta.env.DEV && errorDevDetails && (
              <details className="text-[11px] text-rose-900/80 bg-white/70 border border-rose-200 rounded-lg px-2.5 py-1.5">
                <summary className="cursor-pointer font-semibold select-none">
                  Developer diagnostics (hidden in production)
                </summary>
                <pre className="mt-1.5 whitespace-pre-wrap break-all font-mono text-[10.5px] leading-relaxed">
                  {errorDevDetails}
                </pre>
              </details>
            )}
          </div>
          <button
            type="button"
            onClick={() => fetchMatchingJobs()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer shrink-0"
          >
            Retry Search
          </button>
        </div>
      )}

      {/* Results Area */}
      {isLoading ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-10 sm:p-14 text-center space-y-3 shadow-xs">
          <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mx-auto" />
          <h3 className="font-display text-lg font-bold text-slate-900">
            Scanning Direct Employer Websites &amp; Recruiter Networks
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
            Checking live openings and verified agencies for{' '}
            <span className="font-semibold text-slate-700">{searchTitle}</span> matching{' '}
            <span className="font-semibold text-slate-700">{expAudit.text}</span> in {searchLocation}.
          </p>
        </div>
      ) : activeTab === 'direct_company' ? (
        filteredJobs.length === 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-10 sm:p-14 text-center space-y-3 shadow-xs">
            <Briefcase className="w-10 h-10 text-slate-400 mx-auto" />
            <h3 className="font-display text-lg font-bold text-slate-900">No Direct Roles Match This Filter</h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Adjust your job title, location, or work mode filter to uncover more direct company openings.
            </p>
            <button
              type="button"
              onClick={() => {
                setWorkModeFilter('All');
                fetchMatchingJobs({ workMode: 'All' });
              }}
              className="mt-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            {filteredJobs.map((job, idx) => {
              const directCareersUrl = job.companyCareersUrl || job.applyUrl;
              return (
                <article
                  key={job.id || idx}
                  className="bg-white border border-slate-200/80 hover:border-slate-300 rounded-2xl p-5 sm:p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 group"
                >
                  <div className="space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums font-bold text-emerald-700">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{job.matchScore}% Match</span>
                      </span>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-slate-500">
                        <span className="text-blue-700 font-semibold">Direct Company</span>
                        <span aria-hidden="true">·</span>
                        <span>{job.workMode}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{job.experienceRequired}</span>
                      </div>
                    </div>

                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-950 group-hover:text-blue-600 transition-colors leading-snug">
                        {job.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-slate-600 mt-1">
                        <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{job.company}</span>
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{job.location}</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-y border-slate-100 text-xs">
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {job.salaryRange || 'Competitive Market Rate'}
                      </span>
                      <span className="text-slate-500 inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{job.postedDate || 'Active'} · {job.company} Careers</span>
                      </span>
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                      {job.description}
                    </p>

                    {job.matchedSkills && job.matchedSkills.length > 0 && (
                      <p className="text-xs text-slate-500 leading-relaxed">
                        <span className="font-semibold text-slate-700">Skills: </span>
                        {job.matchedSkills.join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <a
                        href={directCareersUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="sm:col-span-7 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors whitespace-nowrap"
                      >
                        <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Apply on Company Site</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          onTailorForJob({
                            jobTitle: job.title,
                            companyName: job.company,
                            jobLocation: job.location,
                            jobDescription: `${job.title} at ${job.company}\nLocation: ${job.location} (${job.workMode})\nExperience Required: ${job.experienceRequired}\n\nJob Overview:\n${job.description}\n\nRequired Skills: ${job.matchedSkills.join(', ')}`
                          });
                        }}
                        className="sm:col-span-5 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Zap className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Tailor with Zap</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : agencies.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-10 sm:p-14 text-center space-y-3 shadow-xs">
          <UserCheck className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="font-display text-lg font-bold text-slate-900">No Specialist Agencies Found</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Search specialized headhunters and executive recruiters for {searchTitle} in {searchLocation}.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <h4 className="font-display text-sm sm:text-base font-bold text-slate-900">
                  Direct Recruiter Outreach &amp; Follow-Up CRM
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Send your intro email, then tap <strong>Mark Contacted</strong> to schedule automatic Day 3 &amp; Day 7 follow-up reminders in your Tracker.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            {agencies.map((agency, idx) => {
              const existingOutreach = outreachRecords.find(
                (r) => r.agencyId === agency.id || r.agencyName === agency.name
              );
              const isLogging = loggingAgencyId === agency.id;

              const outreachMailto = `mailto:${agency.contactEmail}?subject=${encodeURIComponent(
                `Candidate Inquiry: ${searchTitle} (${expAudit.text} Experience)`
              )}&body=${encodeURIComponent(
                `Dear ${agency.name} Recruitment Team,\n\nI am contacting you directly regarding ${searchTitle} opportunities. I bring ${expAudit.text} of verified professional experience in ${searchLocation}.\n\nCore Competencies:\n- ${masterProfile.skills.technical.slice(0, 5).join('\n- ')}\n\nI have attached my tailored ATS CV for your review and would appreciate a brief discussion regarding active or upcoming roles with your client organizations.\n\nBest regards,\n${masterProfile.contact.fullName || 'Candidate'}\n${masterProfile.contact.phone || ''}\n${masterProfile.contact.email || ''}`
              )}`;

              return (
                <article
                  key={agency.id || idx}
                  className="bg-white border border-slate-200/80 hover:border-slate-300 rounded-2xl p-5 sm:p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-700 mb-1">
                          {existingOutreach
                            ? `Outreach Logged · ${existingOutreach.status} (${existingOutreach.dateContacted})`
                            : 'Verified Recruitment Partner'}
                        </p>
                        <h3 className="font-display text-lg font-bold text-slate-950 leading-snug">
                          {agency.name}
                        </h3>
                      </div>

                      <span className="text-xs font-medium text-slate-500 inline-flex items-center gap-1 shrink-0 pt-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span>{agency.location}</span>
                      </span>
                    </div>

                    <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3.5 space-y-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 block">
                        Specialization Focus
                      </span>
                      <p className="text-xs sm:text-sm text-slate-800 font-medium leading-relaxed">
                        {agency.specialization}
                      </p>
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed">{agency.description}</p>

                    {agency.directOutreachTip && (
                      <div className="bg-amber-50/70 border border-amber-200/70 rounded-xl p-3 text-xs text-amber-950 flex items-start gap-2.5 leading-relaxed">
                        <Compass className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                        <span>
                          <strong className="font-semibold">Outreach Tip:</strong> {agency.directOutreachTip}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    {isLogging && (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <input
                          type="text"
                          value={consultantDraft}
                          onChange={(e) => setConsultantDraft(e.target.value)}
                          placeholder="Consultant name (optional, e.g. Sarah James)"
                          className="w-full min-h-[40px] bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-base sm:text-xs text-slate-900"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setLoggingAgencyId(null);
                              setConsultantDraft('');
                            }}
                            className="min-h-[34px] px-3 py-1 text-xs font-semibold text-slate-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmOutreachLog(agency)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Save Outreach Log
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <a
                        href={outreachMailto}
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap"
                      >
                        <Send className="w-4 h-4 shrink-0" />
                        <span>Direct Email Intro</span>
                      </a>

                      {existingOutreach ? (
                        <button
                          type="button"
                          onClick={() => handleCopyAgencyFollowUp(agency)}
                          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {copiedFollowUpId === agency.id ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                          <span>
                            {copiedFollowUpId === agency.id ? 'Follow-Up Copied' : 'Copy Follow-Up'}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setLoggingAgencyId(agency.id)}
                          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>Mark Contacted</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      {agency.contactEmail && (
                        <button
                          type="button"
                          onClick={() => handleCopyEmail(agency.contactEmail!)}
                          className="min-h-[36px] inline-flex items-center gap-1.5 text-slate-600 hover:text-blue-600 transition-colors cursor-pointer"
                          title="Copy email to clipboard"
                        >
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate max-w-[200px] sm:max-w-none">{agency.contactEmail}</span>
                          {copiedEmail === agency.contactEmail && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-600 font-semibold">
                              <Check className="w-3.5 h-3.5" />
                              Copied
                            </span>
                          )}
                        </button>
                      )}

                      <a
                        href={agency.contactUrl || agency.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] inline-flex items-center gap-1 text-slate-600 hover:text-blue-600 font-semibold"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>Portal</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>

                      {agency.contactPhone && (
                        <a
                          href={`tel:${agency.contactPhone}`}
                          className="min-h-[36px] inline-flex items-center gap-1.5 text-slate-600 hover:text-blue-600 font-mono tabular-nums transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5 shrink-0" />
                          <span>{agency.contactPhone}</span>
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
