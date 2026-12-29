import React, { useState } from 'react';
import {
  FileText,
  Upload,
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  Shield,
  Award,
  Briefcase,
  GraduationCap,
  Code,
  AlertCircle,
  FileCheck,
  RefreshCw,
  ArrowRight,
  Search,
  Lock,
  LogIn,
  X
} from 'lucide-react';
import { ResumeData, ExperienceItem, EducationItem } from '../types';
import { calculateTotalYearsOfExperience } from '../utils/experienceCalculator';
import { useToast } from '../context/ToastContext';

interface MasterProfileEditorProps {
  masterProfile: ResumeData;
  onUpdateMasterProfile: (updated: ResumeData) => void;
  onParseResumeRawText: (payload: {
    rawText?: string;
    fileBase64?: string;
    fileMimeType?: string;
    fileName?: string;
    fileSize?: string;
  }) => Promise<void>;
  isParsing: boolean;
  onResetProfile?: () => void;
  onGoToJobs?: () => void;
  isAuthenticated?: boolean;
  onOpenAuthModal?: (mode?: 'login' | 'signup') => void;
}

const formatFileSize = (bytes?: number): string => {
  if (!bytes) return '';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

export const MasterProfileEditor: React.FC<MasterProfileEditorProps> = ({
  masterProfile,
  onUpdateMasterProfile,
  onParseResumeRawText,
  isParsing,
  onResetProfile,
  onGoToJobs,
  isAuthenticated = false,
  onOpenAuthModal
}) => {
  const toast = useToast();
  const [rawTextModal, setRawTextModal] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [activeSection, setActiveSection] = useState<
    'summary' | 'contact' | 'experience' | 'skills' | 'education'
  >('summary');
  const [isDragging, setIsDragging] = useState(false);
  const [clearedAlert, setClearedAlert] = useState(false);
  const [confirmClearProfile, setConfirmClearProfile] = useState(false);
  const [confirmRemoveCv, setConfirmRemoveCv] = useState(false);

  const expSummary = calculateTotalYearsOfExperience(masterProfile.experience);

  const handlePdfFileUpload = (file: File) => {
    if (!file) return;
    if (!isAuthenticated) {
      toast.error('Please sign in with Google to upload your CV.');
      if (onOpenAuthModal) onOpenAuthModal('login');
      return;
    }
    setClearedAlert(false);
    setRawTextModal(false);

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isDocx =
      file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      file.name.toLowerCase().endsWith('.docx');

    if (isPdf || isDocx) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const result = e.target?.result as string;
        if (result) {
          const base64Data = result.split(',')[1] || result;
          await onParseResumeRawText({
            fileBase64: base64Data,
            fileMimeType: isPdf
              ? 'application/pdf'
              : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            fileName: file.name,
            fileSize: formatFileSize(file.size)
          });
        }
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const text = e.target?.result as string;
        if (text) {
          await onParseResumeRawText({
            rawText: text,
            fileName: file.name,
            fileSize: formatFileSize(file.size)
          });
        }
      };
      reader.readAsText(file);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAuthenticated) {
      toast.error('Please sign in with Google to upload your CV.');
      if (onOpenAuthModal) onOpenAuthModal('login');
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (file) handlePdfFileUpload(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (!isAuthenticated) {
      toast.error('Please sign in with Google to upload your CV.');
      if (onOpenAuthModal) onOpenAuthModal('login');
      return;
    }
    const file = e.dataTransfer.files?.[0];
    if (file) handlePdfFileUpload(file);
  };

  const handleStartParseText = async () => {
    if (!pasteText.trim()) {
      toast.error('Please paste your resume text first.');
      return;
    }
    if (!isAuthenticated) {
      toast.error('Please sign in with Google to parse your CV.');
      if (onOpenAuthModal) onOpenAuthModal('login');
      return;
    }
    setClearedAlert(false);
    await onParseResumeRawText({
      rawText: pasteText,
      fileName: 'Pasted Resume Text',
      fileSize: formatFileSize(new Blob([pasteText]).size)
    });
    setRawTextModal(false);
    setPasteText('');
  };

  const executeClearProfile = () => {
    const cleanEmptyProfile: ResumeData = {
      summary: '',
      strengths: [],
      contact: {
        fullName: '',
        email: '',
        phone: '',
        location: '',
        address: '',
        postCode: '',
        country: '',
        linkedin: '',
        github: '',
        portfolio: ''
      },
      experience: [],
      skills: { technical: [], soft: [], toolsAndFrameworks: [], certifications: [] },
      education: [],
      projects: [],
      attachedCvFileName: undefined,
      attachedCvDate: undefined,
      attachedCvSize: undefined
    };

    onUpdateMasterProfile(cleanEmptyProfile);
    if (onResetProfile) {
      onResetProfile();
    }
    setPasteText('');
    setConfirmClearProfile(false);
    setClearedAlert(true);
  };

  const executeRemoveAttachedCv = () => {
    onUpdateMasterProfile({
      ...masterProfile,
      attachedCvFileName: undefined,
      attachedCvDate: undefined,
      attachedCvSize: undefined
    });
    setConfirmRemoveCv(false);
    setClearedAlert(true);
    toast.success('Attached CV removed from profile.');
  };

  const handleContactChange = (field: keyof typeof masterProfile.contact, value: string) => {
    onUpdateMasterProfile({
      ...masterProfile,
      contact: { ...masterProfile.contact, [field]: value }
    });
  };

  const handleAddExperience = () => {
    const newExp: ExperienceItem = {
      id: `exp-${Date.now()}`,
      company: 'New Company',
      role: 'Software Engineer',
      location: 'City, State',
      startDate: '2023-01',
      endDate: 'Present',
      current: true,
      achievements: ['Achieved 30% metric improvement using tech stack']
    };
    onUpdateMasterProfile({
      ...masterProfile,
      experience: [newExp, ...masterProfile.experience]
    });
    toast.success('Added new work experience entry.');
  };

  const handleUpdateExperience = (id: string, updated: Partial<ExperienceItem>) => {
    const updatedExp = masterProfile.experience.map((item) =>
      item.id === id ? { ...item, ...updated } : item
    );
    onUpdateMasterProfile({ ...masterProfile, experience: updatedExp });
  };

  const handleRemoveExperience = (id: string) => {
    onUpdateMasterProfile({
      ...masterProfile,
      experience: masterProfile.experience.filter((item) => item.id !== id)
    });
    toast.success('Work experience entry removed.');
  };

  const handleAddEducation = () => {
    const newEdu: EducationItem = {
      id: `edu-${Date.now()}`,
      institution: 'University / Institution Name',
      degree: 'Degree / Certificate',
      fieldOfStudy: 'Major / Field of Study',
      startDate: '2020',
      endDate: '2024'
    };
    onUpdateMasterProfile({
      ...masterProfile,
      education: [newEdu, ...(masterProfile.education || [])]
    });
    toast.success('Added new education entry.');
  };

  const handleRemoveEducation = (id: string) => {
    onUpdateMasterProfile({
      ...masterProfile,
      education: (masterProfile.education || []).filter((item) => item.id !== id)
    });
    toast.success('Education entry removed.');
  };

  const inputClasses =
    'w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 focus:outline-none transition-colors';

  const textareaClasses =
    'w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 focus:outline-none leading-relaxed transition-colors';

  return (
    <div className="space-y-6">
      {/* Top Vault Surface */}
      <section className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 lg:p-7 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-600">
              AI Resume Intelligence
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              Master Candidate Profile
            </h1>
            <p className="text-sm text-slate-600">
              Your structured career vault for 1-click ATS resume tailoring and live role matching.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              id="btn-open-parser-modal"
              onClick={() => {
                if (!isAuthenticated && onOpenAuthModal) {
                  toast.error('Please sign in with Google to upload or parse your CV.');
                  onOpenAuthModal('login');
                } else {
                  setRawTextModal(true);
                }
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors shadow-xs whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>Parse New CV / Text</span>
            </button>

            {confirmClearProfile ? (
              <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-xl p-1">
                <button
                  type="button"
                  onClick={executeClearProfile}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  Confirm Wipe
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearProfile(false)}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                id="btn-clear-master-profile"
                onClick={() => setConfirmClearProfile(true)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 border border-slate-200 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
                title="Completely clear all resume information and remove attached CV"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>Clear Profile</span>
              </button>
            )}
          </div>
        </div>

        {/* Auth Gate Banner when user is not logged in */}
        {!isAuthenticated && (
          <div className="bg-[#0B1120] text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-800">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <h2 className="font-display font-bold text-base text-white">
                  Sign In Required to Upload Your CV
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Sign in with your Google account to upload, parse, or paste your CV into your Master Profile.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenAuthModal && onOpenAuthModal('login')}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-colors shrink-0 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>Sign in with Google</span>
            </button>
          </div>
        )}

        {/* Re-Upload Prompt Banner when Profile has been cleared */}
        {clearedAlert && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 text-amber-950 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <h4 className="font-display font-bold text-sm text-amber-950">Profile &amp; CV Cleared</h4>
                <p className="text-xs sm:text-sm text-amber-900/80 leading-relaxed max-w-xl">
                  All resume information and attached CV files have been removed. Upload a new CV (PDF / DOCX) or paste your text below.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
              <label className="flex-1 md:flex-initial min-h-[42px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                <Upload className="w-4 h-4 shrink-0" />
                <span>Upload New CV</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt"
                  disabled={isParsing}
                  onChange={handleFileInputChange}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated && onOpenAuthModal) {
                    toast.error('Please sign in with Google to parse your CV.');
                    onOpenAuthModal('login');
                  } else {
                    setRawTextModal(true);
                  }
                }}
                className="flex-1 md:flex-initial min-h-[42px] px-4 py-2 rounded-xl bg-white hover:bg-amber-100 text-amber-950 font-semibold text-xs sm:text-sm border border-amber-300 transition-colors whitespace-nowrap cursor-pointer"
              >
                Paste Text
              </button>
            </div>
          </div>
        )}

        {/* Attached CV Document Strip */}
        {masterProfile.attachedCvFileName && (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <FileCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <h4 className="font-display font-bold text-sm sm:text-base text-slate-900 truncate">
                  {masterProfile.attachedCvFileName}
                </h4>
                <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2">
                  <span className="text-emerald-700 font-semibold">Attached CV</span>
                  <span aria-hidden="true">·</span>
                  <span>Uploaded {masterProfile.attachedCvDate || 'Recently'}</span>
                  {masterProfile.attachedCvSize && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{masterProfile.attachedCvSize}</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              <label className="flex-1 sm:flex-initial min-h-[42px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-semibold text-xs sm:text-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                <RefreshCw className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>Replace CV</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt"
                  disabled={isParsing}
                  onChange={handleFileInputChange}
                  className="hidden"
                />
              </label>

              {confirmRemoveCv ? (
                <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-xl p-1">
                  <button
                    type="button"
                    onClick={executeRemoveAttachedCv}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveCv(false)}
                    className="min-h-[34px] px-2 py-1 text-xs text-slate-600 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  id="btn-remove-attached-cv"
                  onClick={() => setConfirmRemoveCv(true)}
                  className="flex-1 sm:flex-initial min-h-[42px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs sm:text-sm transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Live Job Search Prompt Strip */}
        {masterProfile.experience && masterProfile.experience.length > 0 && onGoToJobs && (
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Search className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2">
                  <h4 className="font-display font-bold text-sm sm:text-base text-slate-900">
                    Live Job Search Ready
                  </h4>
                  <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700">
                    · {expSummary.formatted}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Explore direct company openings and specialist recruitment agencies matched to your verified experience.
                </p>
              </div>
            </div>

            <button
              type="button"
              id="btn-goto-matching-jobs"
              onClick={onGoToJobs}
              className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm transition-colors inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap cursor-pointer"
            >
              <span>Explore Matching Roles</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        )}

        {/* Drag & Drop CV Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center transition-all ${
            isDragging
              ? 'border-blue-600 bg-blue-50/50'
              : 'border-slate-300 hover:border-blue-400 bg-slate-50/60 hover:bg-slate-50'
          }`}
        >
          <div className="flex flex-col items-center justify-center space-y-3.5 max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center">
              {isParsing ? (
                <Sparkles className="w-6 h-6 animate-spin text-blue-600" />
              ) : (
                <Upload className="w-6 h-6" />
              )}
            </div>

            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-slate-900">
                {isParsing
                  ? 'Analyzing CV Document...'
                  : masterProfile.attachedCvFileName
                  ? 'Upload or Drop a Replacement CV'
                  : 'Upload or Drop Your CV / Resume'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                Supports PDF, DOCX, and TXT files. Every section—contact, work history, verified years, skills, and education—is extracted automatically.
              </p>
            </div>

            <div className="pt-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
              <label className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition-colors cursor-pointer inline-flex items-center justify-center whitespace-nowrap">
                <span>{isParsing ? 'Processing File...' : 'Select CV File'}</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt"
                  disabled={isParsing}
                  onChange={handleFileInputChange}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated && onOpenAuthModal) {
                    toast.error('Please sign in with Google to parse your CV.');
                    onOpenAuthModal('login');
                  } else {
                    setRawTextModal(true);
                  }
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                Paste Resume Text
              </button>
            </div>
          </div>
        </div>

        {/* Extracted Core Strengths */}
        {masterProfile.strengths && masterProfile.strengths.length > 0 && (
          <div className="space-y-3 pt-1">
            <h3 className="text-[11px] uppercase font-semibold tracking-[0.14em] text-slate-500 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-blue-600" />
              <span>Extracted Core Strengths</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {masterProfile.strengths.map((str, idx) => (
                <div
                  key={idx}
                  className="bg-slate-50 border border-slate-200/80 p-3.5 rounded-xl flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="text-xs sm:text-sm text-slate-800 leading-relaxed">{str}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Paste Resume Modal (Mobile Bottom-Sheet / Centered Dialog) */}
      {rawTextModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <h3 className="font-display text-lg font-bold text-slate-950 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-blue-600" />
                <span>Parse Resume Text</span>
              </h3>
              <button
                type="button"
                onClick={() => setRawTextModal(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              Paste your resume text below or upload a document file to automatically populate all profile sections.
            </p>

            <div className="space-y-2.5 flex-1 overflow-y-auto">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700">Raw Resume Text</label>
                <label className="text-xs text-blue-600 hover:underline cursor-pointer inline-flex items-center gap-1.5 font-semibold">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload File (.pdf, .docx, .txt)</span>
                  <input
                    type="file"
                    accept=".pdf,.txt,.doc,.docx"
                    onChange={handleFileInputChange}
                    className="hidden"
                  />
                </label>
              </div>

              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste your full resume text here..."
                className="w-full h-56 sm:h-64 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-base sm:text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 focus:outline-none font-mono"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRawTextModal(false)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                id="btn-confirm-parse-resume"
                onClick={handleStartParseText}
                disabled={isParsing || !pasteText.trim()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isParsing ? 'Parsing Resume...' : 'Parse Resume Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Structured Section Editor */}
      <section className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 lg:p-7 shadow-xs space-y-6">
        {/* Scrollable Section Tabs */}
        <div
          role="tablist"
          className="flex items-center gap-1.5 border-b border-slate-200 pb-3 overflow-x-auto no-scrollbar"
        >
          {[
            { id: 'summary', label: 'Summary', icon: FileText },
            { id: 'contact', label: 'Contact', icon: Shield },
            { id: 'experience', label: `Experience (${masterProfile.experience?.length || 0})`, icon: Briefcase },
            { id: 'skills', label: 'Skills', icon: Code },
            { id: 'education', label: `Education (${masterProfile.education?.length || 0})`, icon: GraduationCap }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveSection(tab.id as any)}
                className={`min-h-[40px] flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Summary Section */}
        {activeSection === 'summary' && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h3 className="font-display text-base font-bold text-slate-900">
                Professional Summary &amp; Bio
              </h3>
              <span className="text-xs text-slate-500">
                Baseline narrative used when tailoring resumes
              </span>
            </div>
            <textarea
              rows={5}
              value={masterProfile.summary || ''}
              onChange={(e) => onUpdateMasterProfile({ ...masterProfile, summary: e.target.value })}
              placeholder="e.g. Senior Software Engineer with 7+ years of experience architecting scalable distributed systems and leading agile engineering teams..."
              className={textareaClasses}
            />
          </div>
        )}

        {/* Contact Section */}
        {activeSection === 'contact' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: 'Full Name', field: 'fullName' as const, type: 'text', placeholder: 'e.g. Jane Doe' },
              { label: 'Email', field: 'email' as const, type: 'email', placeholder: 'e.g. jane.doe@example.com' },
              { label: 'Phone', field: 'phone' as const, type: 'tel', placeholder: 'e.g. +44 7700 900123' },
              { label: 'Street Address', field: 'address' as const, type: 'text', placeholder: 'e.g. 123 Main Street, Apt 4B' },
              { label: 'Post Code / Zip', field: 'postCode' as const, type: 'text', placeholder: 'e.g. SW1A 1AA' },
              { label: 'Country', field: 'country' as const, type: 'text', placeholder: 'e.g. United Kingdom' },
              { label: 'City & Region', field: 'location' as const, type: 'text', placeholder: 'e.g. London, UK' },
              { label: 'LinkedIn URL', field: 'linkedin' as const, type: 'text', placeholder: 'e.g. linkedin.com/in/username' },
              { label: 'Portfolio / Website', field: 'portfolio' as const, type: 'text', placeholder: 'e.g. https://myportfolio.dev' }
            ].map((item) => (
              <div key={item.field} className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">{item.label}</label>
                <input
                  type={item.type}
                  placeholder={item.placeholder}
                  value={masterProfile.contact[item.field] || ''}
                  onChange={(e) => handleContactChange(item.field, e.target.value)}
                  className={inputClasses}
                />
              </div>
            ))}
          </div>
        )}

        {/* Experience Section */}
        {activeSection === 'experience' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Work Experience ({masterProfile.experience?.length || 0})
                </h3>
                {masterProfile.experience?.length > 0 && (
                  <p className="text-xs font-mono tabular-nums font-semibold text-emerald-700">
                    {expSummary.text} verified career history
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleAddExperience}
                className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Add Position</span>
              </button>
            </div>

            {!masterProfile.experience || masterProfile.experience.length === 0 ? (
              <div className="p-8 border-2 border-dashed border-slate-200 rounded-2xl text-center space-y-2 bg-slate-50/50">
                <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">No work experience added yet</p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Upload your CV above or click &ldquo;Add Position&rdquo; to record your career history.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl overflow-hidden">
                {masterProfile.experience.map((exp) => (
                  <div key={exp.id} className="bg-white p-4 sm:p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          Company
                        </label>
                        <input
                          type="text"
                          placeholder="Company"
                          value={exp.company}
                          onChange={(e) => handleUpdateExperience(exp.id, { company: e.target.value })}
                          className={inputClasses}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          Role / Title
                        </label>
                        <input
                          type="text"
                          placeholder="Role / Title"
                          value={exp.role}
                          onChange={(e) => handleUpdateExperience(exp.id, { role: e.target.value })}
                          className={inputClasses}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          Start Date
                        </label>
                        <input
                          type="text"
                          placeholder="YYYY-MM"
                          value={exp.startDate}
                          onChange={(e) => handleUpdateExperience(exp.id, { startDate: e.target.value })}
                          className={`${inputClasses} font-mono`}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          End Date
                        </label>
                        <input
                          type="text"
                          placeholder="Present or YYYY-MM"
                          value={exp.endDate}
                          onChange={(e) => handleUpdateExperience(exp.id, { endDate: e.target.value })}
                          className={`${inputClasses} font-mono`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700">
                        Key Achievements &amp; Impact (one bullet per line)
                      </label>
                      <textarea
                        rows={4}
                        value={exp.achievements?.join('\n') || ''}
                        onChange={(e) =>
                          handleUpdateExperience(exp.id, { achievements: e.target.value.split('\n') })
                        }
                        placeholder="Architected microservices reducing latency by 45%&#10;Led cross-functional team of 8 engineers"
                        className={textareaClasses}
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemoveExperience(exp.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove Position</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Skills Section */}
        {activeSection === 'skills' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {[
              {
                key: 'technical' as const,
                label: 'Technical Skills (comma separated)',
                placeholder: 'e.g. React, TypeScript, Python, Node.js, GraphQL, PostgreSQL'
              },
              {
                key: 'toolsAndFrameworks' as const,
                label: 'Tools & Frameworks (comma separated)',
                placeholder: 'e.g. Docker, Kubernetes, AWS, Git, Tailwind CSS, Next.js'
              },
              {
                key: 'soft' as const,
                label: 'Soft Skills & Leadership (comma separated)',
                placeholder: 'e.g. Cross-Functional Leadership, Mentorship, Agile/Scrum'
              },
              {
                key: 'certifications' as const,
                label: 'Certifications & Credentials (comma separated)',
                placeholder: 'e.g. AWS Certified Solutions Architect, PMP'
              }
            ].map((field) => (
              <div key={field.key} className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">{field.label}</label>
                <textarea
                  rows={4}
                  value={masterProfile.skills?.[field.key]?.join(', ') || ''}
                  onChange={(e) =>
                    onUpdateMasterProfile({
                      ...masterProfile,
                      skills: {
                        ...masterProfile.skills,
                        [field.key]: e.target.value
                          ? e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean)
                          : []
                      }
                    })
                  }
                  placeholder={field.placeholder}
                  className={textareaClasses}
                />
              </div>
            ))}
          </div>
        )}

        {/* Education Section */}
        {activeSection === 'education' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-slate-900">
                Education &amp; Degrees ({masterProfile.education?.length || 0})
              </h3>
              <button
                type="button"
                onClick={handleAddEducation}
                className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Add Degree / Certificate</span>
              </button>
            </div>

            {!masterProfile.education || masterProfile.education.length === 0 ? (
              <div className="p-8 border-2 border-dashed border-slate-200 rounded-2xl text-center space-y-2 bg-slate-50/50">
                <GraduationCap className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">No education entries added yet</p>
                <p className="text-xs text-slate-500">
                  Click &ldquo;Add Degree / Certificate&rdquo; above to record your academic background.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl overflow-hidden">
                {masterProfile.education.map((edu) => (
                  <div key={edu.id} className="bg-white p-4 sm:p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          Institution
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Stanford University"
                          value={edu.institution}
                          onChange={(e) => {
                            const updated = masterProfile.education.map((item) =>
                              item.id === edu.id ? { ...item, institution: e.target.value } : item
                            );
                            onUpdateMasterProfile({ ...masterProfile, education: updated });
                          }}
                          className={inputClasses}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          Degree
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Bachelor of Science"
                          value={edu.degree}
                          onChange={(e) => {
                            const updated = masterProfile.education.map((item) =>
                              item.id === edu.id ? { ...item, degree: e.target.value } : item
                            );
                            onUpdateMasterProfile({ ...masterProfile, education: updated });
                          }}
                          className={inputClasses}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          Field of Study
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Computer Science"
                          value={edu.fieldOfStudy}
                          onChange={(e) => {
                            const updated = masterProfile.education.map((item) =>
                              item.id === edu.id ? { ...item, fieldOfStudy: e.target.value } : item
                            );
                            onUpdateMasterProfile({ ...masterProfile, education: updated });
                          }}
                          className={inputClasses}
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemoveEducation(edu.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove Education</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
