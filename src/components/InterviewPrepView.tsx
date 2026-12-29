import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Copy,
  Check,
  FileText,
  MessageSquare,
  Code2,
  HelpCircle,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { InterviewPrepKit } from '../types';
import { exportTextDocumentToDocx } from '../utils/docxExporter';
import { useToast } from '../context/ToastContext';

interface InterviewPrepViewProps {
  interviewPrep: InterviewPrepKit;
  jobTitle: string;
  companyName?: string;
  candidateName?: string;
  onToggleCompleted?: (questionId: string) => void;
}

export const InterviewPrepView: React.FC<InterviewPrepViewProps> = ({
  interviewPrep,
  jobTitle,
  companyName,
  candidateName = 'Candidate',
  onToggleCompleted
}) => {
  const toast = useToast();
  const [expandedId, setExpandedId] = useState<string | null>(
    interviewPrep.technicalQuestions[0]?.id || null
  );
  const [copied, setCopied] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const completedSet = new Set(interviewPrep.completedIds || []);
  const allTrackable = [
    ...interviewPrep.technicalQuestions,
    ...interviewPrep.behavioralPrompts
  ];
  const practicedCount = allTrackable.filter((q) => completedSet.has(q.id)).length;
  const totalCount = Math.max(allTrackable.length, 1);
  const progressPct = Math.round((practicedCount / totalCount) * 100);

  const buildPlainText = () => {
    const lines: string[] = [
      `INTERVIEW PREP KIT — ${jobTitle}${companyName ? ` AT ${companyName}` : ''}`,
      '',
      'TECHNICAL & ROLE-SPECIFIC QUESTIONS'
    ];
    interviewPrep.technicalQuestions.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question}`);
      if (q.focusKeyword) lines.push(`   Focus Area: ${q.focusKeyword}`);
      q.suggestedTalkingPoints.forEach((pt) => lines.push(`• ${pt}`));
      lines.push('');
    });

    lines.push('BEHAVIORAL STAR PROMPTS');
    interviewPrep.behavioralPrompts.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question}`);
      if (q.linkedRole) lines.push(`   Linked Career Role: ${q.linkedRole}`);
      q.suggestedTalkingPoints.forEach((pt) => lines.push(`• ${pt}`));
      lines.push('');
    });

    lines.push('STRATEGIC QUESTIONS TO ASK THE HIRING MANAGER');
    interviewPrep.questionsToAsk.forEach((q) => lines.push(`• ${q}`));

    return lines.join('\n');
  };

  const handleCopyAll = () => {
    navigator.clipboard
      .writeText(buildPlainText())
      .then(() => {
        setCopied(true);
        toast.success('Interview Prep Kit copied to clipboard.');
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        toast.error('Could not copy Interview Prep Kit.');
      });
  };

  const handleDownloadDocx = async () => {
    setIsExporting(true);
    try {
      const safeName = (candidateName || 'Candidate').replace(/\s+/g, '_');
      const safeCompany = companyName ? companyName.replace(/\s+/g, '_') : 'Role';
      await exportTextDocumentToDocx({
        title: `Interview Prep Kit — ${jobTitle}`,
        subtitle: companyName ? `${candidateName} · Preparing for ${companyName}` : candidateName,
        bodyText: buildPlainText(),
        fileName: `${safeName}_Interview_Prep_${safeCompany}.docx`
      });
      toast.success('Interview Prep Kit Word (.docx) downloaded.');
    } catch {
      toast.error('Failed to export Interview Prep Kit.');
    } finally {
      setIsExporting(false);
    }
  };

  const renderQuestionCard = (
    item: InterviewPrepKit['technicalQuestions'][number],
    index: number
  ) => {
    const isCompleted = completedSet.has(item.id);
    const isOpen = expandedId === item.id;

    return (
      <div
        key={item.id}
        className={`rounded-2xl border transition-colors ${
          isCompleted
            ? 'bg-emerald-50/40 border-emerald-200/80'
            : 'bg-white border-slate-200/80 hover:border-slate-300'
        }`}
      >
        <div className="p-4 sm:p-5 flex items-start gap-3">
          {onToggleCompleted && (
            <button
              type="button"
              onClick={() => onToggleCompleted(item.id)}
              className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-600 transition-colors cursor-pointer"
              aria-label={isCompleted ? 'Mark question as unpracticed' : 'Mark question as practiced'}
            >
              {isCompleted ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : (
                <Circle className="w-5 h-5" />
              )}
            </button>
          )}

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span className="font-mono tabular-nums font-bold text-blue-600">
                Q{String(index + 1).padStart(2, '0')}
              </span>
              {item.focusKeyword && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-700">{item.focusKeyword}</span>
                </>
              )}
              {item.linkedRole && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{item.linkedRole}</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setExpandedId(isOpen ? null : item.id)}
              className="w-full text-left flex items-start justify-between gap-3 cursor-pointer"
            >
              <h4
                className={`font-display text-sm sm:text-base font-bold leading-snug ${
                  isCompleted ? 'text-slate-600 line-through' : 'text-slate-950'
                }`}
              >
                {item.question}
              </h4>
              <span className="shrink-0 text-slate-400 mt-0.5">
                {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            {isOpen && (
              <div className="pt-3 mt-2 border-t border-slate-100 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Suggested Talking Points
                </p>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {item.suggestedTalkingPoints.map((pt, pIdx) => (
                    <li key={pIdx} className="flex items-start gap-2">
                      <span className="font-mono text-xs font-bold text-blue-600 mt-0.5">
                        {pIdx + 1}.
                      </span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Practice Progress */}
      <section className="bg-[#0B1120] text-white border border-slate-800 rounded-2xl sm:rounded-3xl p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-300">
            Tailored Interview Prep Kit
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
            {jobTitle}
            {companyName ? ` · ${companyName}` : ''}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Built directly from this role&apos;s required competencies and mapped to your real work history. Check off questions as you rehearse aloud.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
          <div className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 min-w-[200px] space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Rehearsal Progress</span>
              <span className="font-mono tabular-nums font-bold text-emerald-400">
                {practicedCount}/{allTrackable.length} ({progressPct}%)
              </span>
            </div>
            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyAll}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied' : 'Copy Kit'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadDocx}
              disabled={isExporting}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <FileText className="w-4 h-4" />
              <span>{isExporting ? 'Exporting...' : 'Word DOCX'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Technical & Domain Questions */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Code2 className="w-5 h-5 text-blue-600" />
          <h3 className="font-display text-base sm:text-lg font-bold text-slate-950">
            Role-Specific Technical &amp; Domain Questions
          </h3>
        </div>
        <div className="space-y-3">
          {interviewPrep.technicalQuestions.map((q, idx) => renderQuestionCard(q, idx))}
        </div>
      </section>

      {/* Behavioral STAR Prompts */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-emerald-600" />
          <h3 className="font-display text-base sm:text-lg font-bold text-slate-950">
            Behavioral STAR Prompts (Linked to Your Career Timeline)
          </h3>
        </div>
        <div className="space-y-3">
          {interviewPrep.behavioralPrompts.map((q, idx) => renderQuestionCard(q, idx))}
        </div>
      </section>

      {/* Strategic Questions to Ask */}
      <section className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <HelpCircle className="w-5 h-5 text-blue-600" />
          <h3 className="font-display text-base sm:text-lg font-bold text-slate-950">
            Smart Questions to Ask the Interviewer
          </h3>
        </div>
        <ul className="divide-y divide-slate-100 text-sm text-slate-800">
          {interviewPrep.questionsToAsk.map((q, idx) => (
            <li key={idx} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
              <span className="font-mono text-xs font-bold text-blue-600 mt-0.5">
                0{idx + 1}
              </span>
              <span className="leading-relaxed">{q}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
