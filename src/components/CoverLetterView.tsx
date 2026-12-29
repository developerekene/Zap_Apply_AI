import React, { useState } from 'react';
import { Copy, Check, Download, Pencil, FileText } from 'lucide-react';
import jsPDF from 'jspdf';
import { ContactInfo } from '../types';
import { exportTextDocumentToDocx } from '../utils/docxExporter';
import { useToast } from '../context/ToastContext';

interface CoverLetterViewProps {
  coverLetterText: string;
  companyName?: string;
  jobTitle?: string;
  candidateName?: string;
  contact?: ContactInfo;
  onUpdateText: (newText: string) => void;
  onRegenerateTone?: (tone: string) => void;
  isGenerating?: boolean;
}

export const CoverLetterView: React.FC<CoverLetterViewProps> = ({
  coverLetterText,
  companyName = '',
  jobTitle = 'Target Position',
  candidateName = 'Candidate',
  contact,
  onUpdateText,
  onRegenerateTone,
  isGenerating = false
}) => {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isExportingDocx, setIsExportingDocx] = useState(false);

  const isInvalidCompany =
    !companyName ||
    ['target company', 'hiring company', 'n/a', 'unknown'].includes(companyName.trim().toLowerCase());
  const displayCompanyName = isInvalidCompany ? '' : companyName.trim();

  const sanitizedBody = (coverLetterText || '').replace(
    /Target Company/gi,
    displayCompanyName || 'your company'
  );

  const getFormattedLetterText = () => {
    const body = sanitizedBody.trim();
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

  const finalFormattedLetter = getFormattedLetterText();

  const handleCopy = () => {
    navigator.clipboard
      .writeText(finalFormattedLetter)
      .then(() => {
        setCopied(true);
        toast.success('Cover letter copied to clipboard.');
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        toast.error('Could not copy cover letter.');
      });
  };

  const handleDownloadPdf = () => {
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(10.5);

      const margin = 20;
      const pageWidth = doc.internal.pageSize.getWidth() - margin * 2;
      const lines = doc.splitTextToSize(finalFormattedLetter, pageWidth);
      doc.text(lines, margin, 25);

      const safeName = (candidateName || 'Candidate').replace(/\s+/g, '_');
      const safeCompany = displayCompanyName ? displayCompanyName.replace(/\s+/g, '_') : 'Tailored';
      doc.save(`${safeName}_Cover_Letter_${safeCompany}.pdf`);
      toast.success('Cover Letter PDF downloaded.');
    } catch {
      toast.error('Failed to export Cover Letter PDF.');
    }
  };

  const handleDownloadDocx = async () => {
    setIsExportingDocx(true);
    try {
      const safeName = (candidateName || 'Candidate').replace(/\s+/g, '_');
      const safeCompany = displayCompanyName ? displayCompanyName.replace(/\s+/g, '_') : 'Tailored';
      await exportTextDocumentToDocx({
        title: `Cover Letter — ${jobTitle}`,
        subtitle: displayCompanyName ? `${candidateName} · Application for ${displayCompanyName}` : candidateName,
        bodyText: finalFormattedLetter,
        fileName: `${safeName}_Cover_Letter_${safeCompany}.docx`
      });
      toast.success('Cover Letter Word (.docx) downloaded.');
    } catch {
      toast.error('Failed to export Cover Letter Word (.docx).');
    } finally {
      setIsExportingDocx(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 space-y-5">
      {/* Header & Responsive Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div className="space-y-1">
          <h3 className="font-display text-lg sm:text-xl font-bold text-slate-950">
            Tailored Cover Letter
          </h3>
          <p className="text-xs sm:text-sm text-slate-500">
            {displayCompanyName ? `Customized for ${displayCompanyName}` : 'Tailored for target role'} · Ready for PDF &amp; Word export
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsEditing(!isEditing)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{isEditing ? 'Done' : 'Edit'}</span>
          </button>

          <button
            id="btn-copy-cover-letter"
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadDocx}
            disabled={isExportingDocx}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <FileText className="w-4 h-4 text-blue-300" />
            <span>{isExportingDocx ? 'Exporting...' : 'DOCX'}</span>
          </button>

          <button
            id="btn-download-cover-letter-pdf"
            type="button"
            onClick={handleDownloadPdf}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* Optional Tone Controls */}
      {onRegenerateTone && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <span className="text-xs font-semibold text-slate-500 whitespace-nowrap shrink-0">Tone:</span>
          {['Executive & Direct', 'Passionate & Technical', 'Concise Bulleted', 'Enthusiastic'].map((tone) => (
            <button
              key={tone}
              type="button"
              onClick={() => onRegenerateTone(tone)}
              disabled={isGenerating}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
            >
              {tone}
            </button>
          ))}
        </div>
      )}

      {/* Letter Document Body */}
      <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 sm:p-8 min-h-[320px]">
        {isEditing ? (
          <textarea
            value={finalFormattedLetter}
            onChange={(e) => onUpdateText(e.target.value)}
            className="w-full h-96 p-4 bg-white border border-blue-300 rounded-xl font-serif text-base sm:text-sm leading-relaxed text-slate-900"
          />
        ) : (
          <div className="whitespace-pre-line font-serif text-sm sm:text-[15px] leading-relaxed text-slate-800 max-w-3xl">
            {finalFormattedLetter}
          </div>
        )}
      </div>
    </div>
  );
};
