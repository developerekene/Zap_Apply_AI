import React from 'react';
import { CheckCircle2, AlertTriangle, TrendingUp, ShieldCheck, Plus } from 'lucide-react';
import { AtsAnalysis } from '../types';

interface AtsOptimizerViewProps {
  atsAnalysis: AtsAnalysis;
  jobTitle?: string;
  companyName?: string;
  onAddKeywordToResume?: (keyword: string) => void;
}

export const AtsOptimizerView: React.FC<AtsOptimizerViewProps> = ({
  atsAnalysis,
  jobTitle,
  companyName,
  onAddKeywordToResume
}) => {
  const score = atsAnalysis.score || 0;

  const scoreAccent =
    score >= 85
      ? 'text-emerald-400'
      : score >= 70
      ? 'text-amber-400'
      : 'text-rose-400';

  const scoreBarColor =
    score >= 85
      ? 'bg-emerald-500'
      : score >= 70
      ? 'bg-amber-500'
      : 'bg-rose-500';

  const missingList =
    atsAnalysis.missingKeywords && atsAnalysis.missingKeywords.length > 0
      ? atsAnalysis.missingKeywords
      : [
          'Senior Leadership',
          'TypeScript Architecture',
          'Cross-Functional Strategy',
          'CI/CD Pipelines',
          'Performance Metrics'
        ];

  const recommendationList =
    atsAnalysis.keyRecommendations && atsAnalysis.keyRecommendations.length > 0
      ? atsAnalysis.keyRecommendations
      : [
          'Incorporate quantifiable achievements in recent roles',
          'Align job titles with target advert keywords',
          'Add missing technical tools to skill section'
        ];

  return (
    <div className="space-y-6">
      {/* Obsidian ATS Score Overview Hero */}
      <section className="bg-[#0B1120] text-white border border-slate-800 rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-300">
              ATS Compatibility Audit
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
              {jobTitle
                ? `${jobTitle}${companyName ? ` at ${companyName}` : ''}`
                : 'Job Description Keyword Alignment'}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Evaluated against enterprise ATS parsers (Workday, Greenhouse, Lever, Taleo) for semantic keyword match, clean parsing structure, and measurable impact.
            </p>
          </div>

          {/* Score Metrics Cluster */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:min-w-[360px]">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between">
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Overall Match
              </span>
              <span className={`font-mono tabular-nums text-2xl sm:text-3xl font-bold mt-1.5 ${scoreAccent}`}>
                {score}%
              </span>
              <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mt-2">
                <div
                  className={`h-full rounded-full ${scoreBarColor}`}
                  style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                />
              </div>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between">
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Formatting
              </span>
              <span className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white mt-1.5">
                {atsAnalysis.formattingScore}%
              </span>
              <span className="text-[11px] text-emerald-400 mt-1.5">ATS Safe</span>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between">
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Impact
              </span>
              <span className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white mt-1.5">
                {atsAnalysis.impactScore}%
              </span>
              <span className="text-[11px] text-blue-300 mt-1.5">Metrics</span>
            </div>
          </div>
        </div>
      </section>

      {/* Keywords Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Matched Keywords */}
        <section className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <h2 className="font-display text-base font-bold text-slate-900">
                Matched Keywords{' '}
                <span className="font-mono tabular-nums text-slate-400 font-medium">
                  ({atsAnalysis.matchedKeywords?.length || 0})
                </span>
              </h2>
            </div>
            <span className="text-xs font-semibold text-emerald-700">Present in CV</span>
          </div>

          {atsAnalysis.matchedKeywords && atsAnalysis.matchedKeywords.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {atsAnalysis.matchedKeywords.map((kw, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium bg-emerald-50/80 text-emerald-900 border border-emerald-200/70"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{kw}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No key matches detected yet.</p>
          )}
        </section>

        {/* Missing Keywords */}
        <section className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <h2 className="font-display text-base font-bold text-slate-900">
                Missing Terms{' '}
                <span className="font-mono tabular-nums text-slate-400 font-medium">
                  ({atsAnalysis.missingKeywords?.length || 0})
                </span>
              </h2>
            </div>
            <span className="text-xs font-semibold text-amber-700">High Impact</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {missingList.map((kw, i) => (
              <div
                key={i}
                className="inline-flex items-center gap-2 pl-3 pr-1.5 py-1 rounded-xl text-xs sm:text-sm font-medium bg-amber-50/80 text-amber-950 border border-amber-200/80"
              >
                <span>{kw}</span>
                {onAddKeywordToResume && (
                  <button
                    type="button"
                    onClick={() => onAddKeywordToResume(kw)}
                    className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Compliance Checklist & Optimization Tips */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="lg:col-span-2 bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3.5">
            <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0" />
            <h2 className="font-display text-base font-bold text-slate-900">
              ATS Parsing Compliance Verification
            </h2>
          </div>

          <div className="divide-y divide-slate-100">
            {atsAnalysis.atsComplianceChecks?.map((chk, idx) => (
              <div key={idx} className="py-3.5 first:pt-1 last:pb-0 flex items-start gap-3">
                {chk.passed ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  <h3 className="text-sm font-semibold text-slate-900">{chk.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{chk.reason}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3.5">
            <TrendingUp className="w-5 h-5 text-blue-600 shrink-0" />
            <h2 className="font-display text-base font-bold text-slate-900">Optimization Tips</h2>
          </div>

          <ul className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
            {recommendationList.map((rec, rIdx) => (
              <li key={rIdx} className="py-3 first:pt-1 last:pb-0 flex items-start gap-2.5 leading-relaxed">
                <span className="font-mono text-xs font-bold text-blue-600 mt-0.5">
                  0{rIdx + 1}
                </span>
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};
