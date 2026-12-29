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
  Compass
} from 'lucide-react';
import { ResumeData, JobMatchItem, RecruitmentAgency, MembershipTier } from '../types';
import { calculateTotalYearsOfExperience } from '../utils/experienceCalculator';
import heroBackdrop from '../assets/images/hero_editorial_backdrop_1798540091789.jpg';

interface JobMatchesViewProps {
  masterProfile: ResumeData;
  membershipTier: MembershipTier;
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
  onOpenMembershipModal,
  onTailorForJob
}) => {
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
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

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
    googleJobs: `https://www.google.com/search?q=${encodeURIComponent(`${searchTitle} jobs in ${searchLocation} apply`)}&ibp=htl;jobs`,
    reed: isUK
      ? `https://www.reed.co.uk/jobs/${encodeURIComponent((searchTitle || 'developer').toLowerCase().replace(/\s+/g, '-'))}-jobs`
      : undefined
  };

  const fetchMatchingJobs = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/gemini/search-matching-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobTitle: searchTitle || detectedTitle,
          yearsOfExperience: expAudit.text,
          location: searchLocation || detectedLocation,
          skills: masterProfile.skills.technical,
          keywords: masterProfile.skills.toolsAndFrameworks?.slice(0, 4).join(', ')
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to search matching roles.');
      }

      setJobs(data.data.jobs || []);
      setAgencies(data.data.recruitmentAgencies || []);
    } catch (err: any) {
      console.error('Job search error:', err);
      setErrorMsg(err.message || 'Could not retrieve live job listings.');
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
    navigator.clipboard.writeText(email);
    setCopiedEmail(email);
    setTimeout(() => setCopiedEmail(null), 2500);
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
              <span>Direct Careers & Headhunter Search</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-emerald-300">{expAudit.text} Verified</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-300">{detectedLocation}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white leading-[1.12]">
              Direct Company Careers &amp; Specialist Recruiters
            </h1>

            <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
              Discover live openings on official company career sites and connect directly with headhunters placing{' '}
              <span className="font-semibold text-white">{detectedTitle}</span> talent in{' '}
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

      {/* Search & Controls Surface */}
      <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchMatchingJobs();
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-3"
        >
          <div className="md:col-span-5 relative">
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

          <div className="md:col-span-4 relative">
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
                  <span>Searching Web...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 shrink-0" />
                  <span>Search Roles</span>
                </>
              )}
            </button>
          </div>
        </form>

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

          {/* Direct Web Shortcuts (horizontally scrollable on small mobile) */}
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

        {/* Work Mode Filter Row */}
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
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={fetchMatchingJobs}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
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
            Checking official company career boards and verified agencies for{' '}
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
                fetchMatchingJobs();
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
                    {/* Unboxed inline metadata row (zero pill clutter) */}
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

                    {/* Title & Company */}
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

                    {/* Compensation & Source */}
                    <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-y border-slate-100 text-xs">
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {job.salaryRange || 'Competitive Market Rate'}
                      </span>
                      <span className="text-slate-500 inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{job.postedDate || 'Active'} · {job.company} Careers</span>
                      </span>
                    </div>

                    {/* Description */}
                    <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                      {job.description}
                    </p>

                    {/* Clean inline skills list */}
                    {job.matchedSkills && job.matchedSkills.length > 0 && (
                      <p className="text-xs text-slate-500 leading-relaxed">
                        <span className="font-semibold text-slate-700">Skills: </span>
                        {job.matchedSkills.join(' · ')}
                      </p>
                    )}
                  </div>

                  {/* Action Footer */}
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
                        title="Generate tailored ATS resume, cover letter & STAR statement for this role"
                      >
                        <Zap className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Tailor with Zap</span>
                      </button>
                    </div>

                    {job.portalLinks && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="text-slate-400">Also listed on</span>
                        <div className="flex items-center gap-2.5">
                          {job.portalLinks.companySite && (
                            <a
                              href={job.portalLinks.companySite}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-emerald-700 hover:underline font-medium"
                            >
                              Careers Portal
                            </a>
                          )}
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <a
                            href={job.portalLinks.linkedin}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline font-medium"
                          >
                            LinkedIn
                          </a>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <a
                            href={job.portalLinks.googleJobs}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-700 hover:underline font-medium"
                          >
                            Google Jobs
                          </a>
                        </div>
                      </div>
                    )}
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
          <a
            href={globalPortals.recruitmentAgenciesSearch}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
          >
            <span>Search Top Recruitment Firms</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Direct Recruiter Outreach Intro Strip */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <h4 className="font-display text-sm sm:text-base font-bold text-slate-900">
                  Direct Recruiter Outreach
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Consultancies actively placing candidates with your verified{' '}
                  <span className="font-semibold text-slate-900">{expAudit.text}</span> experience. Send an intro email directly with one tap.
                </p>
              </div>
            </div>

            <a
              href={globalPortals.recruitmentAgenciesSearch}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-xs sm:text-sm transition-colors shrink-0 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span>Find More Agencies</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            {agencies.map((agency, idx) => {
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
                          Verified Recruitment Partner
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

                    {agency.rolesTypicallyPlaced && agency.rolesTypicallyPlaced.length > 0 && (
                      <p className="text-xs text-slate-500 leading-relaxed">
                        <span className="font-semibold text-slate-700">Typical Roles Placed: </span>
                        {agency.rolesTypicallyPlaced.join(' · ')}
                      </p>
                    )}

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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <a
                        href={outreachMailto}
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap"
                      >
                        <Send className="w-4 h-4 shrink-0" />
                        <span>Direct Email Intro</span>
                      </a>

                      <a
                        href={agency.contactUrl || agency.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors whitespace-nowrap"
                      >
                        <Globe className="w-4 h-4 shrink-0" />
                        <span>Agency Portal</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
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
                          <span className="truncate max-w-[220px] sm:max-w-none">{agency.contactEmail}</span>
                          {copiedEmail === agency.contactEmail && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-600 font-semibold">
                              <Check className="w-3.5 h-3.5" />
                              Copied
                            </span>
                          )}
                        </button>
                      )}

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

      {/* Upgrade Callout for Silver Members */}
      {membershipTier === 'silver' && (
        <section className="bg-[#0B1120] text-white rounded-2xl p-5 sm:p-7 border border-slate-800 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-400 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" />
              <span>Gold &amp; Platinum Membership</span>
            </p>
            <h4 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
              Unlock unlimited tailored CVs, direct company roles &amp; recruiter outreach
            </h4>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
              Upgrade to Gold (<span className="font-mono tabular-nums text-white font-semibold">£4.99/mo</span>) or Platinum (<span className="font-mono tabular-nums text-white font-semibold">£9.99/mo</span>) for unlimited ATS tailoring, custom cover letters, and STAR interview prep.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenMembershipModal}
            className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            View Plans
          </button>
        </section>
      )}
    </div>
  );
};
