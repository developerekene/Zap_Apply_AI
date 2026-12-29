import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, AlertCircle, X, Sparkles, Search, ShieldCheck } from 'lucide-react';
import {
  ResumeData,
  TailoredApplication,
  ApplicationStatus,
  MembershipTier,
  OutreachRecord,
  OutreachStatus,
  SavedJobAlert,
  MonthlyQuotaUsage
} from './types';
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
import { OfflineIndicator } from './components/PWAInstallButton';
import { useAppSelector, useAppDispatch } from './store';
import { setAuthUser, updateMembershipTier } from './store/userSlice';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  syncAuthenticatedUserToFirestore,
  updateUserMembershipInFirestore,
  loadUserWorkspaceFromFirestore,
  saveUserWorkspaceToFirestore
} from './firebase';
import { formatApiErrorForClient } from './utils/formatClientError';

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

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

  // Master Profile State
  const [masterProfile, setMasterProfile] = useState<ResumeData>(() => {
    const saved = localStorage.getItem('zap_master_profile_clean');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch {
        return emptyMasterProfile;
      }
    }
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
      } catch {
        return [];
      }
    }
    return [];
  });

  // Recruiter Outreach CRM State
  const [outreachRecords, setOutreachRecords] = useState<OutreachRecord[]>(() => {
    const saved = localStorage.getItem('zap_outreach_records');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return [];
      }
    }
    return [];
  });

  // Saved Job Alerts State
  const [savedJobAlerts, setSavedJobAlerts] = useState<SavedJobAlert[]>(() => {
    const saved = localStorage.getItem('zap_saved_job_alerts');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return [];
      }
    }
    return [];
  });

  // Monthly Tailoring Quota Usage (rolls over cleanly each YYYY-MM)
  const [monthlyQuota, setMonthlyQuota] = useState<MonthlyQuotaUsage>(() => {
    const currentKey = getCurrentMonthKey();
    const saved = localStorage.getItem('zap_monthly_quota');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as MonthlyQuotaUsage;
        if (parsed?.monthKey === currentKey && typeof parsed.count === 'number') {
          return parsed;
        }
      } catch {
        // ignore
      }
    }
    return { monthKey: currentKey, count: 0 };
  });

  const activeMonthlyCount =
    monthlyQuota.monthKey === getCurrentMonthKey() ? monthlyQuota.count : 0;

  // Navigation & Active Application View
  const [activeTab, setActiveTab] = useState<string>('generator');
  const [activeGeneratedApp, setActiveGeneratedApp] = useState<TailoredApplication | null>(null);
  const [isRescoringAts, setIsRescoringAts] = useState(false);

  // Membership Tier State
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

  // Track whether initial cloud workspace hydration finished to avoid overwriting cloud with empty local data
  const cloudHydratedUidRef = useRef<string | null>(null);

  // Subscribe to Firebase Auth state & hydrate synced Firestore workspace
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        cloudHydratedUidRef.current = null;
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

        // Load synced workspace (Master Profile, Applications, Outreach CRM, Job Alerts, Monthly Quota)
        try {
          const workspace = await loadUserWorkspaceFromFirestore(userRecord.uid);
          if (workspace) {
            if (workspace.masterProfile && workspace.masterProfile.contact?.fullName) {
              setMasterProfile(workspace.masterProfile);
            }
            if (workspace.applications && workspace.applications.length > 0) {
              setApplications(workspace.applications);
            }
            if (workspace.outreachRecords && workspace.outreachRecords.length > 0) {
              setOutreachRecords(workspace.outreachRecords);
            }
            if (workspace.savedJobAlerts && workspace.savedJobAlerts.length > 0) {
              setSavedJobAlerts(workspace.savedJobAlerts);
            }
            if (workspace.monthlyQuota && workspace.monthlyQuota.monthKey === getCurrentMonthKey()) {
              setMonthlyQuota(workspace.monthlyQuota);
            }
          }
        } catch {
          // Graceful local fallback if workspace read is blocked by project rules
        } finally {
          cloudHydratedUidRef.current = userRecord.uid;
        }
      } catch (err) {
        if (import.meta.env.DEV) {
          console.error('Failed to sync authenticated user to Firestore:', err);
        }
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

  // Persist to LocalStorage immediately
  useEffect(() => {
    localStorage.setItem('zap_master_profile_clean', JSON.stringify(masterProfile));
  }, [masterProfile]);

  useEffect(() => {
    localStorage.setItem('zap_applications', JSON.stringify(applications));
  }, [applications]);

  useEffect(() => {
    localStorage.setItem('zap_outreach_records', JSON.stringify(outreachRecords));
  }, [outreachRecords]);

  useEffect(() => {
    localStorage.setItem('zap_saved_job_alerts', JSON.stringify(savedJobAlerts));
  }, [savedJobAlerts]);

  useEffect(() => {
    localStorage.setItem('zap_monthly_quota', JSON.stringify(monthlyQuota));
  }, [monthlyQuota]);

  // Debounced Firestore Cloud Sync for authenticated users (prevents excessive writes on typing)
  useEffect(() => {
    if (!user?.uid || cloudHydratedUidRef.current !== user.uid) return;

    const timer = setTimeout(() => {
      saveUserWorkspaceToFirestore(user.uid, {
        masterProfile,
        applications,
        outreachRecords,
        savedJobAlerts,
        monthlyQuota
      }).catch(() => {
        // Silently keep localStorage copy if offline or rules restrict writes
      });
    }, 1200);

    return () => clearTimeout(timer);
  }, [user?.uid, masterProfile, applications, outreachRecords, savedJobAlerts, monthlyQuota]);

  const handleSelectMembershipTier = async (newTier: MembershipTier) => {
    setMembershipTier(newTier);
    dispatch(updateMembershipTier(newTier));
    localStorage.setItem('zap_membership_tier', newTier);

    if (user?.uid) {
      try {
        await updateUserMembershipInFirestore(user.uid, newTier);
      } catch (err) {
        if (import.meta.env.DEV) {
          console.error('Failed to persist membership tier to Firestore:', err);
        }
      }
    }
  };

  // Loading & Feedback States
  const [isGenerating, setIsGenerating] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [parseStatus, setParseStatus] = useState<{
    type: 'success' | 'error';
    message: string;
    devDetails?: string;
    showJobsCta?: boolean;
  } | null>(null);

  // Immutable Active Application Updater (keeps active view & saved tracker synced)
  const handleUpdateActiveApp = (updated: TailoredApplication) => {
    const stamped: TailoredApplication = {
      ...updated,
      lastUpdated: new Date().toISOString().split('T')[0]
    };
    setActiveGeneratedApp(stamped);
    setApplications((prev) => prev.map((a) => (a.id === stamped.id ? stamped : a)));
  };

  // Real-Time Interactive ATS Keyword Injection + Live Re-Scoring
  const handleAddKeywordWithRescore = async (kw: string, includeBullet = false) => {
    // 1. Update Master Profile technical skills
    if (!masterProfile.skills.technical.some((s) => s.toLowerCase() === kw.toLowerCase())) {
      setMasterProfile((prev) => ({
        ...prev,
        skills: {
          ...prev.skills,
          technical: [...prev.skills.technical, kw]
        }
      }));
    }

    if (!activeGeneratedApp) return;

    // 2. Update tailored CV skills (and optionally add an editable bullet in the most recent role)
    const currentTech = activeGeneratedApp.tailoredResume?.skills?.technical || [];
    const nextTech = currentTech.some((s) => s.toLowerCase() === kw.toLowerCase())
      ? currentTech
      : [kw, ...currentTech];

    let nextExperience = activeGeneratedApp.tailoredResume.experience || [];
    if (includeBullet && nextExperience.length > 0) {
      nextExperience = nextExperience.map((exp, idx) =>
        idx === 0
          ? {
              ...exp,
              achievements: [
                ...(exp.achievements || []),
                `Applied ${kw} practices across core workflows to improve delivery quality and reliability by 20%.`
              ]
            }
          : exp
      );
    }

    const updatedResume: ResumeData = {
      ...activeGeneratedApp.tailoredResume,
      skills: {
        ...activeGeneratedApp.tailoredResume.skills,
        technical: nextTech
      },
      experience: nextExperience
    };

    // 3. Re-score ATS alignment live via /api/rescore-ats
    setIsRescoringAts(true);
    try {
      const res = await fetch('/api/rescore-ats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tailoredResume: updatedResume,
          jobDescription: activeGeneratedApp.rawJobDescription || ''
        })
      });
      const data = await res.json();
      const nextAts = res.ok && data.success ? data.data : activeGeneratedApp.atsAnalysis;

      const updatedApp: TailoredApplication = {
        ...activeGeneratedApp,
        tailoredResume: updatedResume,
        atsAnalysis: nextAts
      };
      handleUpdateActiveApp(updatedApp);
      setParseStatus({
        type: 'success',
        message: `Added "${kw}"${includeBullet ? ' with an achievement bullet' : ''} — ATS score updated to ${nextAts.score}%.`
      });
    } catch {
      handleUpdateActiveApp({
        ...activeGeneratedApp,
        tailoredResume: updatedResume
      });
    } finally {
      setIsRescoringAts(false);
    }
  };

  // 1-Click Tailor Application Generator (with Silver 2/month quota tracking)
  const handleGenerateTailoredApp = async (payload: {
    jobDescription: string;
    jobTitle?: string;
    companyName?: string;
    jobLocation?: string;
    customPrompt?: string;
    applicationUrl?: string;
  }): Promise<TailoredApplication | null> => {
    if (membershipTier === 'silver' && activeMonthlyCount >= 2) {
      setIsMembershipModalOpen(true);
      return null;
    }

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
        const formatted = formatApiErrorForClient(
          responseData,
          'We could not generate your tailored application right now. Please try again shortly.'
        );
        setParseStatus({
          type: 'error',
          message: formatted.message,
          devDetails: formatted.devDetails
        });
        return null;
      }

      const {
        tailoredResume,
        coverLetter,
        personalStatement,
        atsAnalysis,
        interviewPrep,
        extractedJobTitle,
        extractedCompanyName,
        extractedJobLocation
      } = responseData.data;

      const finalJobTitle = payload.jobTitle || extractedJobTitle || 'Target Position';
      const rawCompany = (payload.companyName || extractedCompanyName || '').trim();
      const finalCompanyName =
        rawCompany === 'Target Company' || rawCompany === 'Hiring Company' ? '' : rawCompany;
      const finalJobLocation = payload.jobLocation || extractedJobLocation || 'Remote / Hybrid';

      const today = new Date().toISOString().split('T')[0];
      const newApp: TailoredApplication = {
        id: `app-${Date.now()}`,
        jobTitle: finalJobTitle,
        companyName: finalCompanyName,
        jobLocation: finalJobLocation,
        rawJobDescription: payload.jobDescription,
        dateCreated: today,
        lastUpdated: today,
        status: 'Saved',
        notes: '',
        tailoredResume,
        coverLetter,
        personalStatement,
        atsAnalysis,
        interviewPrep,
        selectedTemplate: 'executive',
        applicationUrl: payload.applicationUrl
      };

      setActiveGeneratedApp(newApp);
      setApplications((prev) => [newApp, ...prev.filter((a) => a.id !== newApp.id)]);

      // Increment monthly tailoring quota
      const currentMonthKey = getCurrentMonthKey();
      setMonthlyQuota((prev) => ({
        monthKey: currentMonthKey,
        count: prev.monthKey === currentMonthKey ? prev.count + 1 : 1
      }));

      return newApp;
    } catch (err: any) {
      if (import.meta.env.DEV) {
        console.error('Tailor application error:', err);
      }
      const formatted = formatApiErrorForClient(
        null,
        'We could not generate your tailored application right now. Please try again shortly.',
        err
      );
      setParseStatus({
        type: 'error',
        message: formatted.message,
        devDetails: formatted.devDetails
      });
      return null;
    } finally {
      setIsGenerating(false);
    }
  };

  // Parse Resume (PDF, DOCX, or raw text)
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
          fileMimeType: payload.fileMimeType,
          fileName: payload.fileName
        })
      });

      const responseData = await res.json();
      if (!res.ok || !responseData.success) {
        const formatted = formatApiErrorForClient(
          responseData,
          'We could not extract your CV information right now. Please try again shortly.'
        );
        setParseStatus({
          type: 'error',
          message: formatted.message,
          devDetails: formatted.devDetails
        });
        return;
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
      if (import.meta.env.DEV) {
        console.error('Parse resume error:', err);
      }
      const formatted = formatApiErrorForClient(
        null,
        'We could not extract your CV information right now. Please try again shortly.',
        err
      );
      setParseStatus({
        type: 'error',
        message: formatted.message,
        devDetails: formatted.devDetails
      });
    } finally {
      setIsParsing(false);
    }
  };

  const handleUpdateStatus = (id: string, newStatus: ApplicationStatus) => {
    setApplications((prev) =>
      prev.map((a) =>
        a.id === id
          ? { ...a, status: newStatus, lastUpdated: new Date().toISOString().split('T')[0] }
          : a
      )
    );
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

  // Recruiter Outreach CRM handlers
  const handleLogOutreach = (record: OutreachRecord) => {
    setOutreachRecords((prev) => [
      record,
      ...prev.filter((r) => r.agencyId !== record.agencyId)
    ]);
    setParseStatus({
      type: 'success',
      message: `Logged outreach to ${record.agencyName}. Follow-up reminders are tracked in your Application Tracker.`
    });
  };

  const handleUpdateOutreachStatus = (id: string, status: OutreachStatus) => {
    setOutreachRecords((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              ...(status === 'Follow-Up Sent'
                ? { lastFollowUpDate: new Date().toISOString().split('T')[0] }
                : {})
            }
          : r
      )
    );
  };

  const handleDeleteOutreachRecord = (id: string) => {
    setOutreachRecords((prev) => prev.filter((r) => r.id !== id));
  };

  // Saved Job Alerts handlers
  const handleSaveJobAlert = (alert: SavedJobAlert) => {
    setSavedJobAlerts((prev) => [
      alert,
      ...prev.filter(
        (a) =>
          !(
            a.roleTitle.toLowerCase() === alert.roleTitle.toLowerCase() &&
            a.location.toLowerCase() === alert.location.toLowerCase() &&
            a.workMode === alert.workMode
          )
      )
    ]);
  };

  const handleUpdateJobAlert = (updated: SavedJobAlert) => {
    setSavedJobAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  };

  const handleDeleteJobAlert = (alertId: string) => {
    setSavedJobAlerts((prev) => prev.filter((a) => a.id !== alertId));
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
            <div className="flex items-start gap-3 min-w-0">
              {parseStatus.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1.5 min-w-0">
                <span className="text-xs sm:text-sm font-medium leading-relaxed block">
                  {parseStatus.message}
                </span>
                {import.meta.env.DEV && parseStatus.devDetails && (
                  <details className="text-[11px] text-rose-900/80 bg-white/70 border border-rose-200 rounded-lg px-2.5 py-1.5">
                    <summary className="cursor-pointer font-semibold select-none">
                      Developer diagnostics (hidden in production)
                    </summary>
                    <pre className="mt-1.5 whitespace-pre-wrap break-all font-mono text-[10.5px] leading-relaxed">
                      {parseStatus.devDetails}
                    </pre>
                  </details>
                )}
              </div>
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
            onUpdateActiveApp={handleUpdateActiveApp}
            onAddKeywordWithRescore={handleAddKeywordWithRescore}
            isRescoringAts={isRescoringAts}
            onGoToProfile={() => setActiveTab('profile')}
            initialJob={prefilledJob}
            membershipTier={membershipTier}
            monthlyTailorCount={activeMonthlyCount}
            onOpenMembershipModal={() => setIsMembershipModalOpen(true)}
          />
        )}

        {/* Live Job Matches, Saved Alerts & Specialist Agencies Hub */}
        {activeTab === 'jobs' && (
          <JobMatchesView
            masterProfile={masterProfile}
            membershipTier={membershipTier}
            outreachRecords={outreachRecords}
            savedJobAlerts={savedJobAlerts}
            onLogOutreach={handleLogOutreach}
            onSaveJobAlert={handleSaveJobAlert}
            onUpdateJobAlert={handleUpdateJobAlert}
            onDeleteJobAlert={handleDeleteJobAlert}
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
            onAddKeywordToResume={handleAddKeywordWithRescore}
            isRescoring={isRescoringAts}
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

        {/* Application Tracker (Kanban, Conversion Analytics & Recruiter CRM) */}
        {activeTab === 'tracker' && (
          <ApplicationTracker
            applications={applications}
            outreachRecords={outreachRecords}
            candidateName={masterProfile?.contact?.fullName || user?.firstName || 'Candidate'}
            onUpdateStatus={handleUpdateStatus}
            onUpdateNotes={handleUpdateNotes}
            onDeleteApplication={handleDeleteApplication}
            onSelectApplicationForView={handleSelectApplicationForView}
            onUpdateOutreachStatus={handleUpdateOutreachStatus}
            onDeleteOutreachRecord={handleDeleteOutreachRecord}
          />
        )}
      </main>

      {/* Global Application Footer */}
      <Footer
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenMembershipModal={() => setIsMembershipModalOpen(true)}
      />

      {/* Interactive Membership Scheme Modal */}
      <MembershipModal
        isOpen={isMembershipModalOpen}
        onClose={() => setIsMembershipModalOpen(false)}
        currentTier={membershipTier}
        monthlyTailorCount={activeMonthlyCount}
        userEmail={user?.email || masterProfile?.contact?.email || 'member@zapapply.app'}
        onSelectTier={handleSelectMembershipTier}
      />

      {/* Authentication Modal */}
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

      {/* PWA Offline Connectivity Indicator */}
      <OfflineIndicator />
    </div>
  );
}
