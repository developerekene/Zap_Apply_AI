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
  RotateCcw
} from 'lucide-react';
import { ResumeData, TailoredApplication } from '../types';
import { calculateTotalYearsOfExperience } from '../utils/experienceCalculator';
import { ResumePdfViewer } from './ResumePdfViewer';
import { CoverLetterView } from './CoverLetterView';
import { PersonalStatementView } from './PersonalStatementView';
import { AtsOptimizerView } from './AtsOptimizerView';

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
    title: 'Drafting Cover Letter & STAR Statement',
    shortLabel: 'Cover Letter & STAR',
    desc: 'Writing personalized cover letter and STAR narrative evidence...',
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

interface OneClickGeneratorProps {
  masterProfile: ResumeData;
  onGenerateTailoredApp: (payload: {
    jobTitle: string;
    companyName: string;
    jobLocation: string;
    jobDescription: string;
    customPrompt?: string;
  }) => Promise<TailoredApplication | null>;
  isGenerating: boolean;
  activeGeneratedApp: TailoredApplication | null;
  onSaveToTracker: (app: TailoredApplication) => void;
  onGoToProfile?: () => void;
  initialJob?: {
    jobTitle: string;
    companyName: string;
    jobLocation: string;
    jobDescription: string;
  } | null;
  membershipTier?: string;
  onOpenMembershipModal?: () => void;
}

export const OneClickGenerator: React.FC<OneClickGeneratorProps> = ({
  masterProfile,
  onGenerateTailoredApp,
  isGenerating,
  activeGeneratedApp,
  onSaveToTracker,
  onGoToProfile,
  initialJob
}) => {
  const [jobTitle, setJobTitle] = useState(initialJob?.jobTitle || '');
  const [companyName, setCompanyName] = useState(initialJob?.companyName || '');
  const [jobLocation, setJobLocation] = useState(initialJob?.jobLocation || '');
  const [jobDescription, setJobDescription] = useState(initialJob?.jobDescription || '');
  const [customPrompt, setCustomPrompt] = useState('');
  const [outputTab, setOutputTab] = useState<'resume' | 'cover' | 'statement' | 'ats'>('resume');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);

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
      setTimeout(() => setStageIndex(1), 2200),
      setTimeout(() => setStageIndex(2), 5200),
      setTimeout(() => setStageIndex(3), 8800),
      setTimeout(() => setStageIndex(4), 12500)
    ];

    return () => {
      timeouts.forEach((t) => clearTimeout(t));
    };
  }, [isGenerating]);

  const handleClearForm = () => {
    setJobTitle('');
    setCompanyName('');
    setJobLocation('');
    setJobDescription('');
    setCustomPrompt('');
  };

  const handleRunTailor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobDescription.trim()) return;

    const result = await onGenerateTailoredApp({
      jobTitle: jobTitle.trim(),
      companyName: companyName.trim(),
      jobLocation: jobLocation.trim(),
      jobDescription,
      customPrompt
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
              1-Click Application Studio · Resume, Cover Letter &amp; STAR Statement
            </p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-[1.15]">
              Tailor your complete application to any role in seconds
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Paste a job description below. ZapApply aligns your verified career timeline with essential criteria to build an ATS-ready CV, cover letter, and STAR personal statement.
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

      {/* Main Tailoring Input Workspace */}
      <section className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 space-y-6">
        <form onSubmit={handleRunTailor} className="space-y-5">
          {/* Optional Target Role Context Row (auto-filled from Job Matches or manually editable) */}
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
                {(jobTitle || companyName || jobLocation || jobDescription) && (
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
                : 'Generates ATS Resume, Cover Letter, STAR Personal Statement, and Keyword Audit.'}
            </p>

            <button
              type="submit"
              id="btn-generate-tailored-application"
              disabled={isGenerating || !jobDescription.trim()}
              className={`w-full sm:w-auto min-h-[48px] relative overflow-hidden inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-xl text-white font-display font-bold text-sm sm:text-base transition-all duration-150 whitespace-nowrap shrink-0 ${
                isGenerating
                  ? 'bg-[#0B1120] cursor-wait'
                  : 'bg-blue-600 hover:bg-blue-700 active:scale-[0.99] shadow-sm shadow-blue-600/20 cursor-pointer'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isGenerating ? (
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
          <div className="bg-white border border-slate-200/80 rounded-2xl p-3 sm:p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            {/* Horizontally Scrollable Single-Line Segmented Tabs */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto no-scrollbar">
              {[
                {
                  id: 'resume',
                  label: `ATS Resume (${
                    activeGeneratedApp.tailoredResume?.totalYearsOfExperience ||
                    calculateTotalYearsOfExperience(activeGeneratedApp.tailoredResume?.experience).text
                  })`,
                  icon: FileText
                },
                { id: 'cover', label: 'Cover Letter', icon: Mail },
                { id: 'statement', label: 'STAR Statement', icon: Award },
                { id: 'ats', label: `ATS Report (${activeGeneratedApp.atsAnalysis.score}%)`, icon: Target }
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = outputTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setOutputTab(tab.id as any)}
                    className={`min-h-[40px] flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                activeGeneratedApp.coverLetter = newText;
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
                activeGeneratedApp.personalStatement = newText;
              }}
            />
          )}

          {outputTab === 'ats' && (
            <AtsOptimizerView
              atsAnalysis={activeGeneratedApp.atsAnalysis}
              jobTitle={activeGeneratedApp.jobTitle}
              companyName={activeGeneratedApp.companyName}
              onAddKeywordToResume={(kw) => {
                const currentTech = activeGeneratedApp.tailoredResume?.skills?.technical || [];
                if (!currentTech.includes(kw)) {
                  activeGeneratedApp.tailoredResume.skills.technical = [...currentTech, kw];
                }
              }}
            />
          )}
        </section>
      )}
    </div>
  );
};
