import React, { useState } from 'react';
import { FileText, Upload, Sparkles, Plus, Trash2, CheckCircle2, Edit3, Shield, Award, Briefcase, GraduationCap, Code, AlertCircle, FileCheck, RefreshCw, ArrowRight, Search, Lock, LogIn } from 'lucide-react';
import { ResumeData, ExperienceItem, EducationItem, ProjectItem } from '../types';
import { calculateTotalYearsOfExperience } from '../utils/experienceCalculator';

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
  const [rawTextModal, setRawTextModal] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [activeSection, setActiveSection] = useState<'summary' | 'contact' | 'experience' | 'skills' | 'education'>('summary');
  const [isDragging, setIsDragging] = useState(false);
  const [clearedAlert, setClearedAlert] = useState(false);

  // Check if profile is essentially empty
  const isProfileEmpty =
    !masterProfile.contact?.fullName &&
    !masterProfile.summary &&
    (!masterProfile.experience || masterProfile.experience.length === 0) &&
    (!masterProfile.skills?.technical || masterProfile.skills.technical.length === 0) &&
    !masterProfile.attachedCvFileName;

  // Handle PDF/Image/Doc file upload
  const handlePdfFileUpload = (file: File) => {
    if (!file) return;
    if (!isAuthenticated) {
      if (onOpenAuthModal) onOpenAuthModal('login');
      return;
    }
    setClearedAlert(false);
    setRawTextModal(false);

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);

    if (isPdf || isImage) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const result = e.target?.result as string;
        if (result) {
          // Extract base64 portion
          const base64Data = result.split(',')[1] || result;
          await onParseResumeRawText({
            fileBase64: base64Data,
            fileMimeType: isPdf ? 'application/pdf' : (file.type || 'image/png'),
            fileName: file.name,
            fileSize: formatFileSize(file.size)
          });
        }
      };
      reader.readAsDataURL(file);
    } else {
      // Plain text or doc file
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
      if (onOpenAuthModal) onOpenAuthModal('login');
      return;
    }
    const file = e.dataTransfer.files?.[0];
    if (file) handlePdfFileUpload(file);
  };

  // Handle parse submission from text modal
  const handleStartParseText = async () => {
    if (!pasteText.trim()) return;
    if (!isAuthenticated) {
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

  // Clear all profile data and remove attached CV
  const handleClearProfileClick = () => {
    if (
      confirm(
        'Are you sure you want to completely clear your Master Profile and remove your attached CV? This will delete all resume sections, contact info, experience, skills, education, and remove the attached CV file.'
      )
    ) {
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
      setClearedAlert(true);
    }
  };

  // Remove attached CV only
  const handleRemoveAttachedCv = () => {
    if (confirm('Are you sure you want to remove the attached CV file from your profile?')) {
      onUpdateMasterProfile({
        ...masterProfile,
        attachedCvFileName: undefined,
        attachedCvDate: undefined,
        attachedCvSize: undefined
      });
      setClearedAlert(true);
    }
  };

  // Update contact fields
  const handleContactChange = (field: keyof typeof masterProfile.contact, value: string) => {
    onUpdateMasterProfile({
      ...masterProfile,
      contact: { ...masterProfile.contact, [field]: value }
    });
  };

  // Experience management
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
  };

  const handleUpdateExperience = (id: string, updated: Partial<ExperienceItem>) => {
    const updatedExp = masterProfile.experience.map(item => item.id === id ? { ...item, ...updated } : item);
    onUpdateMasterProfile({ ...masterProfile, experience: updatedExp });
  };

  const handleRemoveExperience = (id: string) => {
    onUpdateMasterProfile({
      ...masterProfile,
      experience: masterProfile.experience.filter(item => item.id !== id)
    });
  };

  // Education management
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
  };

  const handleRemoveEducation = (id: string) => {
    onUpdateMasterProfile({
      ...masterProfile,
      education: (masterProfile.education || []).filter(item => item.id !== id)
    });
  };

  return (
    <div className="space-y-6">
      {/* AI Resume Parser Header & Strengths Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" /> AI Resume Intelligence
            </div>
            <h2 className="text-2xl font-black text-slate-900">Master Candidate Profile</h2>
            <p className="text-sm text-slate-600">
              Your master repository for 1-click tailored resume generation across any job description.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              id="btn-open-parser-modal"
              onClick={() => {
                if (!isAuthenticated && onOpenAuthModal) {
                  onOpenAuthModal('login');
                } else {
                  setRawTextModal(true);
                }
              }}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs transition-all shadow-md shadow-indigo-600/20 shrink-0 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Parse New Resume / Import Text</span>
            </button>
            <button
              type="button"
              id="btn-clear-master-profile"
              onClick={handleClearProfileClick}
              className="flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 text-slate-600 border border-slate-300 font-bold text-xs transition-all shrink-0 cursor-pointer"
              title="Completely clear all resume information and remove attached CV"
            >
              <Trash2 className="w-3.5 h-3.5 text-slate-400 group-hover:text-rose-600" />
              <span>Clear Profile</span>
            </button>
          </div>
        </div>

        {/* Auth Gate Banner when user is not logged in */}
        {!isAuthenticated && (
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md animate-in fade-in">
            <div className="flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shrink-0 shadow-md">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <h4 className="font-extrabold text-sm text-white flex items-center gap-2">
                  Account Sign In Required to Upload CV
                </h4>
                <p className="text-xs text-slate-300">
                  You must be signed in to upload, parse, or paste your CV. Create a free account or log in to build your master candidate profile.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenAuthModal && onOpenAuthModal('login')}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs transition-all shadow-md shrink-0 cursor-pointer flex items-center space-x-1.5 self-stretch sm:self-auto justify-center"
            >
              <LogIn className="w-4 h-4" />
              <span>Log In / Sign Up to Upload CV</span>
            </button>
          </div>
        )}

        {/* Re-Upload Prompt Banner when Profile has been cleared */}
        {clearedAlert && (
          <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 text-amber-950 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm animate-in fade-in duration-200">
            <div className="flex items-start space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="font-extrabold text-sm text-amber-950 flex items-center gap-2">
                  Profile & CV Cleared
                </h4>
                <p className="text-xs text-amber-850 leading-relaxed max-w-xl">
                  All resume information and attached CV files have been wiped from this device. Please <strong>re-upload your CV (PDF / DOCX)</strong> below or paste your resume text to build a fresh candidate profile.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 self-stretch md:self-auto justify-end shrink-0">
              <label className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-md transition-all cursor-pointer flex items-center space-x-1.5">
                <Upload className="w-3.5 h-3.5" />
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
                onClick={() => setRawTextModal(true)}
                className="px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs border border-amber-300 transition-colors cursor-pointer"
              >
                Paste Text
              </button>
            </div>
          </div>
        )}

        {/* Attached CV Document Card */}
        {masterProfile.attachedCvFileName && (
          <div className="bg-gradient-to-r from-indigo-50/90 via-slate-50 to-indigo-50/50 border-2 border-indigo-200/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-center space-x-3.5 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-md shrink-0">
                <FileCheck className="w-6 h-6" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center space-x-2">
                  <h4 className="font-extrabold text-sm text-slate-900 truncate">
                    {masterProfile.attachedCvFileName}
                  </h4>
                  <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0">
                    Attached CV
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Uploaded on {masterProfile.attachedCvDate || 'Recently'}{' '}
                  {masterProfile.attachedCvSize ? `• ${masterProfile.attachedCvSize}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2 self-end sm:self-auto shrink-0">
              <label className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-xs shadow-xs transition-colors cursor-pointer flex items-center space-x-1.5">
                <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
                <span>Replace CV</span>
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
                id="btn-remove-attached-cv"
                onClick={handleRemoveAttachedCv}
                className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs transition-colors flex items-center space-x-1 cursor-pointer"
                title="Remove attached CV document"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove CV</span>
              </button>
            </div>
          </div>
        )}

        {/* Find Matching Jobs Prompt Banner if Profile has Experience / CV */}
        {masterProfile.experience && masterProfile.experience.length > 0 && onGoToJobs && (
          <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-indigo-50 border-2 border-emerald-300/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs animate-in fade-in">
            <div className="flex items-start sm:items-center space-x-3.5">
              <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-md shrink-0">
                <Search className="w-5 h-5 text-white" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center space-x-2">
                  <h4 className="font-extrabold text-sm text-slate-900">
                    Live Job Search for Your CV
                  </h4>
                  <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full uppercase tracking-wider">
                    {calculateTotalYearsOfExperience(masterProfile.experience).formatted}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Search live openings matching your verified experience & job title with direct application links on LinkedIn, Indeed, Reed, and Google Jobs.
                </p>
              </div>
            </div>

            <button
              type="button"
              id="btn-goto-matching-jobs"
              onClick={onGoToJobs}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md shadow-emerald-600/20 transition-all flex items-center space-x-2 shrink-0 cursor-pointer self-stretch sm:self-auto justify-center"
            >
              <span>Explore Matching Roles & Apply</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Drag & Drop PDF Resume Import Dropzone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50/50 scale-[1.01]'
              : 'border-slate-300 hover:border-indigo-400 bg-slate-50/50 hover:bg-slate-50'
          }`}
        >
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center shadow-xs">
              {isParsing ? (
                <Sparkles className="w-6 h-6 animate-spin text-indigo-600" />
              ) : (
                <Upload className="w-6 h-6" />
              )}
            </div>

            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900">
                {isParsing
                  ? 'Analyzing CV PDF with Gemini AI...'
                  : masterProfile.attachedCvFileName
                  ? 'Upload or Drag & Drop to Update CV File'
                  : 'Upload or Drag & Drop Your CV / Resume (PDF, DOCX)'}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {masterProfile.attachedCvFileName
                  ? 'Upload a replacement CV to re-extract your contact info, work history, skills, and education.'
                  : 'Upload your CV in PDF format (or .docx / .txt). Gemini AI will automatically parse all sections into your Master Profile.'}
              </p>
            </div>

            <div className="pt-1 flex items-center space-x-3">
              <label className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs transition-colors shadow-sm cursor-pointer">
                <span>{isParsing ? 'Processing File...' : 'Select PDF Resume File'}</span>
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
                onClick={() => setRawTextModal(true)}
                className="px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition-colors"
              >
                Or Paste Resume Text
              </button>
            </div>
          </div>
        </div>

        {/* Candidate Strengths Highlight Cards */}
        {masterProfile.strengths && masterProfile.strengths.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-xs uppercase font-bold tracking-wider text-indigo-700 flex items-center gap-1.5">
              <Award className="w-4 h-4" /> Extracted Candidate Core Strengths
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {masterProfile.strengths.map((str, idx) => (
                <div key={idx} className="bg-slate-50 border border-slate-200 p-3 rounded-xl flex items-start space-x-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="text-xs text-slate-800 font-medium leading-relaxed">{str}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Parse Modal Popup */}
      {rawTextModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-600" /> Parse Resume with AI
              </h3>
              <button onClick={() => setRawTextModal(false)} className="text-slate-400 hover:text-slate-700 text-sm font-bold">✕</button>
            </div>

            <p className="text-xs text-slate-600">
              Paste your raw resume text or upload a plain text file. Gemini AI will automatically extract work experience, education, skills, and contact details into structured master sections.
            </p>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">Resume Text:</label>
                <label className="text-xs text-indigo-600 hover:underline cursor-pointer flex items-center gap-1 font-semibold">
                  <Upload className="w-3.5 h-3.5" /> Upload Resume (.pdf, .docx, .txt)
                  <input type="file" accept=".pdf,.txt,.doc,.docx" onChange={handleFileInputChange} className="hidden" />
                </label>
              </div>

              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste full resume text here..."
                className="w-full h-64 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none font-mono"
              />
            </div>

            <div className="flex justify-end space-x-3 pt-2">
              <button
                onClick={() => setRawTextModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300"
              >
                Cancel
              </button>
              <button
                id="btn-confirm-parse-resume"
                onClick={handleStartParseText}
                disabled={isParsing || !pasteText.trim()}
                className="px-5 py-2 rounded-xl text-xs font-extrabold bg-indigo-600 text-white hover:bg-indigo-700 transition-all shadow-md disabled:opacity-50"
              >
                {isParsing ? 'Parsing with Gemini AI...' : 'Parse Resume Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Editor Main Content & Sub-tabs */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
        {/* Section Tabs */}
        <div className="flex space-x-2 border-b border-slate-200 pb-3 overflow-x-auto">
          {[
            { id: 'summary', label: 'Summary & Bio', icon: FileText },
            { id: 'contact', label: 'Contact Info', icon: Shield },
            { id: 'experience', label: 'Experience', icon: Briefcase },
            { id: 'skills', label: 'Skills & Tech', icon: Code },
            { id: 'education', label: 'Education', icon: GraduationCap }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSection(tab.id as any)}
                className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                  isActive ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Section Content */}
        {activeSection === 'summary' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-900">Master Professional Summary & Bio</h3>
              <span className="text-xs text-slate-500 font-medium">Used as the core profile baseline for tailoring</span>
            </div>
            <textarea
              value={masterProfile.summary || ''}
              onChange={(e) => onUpdateMasterProfile({ ...masterProfile, summary: e.target.value })}
              placeholder="e.g. Senior Software Engineer with 7+ years of experience architecting scalable distributed systems and leading agile engineering teams..."
              className="w-full h-36 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none leading-relaxed placeholder:text-slate-400"
            />
          </div>
        )}

        {activeSection === 'contact' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
              <input
                type="text"
                placeholder="e.g. Jane Doe"
                value={masterProfile.contact.fullName || ''}
                onChange={(e) => handleContactChange('fullName', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
              <input
                type="email"
                placeholder="e.g. jane.doe@example.com"
                value={masterProfile.contact.email || ''}
                onChange={(e) => handleContactChange('email', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
              <input
                type="text"
                placeholder="e.g. +1 (555) 019-2834"
                value={masterProfile.contact.phone || ''}
                onChange={(e) => handleContactChange('phone', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Street Address</label>
              <input
                type="text"
                placeholder="e.g. 123 Main Street, Apt 4B"
                value={masterProfile.contact.address || ''}
                onChange={(e) => handleContactChange('address', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Post Code / Zip</label>
              <input
                type="text"
                placeholder="e.g. 90210 or SW1A 1AA"
                value={masterProfile.contact.postCode || ''}
                onChange={(e) => handleContactChange('postCode', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Country</label>
              <input
                type="text"
                placeholder="e.g. United States or United Kingdom"
                value={masterProfile.contact.country || ''}
                onChange={(e) => handleContactChange('country', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Location / City & State</label>
              <input
                type="text"
                placeholder="e.g. San Francisco, CA"
                value={masterProfile.contact.location || ''}
                onChange={(e) => handleContactChange('location', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">LinkedIn URL</label>
              <input
                type="text"
                placeholder="e.g. linkedin.com/in/username"
                value={masterProfile.contact.linkedin || ''}
                onChange={(e) => handleContactChange('linkedin', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Portfolio / Website</label>
              <input
                type="text"
                placeholder="e.g. https://myportfolio.dev"
                value={masterProfile.contact.portfolio || ''}
                onChange={(e) => handleContactChange('portfolio', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder:text-slate-400"
              />
            </div>
          </div>
        )}

        {activeSection === 'experience' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-900">Work Experience ({masterProfile.experience?.length || 0})</h3>
                {masterProfile.experience?.length > 0 && (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200">
                    {calculateTotalYearsOfExperience(masterProfile.experience).text} total career history
                  </span>
                )}
              </div>
              <button
                onClick={handleAddExperience}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Position</span>
              </button>
            </div>

            {(!masterProfile.experience || masterProfile.experience.length === 0) ? (
              <div className="p-8 border-2 border-dashed border-slate-200 rounded-xl text-center space-y-2 bg-slate-50/50">
                <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs font-bold text-slate-700">No work experience added yet</p>
                <p className="text-[11px] text-slate-500">Import your resume or click "Add Position" above to start adding your career history.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {masterProfile.experience.map((exp) => (
                  <div key={exp.id} className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <input
                        type="text"
                        placeholder="Company"
                        value={exp.company}
                        onChange={(e) => handleUpdateExperience(exp.id, { company: e.target.value })}
                        className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        placeholder="Role / Title"
                        value={exp.role}
                        onChange={(e) => handleUpdateExperience(exp.id, { role: e.target.value })}
                        className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        placeholder="Start Date"
                        value={exp.startDate}
                        onChange={(e) => handleUpdateExperience(exp.id, { startDate: e.target.value })}
                        className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        placeholder="End Date"
                        value={exp.endDate}
                        onChange={(e) => handleUpdateExperience(exp.id, { endDate: e.target.value })}
                        className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>

                    {/* Bullet points area */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Key Achievements & Bullet Points (one per line):</label>
                      <textarea
                        value={exp.achievements?.join('\n') || ''}
                        onChange={(e) => handleUpdateExperience(exp.id, { achievements: e.target.value.split('\n') })}
                        placeholder="• Architected microservices reducing latency by 45%&#10;• Led cross-functional team of 8 engineers"
                        className="w-full h-24 bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 placeholder:text-slate-400"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        onClick={() => handleRemoveExperience(exp.id)}
                        className="text-xs text-rose-600 hover:text-rose-700 flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove Position
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeSection === 'skills' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Technical Skills (comma separated):</label>
              <textarea
                value={masterProfile.skills?.technical?.join(', ') || ''}
                onChange={(e) => onUpdateMasterProfile({
                  ...masterProfile,
                  skills: {
                    ...masterProfile.skills,
                    technical: e.target.value ? e.target.value.split(',').map(s => s.trim()).filter(Boolean) : []
                  }
                })}
                placeholder="e.g. React, TypeScript, Python, Node.js, GraphQL, PostgreSQL"
                className="w-full h-28 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tools & Frameworks (comma separated):</label>
              <textarea
                value={masterProfile.skills?.toolsAndFrameworks?.join(', ') || ''}
                onChange={(e) => onUpdateMasterProfile({
                  ...masterProfile,
                  skills: {
                    ...masterProfile.skills,
                    toolsAndFrameworks: e.target.value ? e.target.value.split(',').map(s => s.trim()).filter(Boolean) : []
                  }
                })}
                placeholder="e.g. Docker, Kubernetes, AWS, Git, Tailwind CSS, Next.js"
                className="w-full h-28 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Soft Skills & Leadership (comma separated):</label>
              <textarea
                value={masterProfile.skills?.soft?.join(', ') || ''}
                onChange={(e) => onUpdateMasterProfile({
                  ...masterProfile,
                  skills: {
                    ...masterProfile.skills,
                    soft: e.target.value ? e.target.value.split(',').map(s => s.trim()).filter(Boolean) : []
                  }
                })}
                placeholder="e.g. Cross-Functional Leadership, Mentorship, Agile/Scrum, Problem Solving"
                className="w-full h-28 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Certifications & Credentials (comma separated):</label>
              <textarea
                value={masterProfile.skills?.certifications?.join(', ') || ''}
                onChange={(e) => onUpdateMasterProfile({
                  ...masterProfile,
                  skills: {
                    ...masterProfile.skills,
                    certifications: e.target.value ? e.target.value.split(',').map(s => s.trim()).filter(Boolean) : []
                  }
                })}
                placeholder="e.g. AWS Certified Solutions Architect, Google Cloud Professional, PMP"
                className="w-full h-28 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none placeholder:text-slate-400"
              />
            </div>
          </div>
        )}

        {activeSection === 'education' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-900">Education & Degrees ({masterProfile.education?.length || 0})</h3>
              <button
                onClick={handleAddEducation}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Degree / Certificate</span>
              </button>
            </div>

            {(!masterProfile.education || masterProfile.education.length === 0) ? (
              <div className="p-8 border-2 border-dashed border-slate-200 rounded-xl text-center space-y-2 bg-slate-50/50">
                <GraduationCap className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs font-bold text-slate-700">No education entries added yet</p>
                <p className="text-[11px] text-slate-500">Click "Add Degree / Certificate" above to record your academic background.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {masterProfile.education.map((edu) => (
                  <div key={edu.id} className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Institution</label>
                        <input
                          type="text"
                          placeholder="e.g. Stanford University"
                          value={edu.institution}
                          onChange={(e) => {
                            const updated = masterProfile.education.map(item => item.id === edu.id ? { ...item, institution: e.target.value } : item);
                            onUpdateMasterProfile({ ...masterProfile, education: updated });
                          }}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Degree</label>
                        <input
                          type="text"
                          placeholder="e.g. Bachelor of Science"
                          value={edu.degree}
                          onChange={(e) => {
                            const updated = masterProfile.education.map(item => item.id === edu.id ? { ...item, degree: e.target.value } : item);
                            onUpdateMasterProfile({ ...masterProfile, education: updated });
                          }}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Field of Study</label>
                        <input
                          type="text"
                          placeholder="e.g. Computer Science"
                          value={edu.fieldOfStudy}
                          onChange={(e) => {
                            const updated = masterProfile.education.map(item => item.id === edu.id ? { ...item, fieldOfStudy: e.target.value } : item);
                            onUpdateMasterProfile({ ...masterProfile, education: updated });
                          }}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        onClick={() => handleRemoveEducation(edu.id)}
                        className="text-xs text-rose-600 hover:text-rose-700 flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove Education
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
