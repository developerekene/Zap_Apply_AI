import React, { useState, useEffect } from 'react';
import {
  Zap,
  FileText,
  Target,
  Mail,
  ArrowRight,
  Save,
  CheckCircle2,
  AlertCircle,
  Award,
  Loader2,
  Search,
  Check,
  RotateCcw,
  Link2,
  MessageSquare,
  Crown
} from 'lucide-react';
import { ResumeData, TailoredApplication, CvTemplateId, MembershipTier } from '../types';
import { calculateTotalYearsOfExperience } from '../utils/experienceCalculator';
import { formatApiErrorForClient } from '../utils/formatClientError';
import { ResumePdfViewer } from './ResumePdfViewer';
import { CoverLetterView } from './CoverLetterView';
import { PersonalStatementView } from './PersonalStatementView';
import { AtsOptimizerView } from './AtsOptimizerView';
import { InterviewPrepView } from './InterviewPrepView';
import { useToast } from '../context/ToastContext';

const GENERATION_STAGES = [
  {
    step: 1,
    title: 'Extracting Job Keywords & Criteria',
    shortLabel: 'Job Analysis',
    desc: 'Scanning requirements, tech stack, and critical qualifications...',
    icon: Search
  },
  {
    step: 2,
    title: 'Matching Candidate Experience & Strengths',
    shortLabel: 'Profile Alignment',
    desc: 'Cross-referencing your verified timeline with target competencies...',
    icon: Target
  },
  {
    step: 3,
    title: 'Tailoring ATS-Compliant Resume Experience',
    shortLabel: 'Resume Crafting',
    desc: 'Formulating quantifiable achievements and impact metrics...',
    icon: FileText
  },
  {
    step: 4,
    title: 'Drafting Cover Letter, STAR & Interview Prep',
    shortLabel: 'Docs & Prep',
    desc: 'Writing personalized cover letter, STAR evidence, and interview prep kit...',
    icon: Mail
  },
  {
    step: 5,
    title: 'Auditing ATS Match Score & Finalizing',
    shortLabel: 'ATS Audit',
    desc: 'Calculating keyword match score and formatting export package...',
    icon: Award
  }
];

const SILVER_MONTHLY_LIMIT = 2;

interface OneClickGeneratorProps {
  masterProfile: ResumeData;
  onGenerateTailoredApp: (payload: {
    jobTitle: string;
    companyName: string;
    jobLocation: string;
    jobDescription: string;
    customPrompt?: string;
    applicationUrl?: string;
  }) => Promise<TailoredApplication | null>;
  isGenerating: boolean;
  activeGeneratedApp: TailoredApplication | null;
  onSaveToTracker: (app: TailoredApplication) => void;
  onUpdateActiveApp: (updated: TailoredApplication) => void;
  onAddKeywordWithRescore: (keyword: string, includeBullet?: boolean) => Promise<void>;
  isRescoringAts?: boolean;
  onGoToProfile?: () => void;
  initialJob?: {
    jobTitle: string;
    companyName: string;
    jobLocation: string;
    jobDescription: string;
  } | null;
  membershipTier: MembershipTier;
  monthlyTailorCount: number;
  onOpenMembershipModal: () => void;
}

export const OneClickGenerator: React.FC<OneClickGeneratorProps> = ({
  masterProfile,
  onGenerateTailoredApp,
  isGenerating,
  activeGeneratedApp,
  onSaveToTracker,
  onUpdateActiveApp,
  onAddKeywordWithRescore,
  isRescoringAts = false,
  onGoToProfile,
  initialJob,
  membershipTier,
  monthlyTailorCount,
  onOpenMembershipModal
}) => {
  const toast = useToast();
  const [jobUrl, setJobUrl] = useState('');
  const [isImportingUrl, setIsImportingUrl] = useState(false);
  const [urlImportFeedback, setUrlImportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [jobTitle, setJobTitle] = useState(initialJob?.jobTitle || '');
  const [companyName, setCompanyName] = useState(initialJob?.companyName || '');
  const [jobLocation, setJobLocation] = useState(initialJob?.jobLocation || '');
  const [jobDescription, setJobDescription] = useState(initialJob?.jobDescription || '');
  const [customPrompt, setCustomPrompt] = useState('');
  const [outputTab, setOutputTab] = useState<'resume' | 'cover' | 'statement' | 'ats' | 'interview'>('resume');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);

  const isSilverLimitReached =
    membershipTier === 'silver' && monthlyTailorCount >= SILVER_MONTHLY_LIMIT;

  useEffect(() => {
    if (initialJob) {
      if (initialJob.jobTitle) setJobTitle(initialJob.jobTitle);
      if (initialJob.companyName) setCompanyName(initialJob.companyName);
      if (initialJob.jobLocation) setJobLocation(initialJob.jobLocation);
      if (initialJob.jobDescription) setJobDescription(initialJob.jobDescription);
    }
  }, [initialJob]);

  useEffect(() => {
    if (!isGenerating) {
      setStageIndex(0);
      return;
    }

    setStageIndex(0);
    const timeouts = [
      setTimeout(() => setStageIndex(1), 600),
      setTimeout(() => setStageIndex(2), 1200),
      setTimeout(() => setStageIndex(3), 1800),
      setTimeout(() => setStageIndex(4), 2400)
    ];

    return () => {
      timeouts.forEach((t) => clearTimeout(t));
    };
  }, [isGenerating]);

  const handleImportJobUrl = async () => {
    if (!jobUrl.trim()) {
      toast.error('Please paste a valid job posting URL first.');
      return;
    }
    setIsImportingUrl(true);
    setUrlImportFeedback(null);
    try {
      const res = await fetch('/api/import-job-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: jobUrl.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        const formatted = formatApiErrorForClient(
          data,
          'Could not import that job link. Copy and paste the job text below instead.'
        );
        setUrlImportFeedback({ type: 'error', message: formatted.message });
        toast.error(formatted.message);
        return;
      }

      const imported = data.data;
      if (imported.jobTitle) setJobTitle(imported.jobTitle);
      if (imported.companyName) setCompanyName(imported.companyName);
      if (imported.jobLocation) setJobLocation(imported.jobLocation);
      if (imported.jobDescription) setJobDescription(imported.jobDescription);

      const successMsg = `Imported ${imported.jobTitle || 'job posting'}${imported.companyName ? ` at ${imported.companyName}` : ''}.`;
      setUrlImportFeedback({
        type: 'success',
        message: `${successMsg} Review below and click Start Generation.`
      });
      toast.success(successMsg);
    } catch (err) {
      const formatted = formatApiErrorForClient(
        null,
        'Could not reach that job URL right now. Copy and paste the job text below.',
        err
      );
      setUrlImportFeedback({ type: 'error', message: formatted.message });
      toast.error(formatted.message);
    } finally {
      setIsImportingUrl(false);
    }
  };

  const handleClearForm = () => {
    setJobUrl('');
    setUrlImportFeedback(null);
    setJobTitle('');
    setCompanyName('');
    setJobLocation('');
    setJobDescription('');
    setCustomPrompt('');
    toast.success('Job posting form cleared.');
  };

  const handleRunTailor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSilverLimitReached) {
      toast.error('Monthly Silver limit reached (2/2). Upgrade to Gold for unlimited tailoring.');
      onOpenMembershipModal();
      return;
    }
    if (!jobDescription.trim()) {
      toast.error('Please paste a job description or import a job URL first.');
      return;
    }

    const result = await onGenerateTailoredApp({
      jobTitle: jobTitle.trim(),
      companyName: companyName.trim(),
      jobLocation: jobLocation.trim(),
      jobDescription,
      customPrompt,
      applicationUrl: jobUrl.trim() || undefined
    });

    if (result) {
      setOutputTab('resume');
    }
  };

  const handleSaveApp = () => {
    if (!activeGeneratedApp) return;
    onSaveToTracker(activeGeneratedApp);
    setSaveSuccessMsg(true);
    setTimeout(() => setSaveSuccessMsg(false), 3000);
  };

  const handleToggleInterviewItem = (questionId: string) => {
    if (!activeGeneratedApp?.interviewPrep) return;
    const prev = activeGeneratedApp.interviewPrep.completedIds || [];
    const exists = prev.includes(questionId);
    const nextIds = exists ? prev.filter((id) => id !== questionId) : [...prev, questionId];
    onUpdateActiveApp({
      ...activeGeneratedApp,
      interviewPrep: {
        ...activeGeneratedApp.interviewPrep,
        completedIds: nextIds
      }
    });
  };

  const isProfileEmpty =
    !masterProfile?.contact?.fullName?.trim() &&
    (!masterProfile?.experience || masterProfile.experience.length === 0) &&
    !masterProfile?.summary?.trim();

  const isProfileIncomplete =
    !masterProfile?.contact?.fullName?.trim() ||
    !masterProfile?.summary?.trim() ||
    (!masterProfile?.experience || masterProfile.experience.length === 0);

  const expSummary = calculateTotalYearsOfExperience(masterProfile?.experience);
  const roleCount = masterProfile?.experience?.length || 0;
  const techCount = masterProfile?.skills?.technical?.length || 0;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Focal Editorial Hero Header */}
      <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-[#0B1120] text-white border border-slate-800/80">
        <img
          src="/src/assets/images/hero_editorial_backdrop_1798540091789.jpg"
          alt="Architectural career studio backdrop"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-55 pointer-events-none select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1120] via-[#0B1120]/85 to-[#0B1120]/45 pointer-events-none" />

        <div className="relative z-10 p-5 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs sm:text-sm font-medium text-blue-300 tracking-wide">
              1-Click Application Studio · CV, Cover Letter, STAR &amp; Interview Prep
            </p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-[1.15]">
              Tailor your complete application to any role in seconds
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Import a public job URL or paste a job description below. ZapApply aligns your verified career timeline to build an ATS-ready CV, cover letter, STAR statement, and interview prep kit.
            </p>
          </div>

          {/* Profile Readiness Anchor */}
          <div className="w-full lg:w-auto lg:min-w-[290px] rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/15 p-4 space-y-3">
            {isProfileEmpty ? (
              <>
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-white">Master profile is empty</p>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Upload your CV first so your tailored application reflects your exact experience.
                    </p>
                  </div>
                </div>
                {onGoToProfile && (
                  <button
                    type="button"
                    id="btn-banner-setup-profile"
                    onClick={onGoToProfile}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white text-slate-950 hover:bg-slate-100 font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Set up master profile</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{isProfileIncomplete ? 'Profile partially ready' : 'Master profile ready'}</span>
                    </p>
                    <p className="text-sm font-bold text-white truncate mt-1">
                      {masterProfile?.contact?.fullName || 'Candidate Profile'}
                    </p>
                    <p className="text-xs text-slate-300 mt-0.5 font-mono tabular-nums">
                      {expSummary.text} · {roleCount} {roleCount === 1 ? 'role' : 'roles'} · {techCount} skills
                    </p>
                  </div>
                </div>
                {onGoToProfile && (
                  <button
                    type="button"
                    onClick={onGoToProfile}
                    className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>{isProfileIncomplete ? 'Complete profile details' : 'Edit master profile'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Monthly Quota Meter Strip (Silver vs Gold/Platinum) */}
      <section className="bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {membershipTier === 'silver' ? (
          <>
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex-1 sm:flex-none min-w-0 space-y-1">
                <div className="flex items-center gap-2 text-xs sm:text-sm">
                  <span className="font-semibold text-slate-900">Silver Monthly Quota</span>
                  <span className="text-slate-300">·</span>
                  <span
                    className={`font-mono tabular-nums font-bold ${
                      isSilverLimitReached ? 'text-rose-600' : 'text-blue-600'
                    }`}
                  >
                    {Math.min(monthlyTailorCount, SILVER_MONTHLY_LIMIT)} / {SILVER_MONTHLY_LIMIT} used
                  </span>
                </div>
                <div className="w-full sm:w-56 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isSilverLimitReached ? 'bg-rose-500' : 'bg-blue-600'
                    }`}
                    style={{
                      width: `${Math.min(100, (monthlyTailorCount / SILVER_MONTHLY_LIMIT) * 100)}%`
                    }}
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenMembershipModal}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer shrink-0"
            >
              <Crown className="w-4 h-4 shrink-0" />
              <span>{isSilverLimitReached ? 'Limit Reached · Upgrade Now' : 'Unlock Unlimited (£4.99/mo)'}</span>
            </button>
          </>
        ) : (
          <div className="w-full flex items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="font-semibold text-slate-900 uppercase">{membershipTier} Membership</span>
              <span className="text-slate-300">·</span>
              <span className="text-emerald-700 font-semibold">Unlimited monthly tailorings</span>
            </div>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {monthlyTailorCount} generated this month
            </span>
          </div>
        )}
      </section>

      {/* Main Tailoring Input Workspace */}
      <section className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Paste-a-Job-URL Quick Importer */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="job-url-importer"
              className="text-xs sm:text-sm font-semibold text-slate-800 inline-flex items-center gap-1.5"
            >
              <Link2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Import directly from a public job URL</span>
            </label>
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              Greenhouse · Lever · Workday · Company Careers
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="job-url-importer"
              type="url"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              placeholder="https://boards.greenhouse.io/company/jobs/123456"
              className="flex-1 min-h-[44px] bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="button"
              id="btn-import-job-url"
              disabled={isImportingUrl || !jobUrl.trim()}
              onClick={handleImportJobUrl}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer shrink-0"
            >
              {isImportingUrl ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Importing...</span>
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4 text-blue-300" />
                  <span>Import from URL</span>
                </>
              )}
            </button>
          </div>

          {urlImportFeedback && (
            <p
              className={`text-xs font-medium flex items-center gap-1.5 ${
                urlImportFeedback.type === 'success' ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {urlImportFeedback.type === 'success' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{urlImportFeedback.message}</span>
            </p>
          )}
        </div>

        <form onSubmit={handleRunTailor} className="space-y-5">
          {/* Optional Target Role Context Row */}
          {(jobTitle || companyName || jobLocation) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-4 border-b border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Target role
                </label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Senior Frontend Engineer"
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:bg-white focus:border-blue-600 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Company
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:bg-white focus:border-blue-600 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Location
                </label>
                <input
                  type="text"
                  value={jobLocation}
                  onChange={(e) => setJobLocation(e.target.value)}
                  placeholder="e.g. London, UK or Remote"
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:bg-white focus:border-blue-600 transition-colors"
                />
              </div>
            </div>
          )}

          {/* Job Description Textarea */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="job-description-input"
                className="font-display text-sm sm:text-base font-bold text-slate-900"
              >
                Job posting &amp; requirements
              </label>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span className="font-mono tabular-nums">{jobDescription.length} chars</span>
                {(jobTitle || companyName || jobLocation || jobDescription || jobUrl) && (
                  <button
                    type="button"
                    onClick={handleClearForm}
                    className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-950 transition-colors cursor-pointer min-h-[36px] px-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            <textarea
              id="job-description-input"
              required
              rows={8}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the complete job advert here — including job title, company name, responsibilities, required skills, and qualifications..."
              className="w-full bg-slate-50/70 border border-slate-200 hover:border-slate-300 focus:border-blue-600 rounded-2xl p-4 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white leading-relaxed transition-colors resize-y min-h-[180px]"
            />
          </div>

          {/* Custom Tailoring Instruction */}
          <div className="space-y-1.5">
            <label
              htmlFor="custom-tailoring-note"
              className="block text-xs sm:text-sm font-semibold text-slate-700"
            >
              Custom focus note <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="custom-tailoring-note"
              type="text"
              placeholder="e.g. Highlight system architecture leadership and enterprise migration results"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              className="w-full min-h-[46px] bg-slate-50/70 border border-slate-200 hover:border-slate-300 focus:border-blue-600 rounded-xl px-4 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white transition-colors"
            />
          </div>

          {/* Primary Action Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <p className="text-xs sm:text-sm text-slate-500">
              {isGenerating
                ? `Step ${stageIndex + 1} of ${GENERATION_STAGES.length} · ${GENERATION_STAGES[stageIndex].title}`
                : isSilverLimitReached
                ? 'You have used both free Silver tailorings this month. Upgrade to Gold for unlimited generation.'
                : 'Generates ATS CV (4 templates + DOCX/PDF), Cover Letter, STAR Statement, ATS Audit & Interview Prep.'}
            </p>

            <button
              type="submit"
              id="btn-generate-tailored-application"
              disabled={isGenerating || (!jobDescription.trim() && !isSilverLimitReached)}
              className={`w-full sm:w-auto min-h-[48px] relative overflow-hidden inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-xl font-display font-bold text-sm sm:text-base transition-all duration-150 whitespace-nowrap shrink-0 ${
                isSilverLimitReached
                  ? 'bg-amber-400 hover:bg-amber-500 text-slate-950 cursor-pointer'
                  : isGenerating
                  ? 'bg-[#0B1120] text-white cursor-wait'
                  : 'bg-blue-600 hover:bg-blue-700 text-white active:scale-[0.99] shadow-sm shadow-blue-600/20 cursor-pointer'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isSilverLimitReached ? (
                <>
                  <Crown className="w-4 h-4 shrink-0" />
                  <span>Upgrade for Unlimited</span>
                </>
              ) : isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-blue-300 shrink-0" />
                  <span>{GENERATION_STAGES[stageIndex].shortLabel}...</span>
                  <span
                    className="absolute bottom-0 left-0 h-1 bg-blue-400 transition-all duration-500"
                    style={{ width: `${((stageIndex + 1) / GENERATION_STAGES.length) * 100}%` }}
                  />
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 fill-current shrink-0" />
                  <span>Start Generation</span>
                </>
              )}
            </button>
          </div>

          {/* 5-Stage Generation Progress Panel */}
          {isGenerating && (
            <div className="p-4 sm:p-6 rounded-2xl bg-[#0B1120] text-white border border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm sm:text-base font-bold text-white">
                    Tailoring your complete application package
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                    {GENERATION_STAGES[stageIndex].desc}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-sm font-semibold text-blue-300 shrink-0">
                  {Math.round(((stageIndex + 1) / GENERATION_STAGES.length) * 100)}%
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                {GENERATION_STAGES.map((st, idx) => {
                  const isDone = idx < stageIndex;
                  const isCurrent = idx === stageIndex;
                  const Icon = st.icon;
                  return (
                    <div
                      key={st.step}
                      className={`p-3 rounded-xl border transition-colors flex sm:flex-col items-center sm:items-start gap-3 sm:gap-2 ${
                        isDone
                          ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                          : isCurrent
                          ? 'bg-blue-950/70 border-blue-400/60 text-white'
                          : 'bg-slate-900/60 border-slate-800 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between sm:w-full">
                        {isDone ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : isCurrent ? (
                          <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                        ) : (
                          <Icon className="w-4 h-4" />
                        )}
                        <span className="hidden sm:inline font-mono tabular-nums text-xs opacity-60">
                          0{st.step}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold leading-snug">{st.shortLabel}</p>
                        <p className="text-[11px] opacity-70 sm:hidden">
                          {isDone ? 'Completed' : isCurrent ? 'In progress' : 'Waiting'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </form>
      </section>

      {/* Generated Application Output Workspace */}
      {activeGeneratedApp && (
        <section className="space-y-4 sm:space-y-5">
          {/* Output Segmented Navigation + Save Action */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-3 sm:p-4 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
            {/* Horizontally Scrollable Single-Line Segmented Tabs */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto no-scrollbar">
              {[
                {
                  id: 'resume',
                  label: `ATS CV (${
                    activeGeneratedApp.tailoredResume?.totalYearsOfExperience ||
                    calculateTotalYearsOfExperience(activeGeneratedApp.tailoredResume?.experience).text
                  })`,
                  icon: FileText
                },
                { id: 'cover', label: 'Cover Letter', icon: Mail },
                { id: 'statement', label: 'STAR Statement', icon: Award },
                { id: 'ats', label: `ATS (${activeGeneratedApp.atsAnalysis.score}%)`, icon: Target },
                { id: 'interview', label: 'Interview Prep', icon: MessageSquare }
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = outputTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setOutputTab(tab.id as any)}
                    className={`min-h-[40px] flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Save to Tracker Action */}
            <div className="flex items-center justify-end gap-3 shrink-0">
              {saveSuccessMsg && (
                <span className="text-xs sm:text-sm font-semibold text-emerald-700 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Saved to tracker</span>
                </span>
              )}

              <button
                id="btn-save-application-tracker"
                type="button"
                onClick={handleSaveApp}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Save className="w-4 h-4 shrink-0" />
                <span>Save Application</span>
              </button>
            </div>
          </div>

          {outputTab === 'resume' && (
            <ResumePdfViewer
              resumeData={activeGeneratedApp.tailoredResume}
              jobTitle={activeGeneratedApp.jobTitle}
              companyName={activeGeneratedApp.companyName}
              selectedTemplate={activeGeneratedApp.selectedTemplate || 'executive'}
              onChangeTemplate={(tpl: CvTemplateId) => {
                onUpdateActiveApp({ ...activeGeneratedApp, selectedTemplate: tpl });
              }}
              onUpdateResume={(updatedResume) => {
                onUpdateActiveApp({ ...activeGeneratedApp, tailoredResume: updatedResume });
              }}
            />
          )}

          {outputTab === 'cover' && (
            <CoverLetterView
              coverLetterText={activeGeneratedApp.coverLetter}
              companyName={activeGeneratedApp.companyName}
              jobTitle={activeGeneratedApp.jobTitle}
              candidateName={activeGeneratedApp.tailoredResume?.contact?.fullName || 'Candidate'}
              contact={activeGeneratedApp.tailoredResume?.contact}
              onUpdateText={(newText) => {
                onUpdateActiveApp({ ...activeGeneratedApp, coverLetter: newText });
              }}
            />
          )}

          {outputTab === 'statement' && (
            <PersonalStatementView
              personalStatementText={activeGeneratedApp.personalStatement || ''}
              companyName={activeGeneratedApp.companyName}
              jobTitle={activeGeneratedApp.jobTitle}
              candidateName={activeGeneratedApp.tailoredResume?.contact?.fullName || 'Candidate'}
              contact={activeGeneratedApp.tailoredResume?.contact}
              onUpdateText={(newText) => {
                onUpdateActiveApp({ ...activeGeneratedApp, personalStatement: newText });
              }}
            />
          )}

          {outputTab === 'ats' && (
            <AtsOptimizerView
              atsAnalysis={activeGeneratedApp.atsAnalysis}
              jobTitle={activeGeneratedApp.jobTitle}
              companyName={activeGeneratedApp.companyName}
              onAddKeywordToResume={onAddKeywordWithRescore}
              isRescoring={isRescoringAts}
            />
          )}

          {outputTab === 'interview' && activeGeneratedApp.interviewPrep && (
            <InterviewPrepView
              interviewPrep={activeGeneratedApp.interviewPrep}
              jobTitle={activeGeneratedApp.jobTitle}
              companyName={activeGeneratedApp.companyName}
              candidateName={activeGeneratedApp.tailoredResume?.contact?.fullName || 'Candidate'}
              onToggleCompleted={handleToggleInterviewItem}
            />
          )}
        </section>
      )}
    </div>
  );
};
