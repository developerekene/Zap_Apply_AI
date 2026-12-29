import React, { useState, useEffect } from 'react';
import { CheckCircle2, AlertCircle, X, Sparkles, Search, ShieldCheck } from 'lucide-react';
import { ResumeData, TailoredApplication, ApplicationStatus, MembershipTier } from './types';
import { emptyMasterProfile } from './mockData';
import { Navbar } from './components/Navbar';
import { OneClickGenerator } from './components/OneClickGenerator';
import { MasterProfileEditor } from './components/MasterProfileEditor';
import { AtsOptimizerView } from './components/AtsOptimizerView';
import { ApplicationTracker } from './components/ApplicationTracker';
import { JobMatchesView } from './components/JobMatchesView';
import { MembershipModal } from './components/MembershipModal';
import { Footer } from './components/Footer';
import { AuthModal } from './components/AuthModal';
import { UserProfileModal } from './components/UserProfileModal';
import { useAppSelector, useAppDispatch } from './store';
import { setAuthUser, updateMembershipTier } from './store/userSlice';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  syncAuthenticatedUserToFirestore,
  updateUserMembershipInFirestore
} from './firebase';

export default function App() {
  const dispatch = useAppDispatch();
  const { isAuthenticated, user } = useAppSelector((state) => state.user);

  // Auth Modals State
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');
  const [isUserProfileModalOpen, setIsUserProfileModalOpen] = useState(false);

  const handleOpenAuthModal = (mode: 'login' | 'signup' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  // Master Profile State with LocalStorage persistence
  const [masterProfile, setMasterProfile] = useState<ResumeData>(() => {
    const saved = localStorage.getItem('zap_master_profile_clean');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      } catch (e) {
        return emptyMasterProfile;
      }
    }
    try {
      localStorage.removeItem('zap_master_profile');
      localStorage.removeItem('zap_master_profile_v2');
      localStorage.removeItem('zap_is_pro');
      localStorage.removeItem('zap_free_downloads');
      localStorage.removeItem('zap_google_token');
    } catch (e) {}
    return emptyMasterProfile;
  });

  // Applications Tracker State
  const [applications, setApplications] = useState<TailoredApplication[]>(() => {
    const saved = localStorage.getItem('zap_applications');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((a: any) => a.id !== 'app-sample-1');
        }
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  // Navigation & Active Application View
  const [activeTab, setActiveTab] = useState<string>('generator');
  const [activeGeneratedApp, setActiveGeneratedApp] = useState<TailoredApplication | null>(null);

  // Membership Scheme State (Silver - free mode, Gold - £4.99/mo, Platinum - £9.99/mo)
  const [membershipTier, setMembershipTier] = useState<MembershipTier>(() => {
    if (user?.membershipTier) return user.membershipTier;
    const saved = localStorage.getItem('zap_membership_tier');
    if (saved === 'gold' || saved === 'platinum' || saved === 'silver') {
      return saved as MembershipTier;
    }
    return 'silver';
  });
  const [isMembershipModalOpen, setIsMembershipModalOpen] = useState(false);
  const [prefilledJob, setPrefilledJob] = useState<{
    jobTitle: string;
    companyName: string;
    jobLocation: string;
    jobDescription: string;
  } | null>(null);

  // Subscribe to Firebase Auth state and sync authenticated users into the Firestore `users` collection
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        dispatch(setAuthUser(null));
        return;
      }

      try {
        const userRecord = await syncAuthenticatedUserToFirestore(firebaseUser);
        dispatch(
          setAuthUser({
            uid: userRecord.uid,
            firstName: userRecord.firstName,
            lastName: userRecord.lastName,
            email: userRecord.email,
            registrationDate: userRecord.registrationDate,
            membershipTier: userRecord.membershipTier,
            avatarUrl: userRecord.avatarUrl,
            provider: 'google'
          })
        );
      } catch (err) {
        console.error('Failed to sync authenticated user to Firestore:', err);
        const displayName = firebaseUser.displayName || 'Google User';
        const parts = displayName.trim().split(/\s+/);
        dispatch(
          setAuthUser({
            uid: firebaseUser.uid,
            firstName: parts[0] || 'Google',
            lastName: parts.slice(1).join(' ') || 'User',
            email: (firebaseUser.email || '').toLowerCase(),
            registrationDate: new Date().toISOString().split('T')[0],
            membershipTier: 'silver',
            avatarUrl: firebaseUser.photoURL || undefined,
            provider: 'google'
          })
        );
      }
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    if (user?.membershipTier && user.membershipTier !== membershipTier) {
      setMembershipTier(user.membershipTier);
    }
  }, [user, membershipTier]);

  const handleSelectMembershipTier = async (newTier: MembershipTier) => {
    setMembershipTier(newTier);
    dispatch(updateMembershipTier(newTier));
    localStorage.setItem('zap_membership_tier', newTier);

    if (user?.uid) {
      try {
        await updateUserMembershipInFirestore(user.uid, newTier);
      } catch (err) {
        console.error('Failed to persist membership tier to Firestore:', err);
      }
    }
  };

  // Loading & Feedback States
  const [isGenerating, setIsGenerating] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [parseStatus, setParseStatus] = useState<{
    type: 'success' | 'error';
    message: string;
    showJobsCta?: boolean;
  } | null>(null);

  // Sync state to LocalStorage
  useEffect(() => {
    localStorage.setItem('zap_master_profile_clean', JSON.stringify(masterProfile));
  }, [masterProfile]);

  useEffect(() => {
    localStorage.setItem('zap_applications', JSON.stringify(applications));
  }, [applications]);

  // 1-Click Tailor Application AI Generator
  const handleGenerateTailoredApp = async (payload: {
    jobDescription: string;
    jobTitle?: string;
    companyName?: string;
    jobLocation?: string;
    customPrompt?: string;
  }): Promise<TailoredApplication | null> => {
    setIsGenerating(true);
    setParseStatus(null);
    try {
      const res = await fetch('/api/gemini/tailor-application', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          masterProfile,
          jobDescription: payload.jobDescription,
          jobTitle: payload.jobTitle,
          companyName: payload.companyName,
          customPrompt: payload.customPrompt
        })
      });

      const responseData = await res.json();
      if (!res.ok || !responseData.success) {
        throw new Error(responseData.error || 'Server error while tailoring application.');
      }

      const {
        tailoredResume,
        coverLetter,
        personalStatement,
        atsAnalysis,
        extractedJobTitle,
        extractedCompanyName,
        extractedJobLocation
      } = responseData.data;

      const finalJobTitle = payload.jobTitle || extractedJobTitle || 'Target Position';
      const rawCompany = (payload.companyName || extractedCompanyName || '').trim();
      const finalCompanyName =
        rawCompany === 'Target Company' || rawCompany === 'Hiring Company' ? '' : rawCompany;
      const finalJobLocation = payload.jobLocation || extractedJobLocation || 'Remote / Hybrid';

      const newApp: TailoredApplication = {
        id: `app-${Date.now()}`,
        jobTitle: finalJobTitle,
        companyName: finalCompanyName,
        jobLocation: finalJobLocation,
        rawJobDescription: payload.jobDescription,
        dateCreated: new Date().toISOString().split('T')[0],
        lastUpdated: new Date().toISOString().split('T')[0],
        status: 'Saved',
        notes: '',
        tailoredResume,
        coverLetter,
        personalStatement,
        atsAnalysis
      };

      setActiveGeneratedApp(newApp);
      setApplications((prev) => [newApp, ...prev.filter((a) => a.id !== newApp.id)]);
      return newApp;
    } catch (err: any) {
      console.error('Tailor application error:', err);
      setParseStatus({
        type: 'error',
        message: 'Failed to generate tailored application: ' + err.message
      });
      return null;
    } finally {
      setIsGenerating(false);
    }
  };

  // Parse Resume (PDF or raw text) with Gemini AI
  const handleParseResumeData = async (payload: {
    rawText?: string;
    fileBase64?: string;
    fileMimeType?: string;
    fileName?: string;
    fileSize?: string;
  }) => {
    setIsParsing(true);
    setParseStatus(null);
    try {
      const res = await fetch('/api/gemini/parse-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: payload.rawText,
          fileBase64: payload.fileBase64,
          fileMimeType: payload.fileMimeType
        })
      });

      const responseData = await res.json();
      if (!res.ok || !responseData.success) {
        throw new Error(responseData.error || 'Failed to parse resume text.');
      }

      const parsedResume: ResumeData = {
        ...responseData.data,
        attachedCvFileName:
          payload.fileName ||
          (payload.fileBase64
            ? 'Uploaded_CV.pdf'
            : payload.rawText
            ? 'Imported Resume Text'
            : undefined),
        attachedCvDate: new Date().toLocaleDateString(),
        attachedCvSize: payload.fileSize || ''
      };
      setMasterProfile(parsedResume);
      setActiveTab('profile');
      setParseStatus({
        type: 'success',
        message:
          'Resume parsed successfully! Summary, Contact, Experience, Skills, and Education are loaded into your Master Profile.',
        showJobsCta: true
      });
    } catch (err: any) {
      console.error('Parse resume error:', err);
      setParseStatus({
        type: 'error',
        message: 'Error extracting CV information: ' + err.message
      });
    } finally {
      setIsParsing(false);
    }
  };

  const handleUpdateStatus = (id: string, newStatus: ApplicationStatus) => {
    setApplications((prev) => prev.map((a) => (a.id === id ? { ...a, status: newStatus } : a)));
  };

  const handleUpdateNotes = (id: string, notes: string) => {
    setApplications((prev) => prev.map((a) => (a.id === id ? { ...a, notes } : a)));
  };

  const handleDeleteApplication = (id: string) => {
    setApplications((prev) => prev.filter((a) => a.id !== id));
    if (activeGeneratedApp?.id === id) {
      setActiveGeneratedApp(null);
    }
  };

  const handleSelectApplicationForView = (app: TailoredApplication) => {
    setActiveGeneratedApp(app);
    setActiveTab('generator');
  };

  const handleResetProfile = () => {
    setMasterProfile(emptyMasterProfile);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-950">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        totalApplicationsCount={applications.length}
        membershipTier={membershipTier}
        onOpenMembershipModal={() => setIsMembershipModalOpen(true)}
        onOpenAuthModal={handleOpenAuthModal}
        onOpenProfileDetailsModal={() => setIsUserProfileModalOpen(true)}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">
        {parseStatus && (
          <div
            role="status"
            className={`p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 border shadow-xs transition-all ${
              parseStatus.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-rose-50 border-rose-200 text-rose-950'
            }`}
          >
            <div className="flex items-start sm:items-center gap-3">
              {parseStatus.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5 sm:mt-0" />
              )}
              <span className="text-xs sm:text-sm font-medium leading-relaxed">
                {parseStatus.message}
              </span>
            </div>
            <div className="flex items-center justify-end gap-2 shrink-0">
              {parseStatus.type === 'success' && parseStatus.showJobsCta && (
                <button
                  type="button"
                  onClick={() => {
                    setParseStatus(null);
                    setActiveTab('jobs');
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors whitespace-nowrap cursor-pointer"
                >
                  Find Matching Jobs &rarr;
                </button>
              )}
              <button
                type="button"
                onClick={() => setParseStatus(null)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg transition-colors cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* 1-Click Tailor Studio */}
        {activeTab === 'generator' && (
          <OneClickGenerator
            masterProfile={masterProfile}
            onGenerateTailoredApp={handleGenerateTailoredApp}
            isGenerating={isGenerating}
            activeGeneratedApp={activeGeneratedApp}
            onSaveToTracker={(app) => {
              setApplications((prev) => [app, ...prev.filter((a) => a.id !== app.id)]);
            }}
            onGoToProfile={() => setActiveTab('profile')}
            initialJob={prefilledJob}
            membershipTier={membershipTier}
            onOpenMembershipModal={() => setIsMembershipModalOpen(true)}
          />
        )}

        {/* AI Job Matches & Apply Links Hub */}
        {activeTab === 'jobs' && (
          <JobMatchesView
            masterProfile={masterProfile}
            membershipTier={membershipTier}
            onOpenMembershipModal={() => setIsMembershipModalOpen(true)}
            onTailorForJob={(job) => {
              setPrefilledJob(job);
              setActiveTab('generator');
            }}
          />
        )}

        {/* Master Profile & Vault */}
        {activeTab === 'profile' && (
          <MasterProfileEditor
            masterProfile={masterProfile}
            onUpdateMasterProfile={setMasterProfile}
            onParseResumeRawText={handleParseResumeData}
            isParsing={isParsing}
            onResetProfile={handleResetProfile}
            onGoToJobs={() => setActiveTab('jobs')}
            isAuthenticated={isAuthenticated}
            onOpenAuthModal={handleOpenAuthModal}
          />
        )}

        {/* ATS Keyword Optimizer */}
        {activeTab === 'ats' && activeGeneratedApp && (
          <AtsOptimizerView
            atsAnalysis={activeGeneratedApp.atsAnalysis}
            jobTitle={activeGeneratedApp.jobTitle}
            companyName={activeGeneratedApp.companyName}
            onAddKeywordToResume={(kw) => {
              if (!masterProfile.skills.technical.includes(kw)) {
                setMasterProfile({
                  ...masterProfile,
                  skills: {
                    ...masterProfile.skills,
                    technical: [...masterProfile.skills.technical, kw]
                  }
                });
                setParseStatus({
                  type: 'success',
                  message: `Added "${kw}" to your Master Profile technical skills.`
                });
              }
            }}
          />
        )}

        {activeTab === 'ats' && !activeGeneratedApp && (
          <section className="bg-white border border-slate-200/80 rounded-2xl p-8 sm:p-14 text-center space-y-4 shadow-xs max-w-2xl mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-xl font-bold text-slate-950">
                No Application Selected for ATS Audit
              </h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                Tailor an application in the Studio or pick a live role from Job Matches to generate a full ATS keyword &amp; compliance report.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('generator')}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Open Tailor Studio</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('jobs')}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>Browse Job Matches</span>
              </button>
            </div>
          </section>
        )}

        {/* Application Tracker */}
        {activeTab === 'tracker' && (
          <ApplicationTracker
            applications={applications}
            onUpdateStatus={handleUpdateStatus}
            onUpdateNotes={handleUpdateNotes}
            onDeleteApplication={handleDeleteApplication}
            onSelectApplicationForView={handleSelectApplicationForView}
          />
        )}
      </main>

      {/* Global Application Footer */}
      <Footer
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenMembershipModal={() => setIsMembershipModalOpen(true)}
      />

      {/* Interactive Membership Scheme Modal (Silver, Gold, Platinum) */}
      <MembershipModal
        isOpen={isMembershipModalOpen}
        onClose={() => setIsMembershipModalOpen(false)}
        currentTier={membershipTier}
        onSelectTier={handleSelectMembershipTier}
      />

      {/* Authentication Modal (Login / Sign Up) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authModalMode}
      />

      {/* Logged-In User Profile Details Modal */}
      <UserProfileModal
        isOpen={isUserProfileModalOpen}
        onClose={() => setIsUserProfileModalOpen(false)}
        onOpenMembershipModal={() => setIsMembershipModalOpen(true)}
      />
    </div>
  );
}
