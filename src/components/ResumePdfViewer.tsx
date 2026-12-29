import React, { useRef, useState } from 'react';
import {
  Download,
  Copy,
  Check,
  Printer,
  FileText,
  Pencil,
  Plus,
  Trash2,
  LayoutTemplate,
  AlertCircle
} from 'lucide-react';
import { ResumeData, CvTemplateId } from '../types';
import { calculateTotalYearsOfExperience } from '../utils/experienceCalculator';
import { exportResumeToDocx } from '../utils/docxExporter';
import jsPDF from 'jspdf';
import { useToast } from '../context/ToastContext';

interface ResumePdfViewerProps {
  resumeData: ResumeData;
  jobTitle?: string;
  companyName?: string;
  selectedTemplate?: CvTemplateId;
  onChangeTemplate?: (template: CvTemplateId) => void;
  onUpdateResume?: (updated: ResumeData) => void;
}

const TEMPLATE_OPTIONS: { id: CvTemplateId; label: string; hint: string }[] = [
  { id: 'executive', label: 'Executive Classic', hint: 'Centered corporate layout' },
  { id: 'modern', label: 'Modern Tech', hint: 'Left-aligned royal accent' },
  { id: 'compact', label: 'Compact 1-Page', hint: 'High-density tight spacing' },
  { id: 'uk_public', label: 'UK Public Sector', hint: 'Formal NHS / Civil Service' }
];

export const ResumePdfViewer: React.FC<ResumePdfViewerProps> = ({
  resumeData,
  companyName,
  selectedTemplate = 'executive',
  onChangeTemplate,
  onUpdateResume
}) => {
  const resumeRef = useRef<HTMLDivElement>(null);
  const toast = useToast();
  const [localTemplate, setLocalTemplate] = useState<CvTemplateId>(selectedTemplate);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isGeneratingDocx, setIsGeneratingDocx] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [isEditingInline, setIsEditingInline] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const activeTemplate = onChangeTemplate ? selectedTemplate : localTemplate;

  const handleSelectTemplate = (tpl: CvTemplateId) => {
    setLocalTemplate(tpl);
    onChangeTemplate?.(tpl);
    const tplLabel = TEMPLATE_OPTIONS.find((t) => t.id === tpl)?.label || tpl;
    toast.success(`Switched CV template to ${tplLabel}.`);
  };

  // Inline edit helpers (immutable updates propagated to parent state)
  const updateSummary = (summary: string) => {
    onUpdateResume?.({ ...resumeData, summary });
  };

  const updateSkillsList = (
    field: 'technical' | 'toolsAndFrameworks' | 'soft' | 'certifications',
    rawValue: string
  ) => {
    const parsed = rawValue
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onUpdateResume?.({
      ...resumeData,
      skills: {
        ...resumeData.skills,
        [field]: parsed
      }
    });
  };

  const updateExperienceField = (expIdx: number, key: 'role' | 'company' | 'location' | 'startDate' | 'endDate', val: string) => {
    const nextExp = resumeData.experience.map((exp, idx) =>
      idx === expIdx ? { ...exp, [key]: val } : exp
    );
    onUpdateResume?.({ ...resumeData, experience: nextExp });
  };

  const updateAchievement = (expIdx: number, bulletIdx: number, val: string) => {
    const nextExp = resumeData.experience.map((exp, idx) => {
      if (idx !== expIdx) return exp;
      const nextBullets = [...(exp.achievements || [])];
      nextBullets[bulletIdx] = val;
      return { ...exp, achievements: nextBullets };
    });
    onUpdateResume?.({ ...resumeData, experience: nextExp });
  };

  const addAchievement = (expIdx: number) => {
    const nextExp = resumeData.experience.map((exp, idx) =>
      idx === expIdx
        ? { ...exp, achievements: [...(exp.achievements || []), 'Delivered measurable impact across key project milestones.'] }
        : exp
    );
    onUpdateResume?.({ ...resumeData, experience: nextExp });
  };

  const removeAchievement = (expIdx: number, bulletIdx: number) => {
    const nextExp = resumeData.experience.map((exp, idx) => {
      if (idx !== expIdx) return exp;
      return {
        ...exp,
        achievements: (exp.achievements || []).filter((_, i) => i !== bulletIdx)
      };
    });
    onUpdateResume?.({ ...resumeData, experience: nextExp });
  };

  // Vector ATS PDF generator honoring all 4 templates
  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    setExportError(null);
    try {
      const doc = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const isCompact = activeTemplate === 'compact';
      const isModern = activeTemplate === 'modern';
      const isUkPublic = activeTemplate === 'uk_public';

      const margin = isCompact ? 11 : 14;
      const contentWidth = pageWidth - margin * 2;
      const topMargin = isCompact ? 11 : 14;
      const bottomMargin = isCompact ? 11 : 14;
      const maxY = pageHeight - bottomMargin;
      const fontFamily = isUkPublic ? 'times' : 'helvetica';
      const accentRgb: [number, number, number] = isModern
        ? [37, 99, 235]
        : isUkPublic
        ? [30, 58, 95]
        : [15, 23, 42];

      let y = topMargin;

      const drawCornerAccents = (pdfDoc: jsPDF, w: number, h: number) => {
        if (isCompact || isUkPublic) return;
        const cLen = 5.5;
        const pad = 5;
        pdfDoc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
        pdfDoc.setLineWidth(0.35);
        pdfDoc.line(pad, pad, pad + cLen, pad);
        pdfDoc.line(pad, pad, pad, pad + cLen);
        pdfDoc.line(w - pad - cLen, pad, w - pad, pad);
        pdfDoc.line(w - pad, pad, w - pad, pad + cLen);
        pdfDoc.line(pad, h - pad, pad + cLen, h - pad);
        pdfDoc.line(pad, h - pad - cLen, pad, h - pad);
        pdfDoc.line(w - pad - cLen, h - pad, w - pad, h - pad);
        pdfDoc.line(w - pad, h - pad - cLen, w - pad, h - pad);
      };

      const ensureSpace = (requiredHeight: number): boolean => {
        if (y + requiredHeight > maxY) {
          doc.addPage();
          y = topMargin + 3;
          return true;
        }
        return true;
      };

      const nameSize = isCompact ? 14.5 : isModern ? 17.5 : 16.5;
      const sectionTitleSize = isCompact ? 9 : 10;
      const subheadSize = isCompact ? 8.2 : 9;
      const bodySize = isCompact ? 7.8 : 8.5;
      const bodyLineSpacing = isCompact ? 3.1 : 3.6;

      const headerAlign = isModern || isUkPublic ? 'left' : 'center';
      const headerX = headerAlign === 'center' ? pageWidth / 2 : margin;

      // 1. Header
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(nameSize);
      doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      const candidateName = (resumeData.contact?.fullName || 'Candidate Name').toUpperCase();
      doc.text(candidateName, headerX, y, { align: headerAlign });
      y += isCompact ? 4.2 : 5.2;

      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(bodySize);
      doc.setTextColor(51, 65, 85);
      const contactParts1 = [
        resumeData.contact?.location,
        resumeData.contact?.phone,
        resumeData.contact?.email
      ].filter(Boolean);

      if (contactParts1.length > 0) {
        doc.text(contactParts1.join('  •  '), headerX, y, { align: headerAlign });
        y += isCompact ? 3.4 : 4.1;
      }

      const contactParts2 = [
        resumeData.contact?.linkedin ? `LinkedIn: ${resumeData.contact.linkedin}` : null,
        resumeData.contact?.portfolio ? `Portfolio: ${resumeData.contact.portfolio}` : null,
        resumeData.contact?.github ? `GitHub: ${resumeData.contact.github}` : null
      ].filter(Boolean);

      if (contactParts2.length > 0) {
        doc.setFontSize(bodySize - 0.5);
        doc.setTextColor(71, 85, 105);
        doc.text(contactParts2.join('  •  '), headerX, y, { align: headerAlign });
        y += isCompact ? 3.2 : 3.8;
      }

      doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      doc.setLineWidth(isModern ? 0.6 : 0.4);
      doc.line(margin, y, margin + contentWidth, y);
      y += isCompact ? 3.8 : 4.8;

      const drawSectionHeader = (title: string) => {
        ensureSpace(8);
        doc.setFont(fontFamily, 'bold');
        doc.setFontSize(sectionTitleSize);
        doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
        doc.text(title, margin, y);
        y += 1.2;
        doc.setDrawColor(isModern ? 191 : 203, isModern ? 219 : 213, isModern ? 254 : 225);
        doc.setLineWidth(0.25);
        doc.line(margin, y, margin + contentWidth, y);
        y += isCompact ? 3.3 : 4.1;
      };

      // 2. Summary
      if (resumeData.summary) {
        drawSectionHeader(isUkPublic ? 'PERSONAL PROFILE & SUMMARY' : 'PROFESSIONAL SUMMARY');
        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(bodySize);
        doc.setTextColor(30, 41, 59);
        const summaryLines = doc.splitTextToSize(resumeData.summary, contentWidth);
        for (const line of summaryLines) {
          ensureSpace(bodyLineSpacing);
          doc.text(line, margin, y);
          y += bodyLineSpacing;
        }
        y += isCompact ? 2.2 : 3.2;
      }

      // 3. Skills
      const hasSkills =
        resumeData.skills?.technical?.length ||
        resumeData.skills?.toolsAndFrameworks?.length ||
        resumeData.skills?.soft?.length ||
        resumeData.skills?.certifications?.length;

      if (hasSkills) {
        drawSectionHeader(isUkPublic ? 'KEY COMPETENCIES & SKILLS' : 'CORE COMPETENCIES & SKILLS');
        const renderSkillCategory = (label: string, items?: string[]) => {
          if (!items || items.length === 0) return;
          const fullText = `${label}: ${items.join(', ')}`;
          const lines = doc.splitTextToSize(fullText, contentWidth);
          for (let i = 0; i < lines.length; i++) {
            ensureSpace(bodyLineSpacing);
            if (i === 0) {
              doc.setFont(fontFamily, 'bold');
              doc.setFontSize(bodySize);
              doc.setTextColor(15, 23, 42);
              doc.text(`${label}: `, margin, y);
              const labelWidth = doc.getTextWidth(`${label}: `);
              doc.setFont(fontFamily, 'normal');
              doc.setTextColor(51, 65, 85);
              doc.text(lines[0].substring(label.length + 2), margin + labelWidth, y);
            } else {
              doc.setFont(fontFamily, 'normal');
              doc.setTextColor(51, 65, 85);
              doc.text(lines[i], margin, y);
            }
            y += bodyLineSpacing;
          }
        };

        renderSkillCategory('Technical Skills', resumeData.skills?.technical);
        renderSkillCategory('Tools & Frameworks', resumeData.skills?.toolsAndFrameworks);
        renderSkillCategory('Domain & Leadership', resumeData.skills?.soft);
        renderSkillCategory('Certifications', resumeData.skills?.certifications);
        y += isCompact ? 2.2 : 3.2;
      }

      // 4. Experience
      if (resumeData.experience?.length > 0) {
        drawSectionHeader(isUkPublic ? 'EMPLOYMENT HISTORY' : 'PROFESSIONAL EXPERIENCE');
        for (const exp of resumeData.experience) {
          ensureSpace(12);
          doc.setFont(fontFamily, 'bold');
          doc.setFontSize(subheadSize);
          doc.setTextColor(15, 23, 42);
          const roleText = exp.role || '';
          doc.text(roleText, margin, y);
          const roleWidth = doc.getTextWidth(roleText);

          doc.setFont(fontFamily, 'normal');
          doc.setTextColor(71, 85, 105);
          doc.text(` — ${exp.company || ''}`, margin + roleWidth, y);

          const dateStr = `${exp.startDate || ''} - ${exp.endDate || (exp.current ? 'Present' : '')}`;
          doc.setFont(fontFamily, 'bold');
          doc.setFontSize(bodySize);
          doc.setTextColor(51, 65, 85);
          doc.text(dateStr, margin + contentWidth, y, { align: 'right' });
          y += isCompact ? 3.2 : 3.7;

          if (exp.location) {
            doc.setFont(fontFamily, 'italic');
            doc.setFontSize(bodySize - 0.5);
            doc.setTextColor(100, 116, 139);
            doc.text(exp.location, margin, y);
            y += isCompact ? 2.8 : 3.3;
          }

          for (const bullet of exp.achievements || []) {
            const bulletLines = doc.splitTextToSize(bullet, contentWidth - 5);
            ensureSpace(bulletLines.length * bodyLineSpacing);
            doc.setFont(fontFamily, 'bold');
            doc.setFontSize(bodySize);
            doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
            doc.text('•', margin + 1.2, y);
            doc.setFont(fontFamily, 'normal');
            doc.setTextColor(30, 41, 59);
            for (const bLine of bulletLines) {
              doc.text(bLine, margin + 4.5, y);
              y += bodyLineSpacing;
            }
          }
          y += isCompact ? 1.8 : 2.6;
        }
      }

      // 5. Projects
      if (resumeData.projects?.length > 0) {
        drawSectionHeader('SELECTED PROJECTS');
        for (const proj of resumeData.projects) {
          ensureSpace(10);
          doc.setFont(fontFamily, 'bold');
          doc.setFontSize(subheadSize);
          doc.setTextColor(15, 23, 42);
          doc.text(proj.name, margin, y);
          if (proj.technologies?.length) {
            doc.setFont(fontFamily, 'normal');
            doc.setFontSize(bodySize - 0.5);
            doc.setTextColor(71, 85, 105);
            doc.text(` [${proj.technologies.join(', ')}]`, margin + doc.getTextWidth(proj.name), y);
          }
          y += isCompact ? 3.1 : 3.6;

          if (proj.description) {
            doc.setFont(fontFamily, 'normal');
            doc.setFontSize(bodySize);
            doc.setTextColor(51, 65, 85);
            const projLines = doc.splitTextToSize(proj.description, contentWidth);
            for (const pLine of projLines) {
              ensureSpace(bodyLineSpacing);
              doc.text(pLine, margin, y);
              y += bodyLineSpacing;
            }
          }
          y += isCompact ? 1.6 : 2.3;
        }
      }

      // 6. Education
      if (resumeData.education?.length > 0) {
        drawSectionHeader('EDUCATION & QUALIFICATIONS');
        for (const edu of resumeData.education) {
          ensureSpace(6);
          doc.setFont(fontFamily, 'bold');
          doc.setFontSize(subheadSize);
          doc.setTextColor(15, 23, 42);
          const eduLeft = `${edu.degree}${edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}`;
          doc.text(eduLeft, margin, y);
          doc.setFont(fontFamily, 'normal');
          doc.setTextColor(71, 85, 105);
          const instText = `, ${edu.institution}${edu.gpa ? ` (GPA: ${edu.gpa})` : ''}`;
          doc.text(instText, margin + doc.getTextWidth(eduLeft), y);

          const eduDates = `${edu.startDate || ''} - ${edu.endDate || ''}`;
          doc.setFont(fontFamily, 'bold');
          doc.setFontSize(bodySize);
          doc.setTextColor(51, 65, 85);
          doc.text(eduDates, margin + contentWidth, y, { align: 'right' });
          y += isCompact ? 3.3 : 4.0;
        }
      }

      const totalPages = doc.getNumberOfPages();
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);
        drawCornerAccents(doc, pageWidth, pageHeight);
        if (totalPages > 1) {
          doc.setFont(fontFamily, 'normal');
          doc.setFontSize(7.5);
          doc.setTextColor(148, 163, 184);
          doc.text(`Page ${p} of ${totalPages}`, pageWidth / 2, pageHeight - 6, { align: 'center' });
        }
      }

      const safeName = (resumeData.contact?.fullName || 'Candidate').replace(/\s+/g, '_');
      const safeCompany = companyName ? companyName.replace(/\s+/g, '_') : 'Tailored';
      doc.save(`${safeName}_Resume_${activeTemplate}_${safeCompany}.pdf`);
      toast.success('ATS Resume PDF downloaded.');
    } catch (err) {
      if (import.meta.env.DEV) console.error('Vector PDF generation error:', err);
      const msg = 'Failed to generate ATS PDF. Please try again.';
      setExportError(msg);
      toast.error(msg);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleDownloadDocx = async () => {
    setIsGeneratingDocx(true);
    setExportError(null);
    try {
      await exportResumeToDocx(resumeData, activeTemplate, companyName);
      toast.success('Word (.docx) CV downloaded.');
    } catch (err) {
      if (import.meta.env.DEV) console.error('DOCX export error:', err);
      const msg = 'Failed to generate Word (.docx) file. Please try again.';
      setExportError(msg);
      toast.error(msg);
    } finally {
      setIsGeneratingDocx(false);
    }
  };

  const getPlainText = () => {
    const contact = resumeData.contact || {};
    let text = `${contact.fullName || ''}\n`;
    text += `${[contact.location, contact.phone, contact.email, contact.linkedin, contact.portfolio, contact.github].filter(Boolean).join(' | ')}\n\n`;
    if (resumeData.summary) text += `PROFESSIONAL SUMMARY\n${resumeData.summary}\n\n`;
    if (resumeData.skills) {
      text += `CORE COMPETENCIES & SKILLS\n`;
      if (resumeData.skills.technical?.length) text += `Technical Skills: ${resumeData.skills.technical.join(', ')}\n`;
      if (resumeData.skills.toolsAndFrameworks?.length) text += `Tools & Frameworks: ${resumeData.skills.toolsAndFrameworks.join(', ')}\n`;
      if (resumeData.skills.soft?.length) text += `Domain & Leadership: ${resumeData.skills.soft.join(', ')}\n`;
      if (resumeData.skills.certifications?.length) text += `Certifications: ${resumeData.skills.certifications.join(', ')}\n`;
      text += `\n`;
    }
    if (resumeData.experience?.length) {
      text += `PROFESSIONAL EXPERIENCE\n`;
      resumeData.experience.forEach((exp) => {
        text += `${exp.role} - ${exp.company} (${exp.startDate} - ${exp.endDate || (exp.current ? 'Present' : '')})\n`;
        if (exp.location) text += `${exp.location}\n`;
        exp.achievements?.forEach((ach) => (text += `• ${ach}\n`));
        text += `\n`;
      });
    }
    if (resumeData.education?.length) {
      text += `EDUCATION\n`;
      resumeData.education.forEach((edu) => {
        text += `${edu.degree} in ${edu.fieldOfStudy} - ${edu.institution} (${edu.startDate} - ${edu.endDate})\n`;
      });
      text += `\n`;
    }
    return text;
  };

  const handleCopyText = () => {
    navigator.clipboard
      .writeText(getPlainText())
      .then(() => {
        setCopiedText(true);
        toast.success('Resume text copied to clipboard.');
        setTimeout(() => setCopiedText(false), 2500);
      })
      .catch(() => {
        toast.error('Could not copy resume text to clipboard.');
      });
  };

  // Template visual styles
  const isModern = activeTemplate === 'modern';
  const isCompact = activeTemplate === 'compact';
  const isUkPublic = activeTemplate === 'uk_public';

  const headingClass = isModern
    ? 'text-[11px] font-bold uppercase tracking-wider text-blue-700 border-b border-blue-200 pb-0.5 mb-1.5'
    : isUkPublic
    ? 'text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b-2 border-slate-800 pb-0.5 mb-2'
    : 'text-[11px] font-bold uppercase tracking-wider text-slate-950 border-b border-slate-300 pb-0.5 mb-1.5';

  return (
    <div className="space-y-4">
      {/* Template Picker & Export Action Bar */}
      <div className="bg-white border border-slate-200/80 p-3.5 sm:p-4 rounded-2xl space-y-3.5">
        {/* Top Row: 4 ATS Template Selector */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 shrink-0">
            <LayoutTemplate className="w-4 h-4 text-blue-600 shrink-0" />
            <span>ATS Template</span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {TEMPLATE_OPTIONS.map((tpl) => {
              const active = activeTemplate === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl.id)}
                  title={tpl.hint}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0B1120] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tpl.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Row: Inline Edit + Copy + Print + DOCX + PDF */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            {onUpdateResume && (
              <button
                type="button"
                id="btn-toggle-inline-cv-edit"
                onClick={() => setIsEditingInline((prev) => !prev)}
                className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isEditingInline
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{isEditingInline ? 'Done Editing' : 'Edit CV Inline'}</span>
              </button>
            )}

            <button
              id="btn-copy-resume-text"
              type="button"
              onClick={handleCopyText}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedText ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
              <span>{copiedText ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              id="btn-print-resume"
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex min-h-[42px] items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-slate-500" />
              <span>Print</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <button
              id="btn-download-docx"
              type="button"
              onClick={handleDownloadDocx}
              disabled={isGeneratingDocx}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4 text-blue-300 shrink-0" />
              <span>{isGeneratingDocx ? 'Exporting...' : 'Download DOCX'}</span>
            </button>

            <button
              id="btn-download-pdf"
              type="button"
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{isGeneratingPdf ? 'Building PDF...' : 'Download PDF'}</span>
            </button>
          </div>
        </div>

        {exportError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{exportError}</span>
          </div>
        )}
      </div>

      {/* Rendered ATS Resume Sheet (Live Inline Editable when Edit Mode Active) */}
      <div className="bg-slate-200/60 p-2 sm:p-6 rounded-2xl border border-slate-200 overflow-x-auto">
        <div
          ref={resumeRef}
          id="ats-resume-document"
          className={`relative bg-white text-slate-900 w-full max-w-[780px] mx-auto rounded shadow-lg text-xs selection:bg-blue-100 ${
            isCompact ? 'p-4 sm:p-7 leading-snug' : 'p-6 sm:p-10 leading-normal'
          }`}
          style={{
            color: '#0f172a',
            fontFamily: isUkPublic
              ? 'Georgia, "Times New Roman", serif'
              : 'Arial, Helvetica, sans-serif'
          }}
        >
          {/* Corner accents for Executive & Modern */}
          {!isCompact && !isUkPublic && (
            <>
              <div className={`corner-accent absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 pointer-events-none ${isModern ? 'border-blue-600' : 'border-slate-900'}`} />
              <div className={`corner-accent absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 pointer-events-none ${isModern ? 'border-blue-600' : 'border-slate-900'}`} />
              <div className={`corner-accent absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 pointer-events-none ${isModern ? 'border-blue-600' : 'border-slate-900'}`} />
              <div className={`corner-accent absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 pointer-events-none ${isModern ? 'border-blue-600' : 'border-slate-900'}`} />
            </>
          )}

          {/* Header / Contact Info */}
          <div
            className={`border-b-2 ${
              isModern ? 'border-blue-600 text-left' : isUkPublic ? 'border-slate-800 text-left' : 'border-slate-900 text-center'
            } ${isCompact ? 'pb-2 mb-3' : 'pb-3.5 mb-4'}`}
          >
            <h1
              className={`font-black uppercase tracking-tight mb-0.5 ${
                isCompact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
              } ${isModern ? 'text-blue-700' : 'text-slate-950'}`}
            >
              {resumeData?.contact?.fullName || 'Candidate Name'}
            </h1>
            <div
              className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-700 font-medium ${
                isModern || isUkPublic ? 'justify-start' : 'justify-center'
              }`}
            >
              {resumeData?.contact?.location && <span>{resumeData.contact.location}</span>}
              {resumeData?.contact?.phone && <span>• {resumeData.contact.phone}</span>}
              {resumeData?.contact?.email && <span>• {resumeData.contact.email}</span>}
            </div>
            {(resumeData?.contact?.linkedin || resumeData?.contact?.portfolio || resumeData?.contact?.github) && (
              <div
                className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] text-slate-600 mt-0.5 ${
                  isModern || isUkPublic ? 'justify-start' : 'justify-center'
                }`}
              >
                {resumeData?.contact?.linkedin && <span>LinkedIn: {resumeData.contact.linkedin}</span>}
                {resumeData?.contact?.portfolio && <span>• Portfolio: {resumeData.contact.portfolio}</span>}
                {resumeData?.contact?.github && <span>• GitHub: {resumeData.contact.github}</span>}
              </div>
            )}
          </div>

          {/* Professional Summary */}
          {(resumeData.summary || isEditingInline) && (
            <div className={isCompact ? 'mb-2.5' : 'mb-4'}>
              <h2 className={headingClass}>
                {isUkPublic ? 'PERSONAL PROFILE & SUMMARY' : 'PROFESSIONAL SUMMARY'}
              </h2>
              {isEditingInline ? (
                <textarea
                  rows={3}
                  value={resumeData.summary || ''}
                  onChange={(e) => updateSummary(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-blue-300 bg-blue-50/30 text-sm sm:text-xs text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              ) : (
                <p className="text-[11px] text-slate-800 text-justify">{resumeData.summary}</p>
              )}
            </div>
          )}

          {/* Core Competencies & Skills */}
          {resumeData.skills && (
            <div className={isCompact ? 'mb-2.5' : 'mb-4'}>
              <h2 className={headingClass}>
                {isUkPublic ? 'KEY COMPETENCIES & SKILLS' : 'CORE COMPETENCIES & SKILLS'}
              </h2>
              {isEditingInline ? (
                <div className="space-y-2 text-xs">
                  <div>
                    <label className="font-bold text-slate-800 block mb-0.5">Technical Skills (comma-separated)</label>
                    <input
                      type="text"
                      value={(resumeData.skills.technical || []).join(', ')}
                      onChange={(e) => updateSkillsList('technical', e.target.value)}
                      className="w-full p-2 rounded-lg border border-blue-300 bg-blue-50/30 text-sm sm:text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-800 block mb-0.5">Tools &amp; Frameworks</label>
                    <input
                      type="text"
                      value={(resumeData.skills.toolsAndFrameworks || []).join(', ')}
                      onChange={(e) => updateSkillsList('toolsAndFrameworks', e.target.value)}
                      className="w-full p-2 rounded-lg border border-blue-300 bg-blue-50/30 text-sm sm:text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-800 block mb-0.5">Domain &amp; Leadership</label>
                    <input
                      type="text"
                      value={(resumeData.skills.soft || []).join(', ')}
                      onChange={(e) => updateSkillsList('soft', e.target.value)}
                      className="w-full p-2 rounded-lg border border-blue-300 bg-blue-50/30 text-sm sm:text-xs text-slate-900"
                    />
                  </div>
                </div>
              ) : (
                <div className={`text-[11px] text-slate-800 ${isCompact ? 'space-y-0.5' : 'space-y-1'}`}>
                  {resumeData.skills.technical?.length > 0 && (
                    <div>
                      <span className="font-bold text-slate-900">Technical Skills: </span>
                      {resumeData.skills.technical.join(', ')}
                    </div>
                  )}
                  {resumeData.skills.toolsAndFrameworks?.length > 0 && (
                    <div>
                      <span className="font-bold text-slate-900">Tools &amp; Frameworks: </span>
                      {resumeData.skills.toolsAndFrameworks.join(', ')}
                    </div>
                  )}
                  {resumeData.skills.soft?.length > 0 && (
                    <div>
                      <span className="font-bold text-slate-900">Domain &amp; Leadership: </span>
                      {resumeData.skills.soft.join(', ')}
                    </div>
                  )}
                  {resumeData.skills.certifications?.length > 0 && (
                    <div>
                      <span className="font-bold text-slate-900">Certifications: </span>
                      {resumeData.skills.certifications.join(', ')}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Professional Experience */}
          {resumeData.experience?.length > 0 && (
            <div className={isCompact ? 'mb-2.5' : 'mb-4'}>
              <h2 className={`${headingClass} flex items-center justify-between`}>
                <span>{isUkPublic ? 'EMPLOYMENT HISTORY' : 'PROFESSIONAL EXPERIENCE'}</span>
                <span className="text-[10px] font-semibold text-slate-600 normal-case font-mono tabular-nums">
                  {resumeData.totalYearsOfExperience || calculateTotalYearsOfExperience(resumeData.experience).text} verified
                </span>
              </h2>

              <div className={isCompact ? 'space-y-2' : 'space-y-3.5'}>
                {resumeData.experience.map((exp, idx) => (
                  <div key={exp.id || idx} className={isEditingInline ? 'p-2.5 rounded-lg border border-blue-200 bg-blue-50/20 space-y-2' : ''}>
                    {isEditingInline ? (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={exp.role}
                            onChange={(e) => updateExperienceField(idx, 'role', e.target.value)}
                            placeholder="Job Title"
                            className="p-1.5 rounded border border-blue-300 bg-white font-bold text-slate-900 text-xs"
                          />
                          <input
                            type="text"
                            value={exp.company}
                            onChange={(e) => updateExperienceField(idx, 'company', e.target.value)}
                            placeholder="Company"
                            className="p-1.5 rounded border border-blue-300 bg-white text-slate-800 text-xs"
                          />
                          <input
                            type="text"
                            value={exp.startDate}
                            onChange={(e) => updateExperienceField(idx, 'startDate', e.target.value)}
                            placeholder="Start Date"
                            className="p-1.5 rounded border border-blue-300 bg-white text-slate-700 text-xs"
                          />
                          <input
                            type="text"
                            value={exp.endDate}
                            onChange={(e) => updateExperienceField(idx, 'endDate', e.target.value)}
                            placeholder="End Date / Present"
                            className="p-1.5 rounded border border-blue-300 bg-white text-slate-700 text-xs"
                          />
                        </div>
                        <div className="space-y-1.5">
                          {(exp.achievements || []).map((bullet, bIdx) => (
                            <div key={bIdx} className="flex items-start gap-1.5">
                              <textarea
                                rows={2}
                                value={bullet}
                                onChange={(e) => updateAchievement(idx, bIdx, e.target.value)}
                                className="flex-1 p-1.5 rounded border border-blue-200 bg-white text-xs text-slate-800"
                              />
                              <button
                                type="button"
                                onClick={() => removeAchievement(idx, bIdx)}
                                className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                aria-label="Remove bullet"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => addAchievement(idx)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add achievement bullet</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex justify-between items-baseline font-bold text-slate-900 text-[11.5px]">
                          <span>
                            {exp.role}{' '}
                            <span className="font-normal text-slate-700">— {exp.company}</span>
                          </span>
                          <span className="text-slate-700 font-semibold whitespace-nowrap ml-2 text-[10.5px]">
                            {exp.startDate} - {exp.endDate || (exp.current ? 'Present' : '')}
                          </span>
                        </div>
                        {exp.location && (
                          <div className="text-[10px] text-slate-500 italic mb-1">{exp.location}</div>
                        )}
                        <ul className={`list-disc list-inside text-[11px] text-slate-800 pl-1 ${isCompact ? 'space-y-0.5' : 'space-y-1'}`}>
                          {exp.achievements?.map((bullet, bIdx) => (
                            <li key={bIdx} className="leading-normal">
                              <span className="-ml-1">{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Key Projects */}
          {resumeData.projects && resumeData.projects.length > 0 && (
            <div className={isCompact ? 'mb-2.5' : 'mb-4'}>
              <h2 className={headingClass}>SELECTED PROJECTS</h2>
              <div className={isCompact ? 'space-y-1.5' : 'space-y-2.5'}>
                {resumeData.projects.map((proj, pIdx) => (
                  <div key={proj.id || pIdx} className="text-[11px]">
                    <div className="flex justify-between items-baseline font-bold text-slate-900">
                      <span>{proj.name}</span>
                      {proj.technologies && proj.technologies.length > 0 && (
                        <span className="font-medium text-slate-600 text-[10px]">
                          [{proj.technologies.join(', ')}]
                        </span>
                      )}
                    </div>
                    <p className="text-slate-800 text-[11px] mt-0.5">{proj.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Education */}
          {resumeData.education?.length > 0 && (
            <div className="mb-1">
              <h2 className={headingClass}>EDUCATION &amp; QUALIFICATIONS</h2>
              <div className="space-y-1.5">
                {resumeData.education.map((edu, eIdx) => (
                  <div key={edu.id || eIdx} className="flex justify-between items-baseline text-[11px]">
                    <div>
                      <span className="font-bold text-slate-900">
                        {edu.degree}
                        {edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}
                      </span>
                      <span className="text-slate-700">, {edu.institution}</span>
                      {edu.gpa && <span className="text-slate-600 text-[10px]"> (GPA: {edu.gpa})</span>}
                    </div>
                    <span className="text-slate-700 font-semibold whitespace-nowrap ml-2 text-[10.5px]">
                      {edu.startDate} - {edu.endDate}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
