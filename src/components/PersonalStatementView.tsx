import React, { useState } from 'react';
import { Copy, Check, Download, Pencil, FileText } from 'lucide-react';
import jsPDF from 'jspdf';
import { ContactInfo } from '../types';
import { exportTextDocumentToDocx } from '../utils/docxExporter';
import { useToast } from '../context/ToastContext';

interface PersonalStatementViewProps {
  personalStatementText: string;
  companyName?: string;
  jobTitle?: string;
  candidateName?: string;
  contact?: ContactInfo;
  onUpdateText: (newText: string) => void;
}

export const PersonalStatementView: React.FC<PersonalStatementViewProps> = ({
  personalStatementText,
  companyName = '',
  jobTitle = 'Target Role',
  candidateName = 'Candidate',
  contact,
  onUpdateText
}) => {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isExportingDocx, setIsExportingDocx] = useState(false);

  const isInvalidCompany =
    !companyName ||
    ['target company', 'hiring company', 'n/a', 'unknown'].includes(companyName.trim().toLowerCase());
  const displayCompanyName = isInvalidCompany ? '' : companyName.trim();

  const sanitizedText = (personalStatementText || '').replace(
    /Target Company/gi,
    displayCompanyName || 'the organization'
  );

  const getFormattedStatementText = () => {
    const body = sanitizedText.trim();
    if (!contact) return body;

    const hasPhone = contact.phone && body.toLowerCase().includes(contact.phone.toLowerCase());
    const hasAddress = contact.address && body.toLowerCase().includes(contact.address.toLowerCase());

    if (hasPhone || hasAddress) {
      return body;
    }

    const headerLines: string[] = [];
    if (contact.fullName) headerLines.push(contact.fullName);
    if (contact.address) headerLines.push(contact.address);

    const locationParts = [contact.postCode, contact.location, contact.country].filter(Boolean);
    if (locationParts.length > 0) headerLines.push(locationParts.join(', '));

    const contactParts = [];
    if (contact.phone) contactParts.push(`Phone: ${contact.phone}`);
    if (contact.email) contactParts.push(`Email: ${contact.email}`);
    if (contactParts.length > 0) headerLines.push(contactParts.join(' | '));

    if (headerLines.length === 0) return body;

    if (contact.fullName && body.startsWith(contact.fullName)) {
      return body;
    }

    return `${headerLines.join('\n')}\n\n${body}`;
  };

  const finalFormattedStatement = getFormattedStatementText();

  const handleCopy = () => {
    navigator.clipboard
      .writeText(finalFormattedStatement)
      .then(() => {
        setCopied(true);
        toast.success('STAR Personal Statement copied to clipboard.');
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        toast.error('Could not copy personal statement.');
      });
  };

  const handleDownloadPdf = () => {
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(10);

      const margin = 20;
      const pageWidth = doc.internal.pageSize.getWidth() - margin * 2;
      const pageHeight = doc.internal.pageSize.getHeight();
      const maxLineY = pageHeight - margin;

      const lines = doc.splitTextToSize(finalFormattedStatement, pageWidth);
      let y = 20;

      lines.forEach((line: string) => {
        if (y > maxLineY) {
          doc.addPage();
          y = 20;
        }
        if (line.match(/^(Criterion|Essential Skill|Requirement|STATEMENT|STAR|S -|T -|A -|R -|[A-Z\s]{4,}:)/i)) {
          doc.setFont('Helvetica', 'bold');
        } else {
          doc.setFont('Helvetica', 'normal');
        }
        doc.text(line, margin, y);
        y += 5.5;
      });

      const safeName = (candidateName || 'Candidate').replace(/\s+/g, '_');
      const safeCompany = displayCompanyName ? displayCompanyName.replace(/\s+/g, '_') : 'Tailored';
      doc.save(`${safeName}_Personal_Statement_${safeCompany}.pdf`);
      toast.success('STAR Personal Statement PDF downloaded.');
    } catch {
      toast.error('Failed to export Personal Statement PDF.');
    }
  };

  const handleDownloadDocx = async () => {
    setIsExportingDocx(true);
    try {
      const safeName = (candidateName || 'Candidate').replace(/\s+/g, '_');
      const safeCompany = displayCompanyName ? displayCompanyName.replace(/\s+/g, '_') : 'Tailored';
      await exportTextDocumentToDocx({
        title: `STAR Supporting Statement — ${jobTitle}`,
        subtitle: displayCompanyName ? `${candidateName} · ${displayCompanyName}` : candidateName,
        bodyText: finalFormattedStatement,
        fileName: `${safeName}_STAR_Statement_${safeCompany}.docx`
      });
      toast.success('STAR Personal Statement Word (.docx) downloaded.');
    } catch {
      toast.error('Failed to export Personal Statement Word (.docx).');
    } finally {
      setIsExportingDocx(false);
    }
  };

  const renderFormattedParagraph = (paragraph: string, idx: number) => {
    const trimmed = paragraph.trim();
    if (!trimmed) return null;

    if (/^(Criterion|Essential Skill|Requirement|Key Competency|1\.|2\.|3\.|4\.|5\.|Section|\#\#)/i.test(trimmed)) {
      return (
        <div key={idx} className="mt-6 mb-3 pt-4 border-t border-slate-200 first:mt-0 first:pt-0 first:border-t-0">
          <h4 className="font-display text-sm sm:text-base font-bold text-slate-950">
            {trimmed.replace(/^[\#\s]+/, '')}
          </h4>
        </div>
      );
    }

    const isSituation = /^(\*?\s*Situation|\(?S\)?\s*[\:-])/i.test(trimmed);
    const isTask = /^(\*?\s*Task|\(?T\)?\s*[\:-])/i.test(trimmed);
    const isAction = /^(\*?\s*Action|\(?A\)?\s*[\:-])/i.test(trimmed);
    const isResult = /^(\*?\s*Result|\(?R\)?\s*[\:-])/i.test(trimmed);

    if (isSituation || isTask || isAction || isResult) {
      let label = 'Situation';
      let labelColor = 'text-sky-700';
      if (isTask) {
        label = 'Task';
        labelColor = 'text-amber-700';
      } else if (isAction) {
        label = 'Action';
        labelColor = 'text-blue-700';
      } else if (isResult) {
        label = 'Result';
        labelColor = 'text-emerald-700';
      }

      return (
        <div key={idx} className="p-3.5 sm:p-4 rounded-xl bg-white border border-slate-200/80 my-2.5 space-y-1">
          <p className={`text-xs font-bold tracking-wide ${labelColor}`}>{label}</p>
          <p className="text-sm text-slate-800 leading-relaxed">{trimmed}</p>
        </div>
      );
    }

    return (
      <p key={idx} className="mb-3 text-slate-800 leading-relaxed text-sm">
        {trimmed}
      </p>
    );
  };

  const paragraphs = finalFormattedStatement.split('\n');

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div className="space-y-1">
          <h3 className="font-display text-lg sm:text-xl font-bold text-slate-950">
            Personal Statement (STAR Method)
          </h3>
          <p className="text-xs sm:text-sm text-slate-500">
            Essential criteria mapped with Situation, Task, Action, and Result evidence.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsEditing(!isEditing)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{isEditing ? 'Done' : 'Edit'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-600" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadDocx}
            disabled={isExportingDocx}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <FileText className="w-4 h-4 text-blue-300" />
            <span>{isExportingDocx ? 'Exporting...' : 'DOCX'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-4 sm:p-8 min-h-[320px]">
        {isEditing ? (
          <textarea
            value={finalFormattedStatement}
            onChange={(e) => onUpdateText(e.target.value)}
            className="w-full h-96 p-4 bg-white border border-blue-300 rounded-xl font-mono text-sm leading-relaxed text-slate-900"
          />
        ) : (
          <div className="max-w-3xl">{paragraphs.map((p, idx) => renderFormattedParagraph(p, idx))}</div>
        )}
      </div>
    </div>
  );
};
