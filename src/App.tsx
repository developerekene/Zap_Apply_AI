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
import { AccountDetailsPage } from './components/AccountDetailsPage';
import { MembershipPage, VerifiedPaymentReceipt } from './components/MembershipPage';
import { Footer } from './components/Footer';
import { AuthModal } from './components/AuthModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { useToast } from './context/ToastContext';
import { useAppSelector, useAppDispatch } from './store';
import { setAuthUser, updateMembershipTier } from './store/userSlice';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  syncAuthenticatedUserToFirestore,
  updateUserMembershipInFirestore,
  loadUserWorkspaceFromFirestore,
  saveUserWorkspaceToFirestore,
  MembershipPaymentMetadata
} from './firebase';
import { formatApiErrorForClient } from './utils/formatClientError';

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function App() {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const { isAuthenticated, user } = useAppSelector((state) => state.user);

  // Auth Modal State
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');

  const handleOpenAuthModal = (mode: 'login' | 'signup' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  const navigateToTab = (tab: string) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
  const [prefilledJob, setPrefilledJob] = useState<{
    jobTitle: string;
    companyName: string;
    jobLocation: string;
    jobDescription: string;
  } | null>(null);

  // Track whether initial cloud workspace hydration finished to avoid overwriting cloud with empty local data
  const cloudHydratedUidRef = useRef<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Paystack redirect return verification state
  const [isVerifyingPaystack, setIsVerifyingPaystack] = useState(false);
  const [pendingVerifiedUpgrade, setPendingVerifiedUpgrade] = useState<{
    plan: 'gold' | 'platinum';
    reference: string;
    channel: string;
    amount: number;
    currency: string;
    paidAt: string;
  } | null>(null);
  const [verifiedPaymentReceipt, setVerifiedPaymentReceipt] =
    useState<VerifiedPaymentReceipt | null>(null);
  const paystackVerifyStartedRef = useRef(false);

  // Handle return from Paystack Hosted Checkout (?paystack_callback=1&reference=...)
  useEffect(() => {
    if (paystackVerifyStartedRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const isPaystackReturn = params.get('paystack_callback') === '1';
    const reference = params.get('reference') || params.get('trxref');

    if (!isPaystackReturn || !reference) return;
    paystackVerifyStartedRef.current = true;

    // Clean URL immediately so page refresh does not re-trigger verification
    window.history.replaceState({}, document.title, window.location.pathname);
    setActiveTab('membership');
    setIsVerifyingPaystack(true);

    (async () => {
      try {
        const res = await fetch(
          `/api/payments/paystack/verify?reference=${encodeURIComponent(reference)}`
        );
        const payload = await res.json().catch(() => null);

        if (!res.ok || !payload?.success || !payload?.data?.verified) {
          toast.error(
            payload?.error || 'Could not verify your Paystack payment. Please contact support.'
          );
          return;
        }

        const verified = payload.data as {
          plan: 'gold' | 'platinum';
          reference: string;
          channel: string;
          amount: number;
          currency: string;
          paidAt: string;
        };

        // Activate immediately in local app state
        setMembershipTier(verified.plan);
        dispatch(updateMembershipTier(verified.plan));
        localStorage.setItem('zap_membership_tier', verified.plan);

        // Queue Firebase persistence once Firebase Auth finishes hydrating
        setPendingVerifiedUpgrade(verified);
      } catch {
        toast.error('Network error while verifying your Paystack payment. Please try again.');
      } finally {
        setIsVerifyingPaystack(false);
      }
    })();
  }, [dispatch, toast]);

  // Persist verified Paystack upgrade to Firestore as soon as Firebase Auth restores the signed-in user
  useEffect(() => {
    if (!pendingVerifiedUpgrade || !authReady) return;

    if (!user?.uid) {
      toast.error('Payment confirmed! Sign in with Google to save your upgraded plan to Firebase.');
      setIsAuthModalOpen(true);
      return;
    }

    const upgrade = pendingVerifiedUpgrade;
    setPendingVerifiedUpgrade(null);

    (async () => {
      try {
        await updateUserMembershipInFirestore(user.uid, upgrade.plan, {
          provider: 'paystack',
          reference: upgrade.reference,
          channel: upgrade.channel,
          amount: upgrade.amount,
          currency: upgrade.currency,
          paidAt: upgrade.paidAt
        });
        setMembershipTier(upgrade.plan);
        dispatch(updateMembershipTier(upgrade.plan));
        localStorage.setItem('zap_membership_tier', upgrade.plan);
        setVerifiedPaymentReceipt({
          ...upgrade,
          syncedToFirebase: true
        });
        toast.success(
          `Payment verified! Your ${upgrade.plan.toUpperCase()} plan is active and updated in Firebase.`
        );
      } catch (err) {
        if (import.meta.env.DEV) {
          console.error('Failed to persist verified Paystack membership to Firestore:', err);
        }
        setVerifiedPaymentReceipt({
          ...upgrade,
          syncedToFirebase: false
        });
        toast.error(
          'Payment verified, but updating Firebase failed. Please check your connection or Firestore rules.'
        );
      }
    })();
  }, [pendingVerifiedUpgrade, authReady, user?.uid, toast]);

  // Subscribe to Firebase Auth state & hydrate synced Firestore workspace
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        cloudHydratedUidRef.current = null;
        dispatch(setAuthUser(null));
        setAuthReady(true);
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
          console.warn('Firestore user sync fell back to local profile:', err);
        }
        const displayName = firebaseUser.displayName || 'Google User';
        const parts = displayName.trim().split(/\s+/);
        const cachedTier = localStorage.getItem('zap_membership_tier');
        const fallbackTier: MembershipTier =
          cachedTier === 'gold' || cachedTier === 'platinum' ? cachedTier : 'silver';
        dispatch(
          setAuthUser({
            uid: firebaseUser.uid,
            firstName: parts[0] || 'Google',
            lastName: parts.slice(1).join(' ') || 'User',
            email: (firebaseUser.email || '').toLowerCase(),
            registrationDate: new Date().toISOString().split('T')[0],
            membershipTier: fallbackTier,
            avatarUrl: firebaseUser.photoURL || undefined,
            provider: 'google'
          })
        );
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    if (
      user?.membershipTier &&
      user.membershipTier !== membershipTier &&
      !pendingVerifiedUpgrade &&
      !verifiedPaymentReceipt
    ) {
      setMembershipTier(user.membershipTier);
    }
  }, [user, membershipTier, pendingVerifiedUpgrade, verifiedPaymentReceipt]);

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

  const handleSelectMembershipTier = async (
    newTier: MembershipTier,
    payment?: MembershipPaymentMetadata
  ) => {
    setMembershipTier(newTier);
    dispatch(updateMembershipTier(newTier));
    localStorage.setItem('zap_membership_tier', newTier);

    const tierTitle =
      newTier === 'platinum'
        ? 'Platinum VIP'
        : newTier === 'gold'
        ? 'Gold Member'
        : 'Silver (Free Mode)';

    if (user?.uid) {
      try {
        await updateUserMembershipInFirestore(user.uid, newTier, payment);
        if (payment && (newTier === 'gold' || newTier === 'platinum')) {
          setVerifiedPaymentReceipt({
            plan: newTier,
            reference: payment.reference,
            channel: payment.channel || 'paystack',
            amount: payment.amount || (newTier === 'gold' ? 499 : 999),
            currency: payment.currency || 'GBP',
            paidAt: payment.paidAt || new Date().toISOString(),
            syncedToFirebase: true
          });
          toast.success(`Payment confirmed! ${tierTitle} is active and updated in Firebase.`);
        } else {
          toast.success(`Your plan is now ${tierTitle}.`);
        }
      } catch (err) {
        if (import.meta.env.DEV) {
          console.error('Failed to persist membership tier to Firestore:', err);
        }
        toast.error('Plan updated locally, but could not sync to Firebase right now.');
      }
    } else {
      toast.success(`Your plan is now ${tierTitle}.`);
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
      const msg = `Added "${kw}"${includeBullet ? ' with an achievement bullet' : ''} — ATS score updated to ${nextAts.score}%.`;
      setParseStatus({
        type: 'success',
        message: msg
      });
      toast.success(msg);
    } catch {
      handleUpdateActiveApp({
        ...activeGeneratedApp,
        tailoredResume: updatedResume
      });
      toast.error(`Added "${kw}", but live ATS re-scoring failed. Please try again.`);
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
      toast.error('Monthly Silver limit reached (2/2). Upgrade to Gold for unlimited tailoring.');
      navigateToTab('membership');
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
        toast.error(formatted.message);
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

      toast.success(`Tailored application ready for ${finalJobTitle}!`);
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
      toast.error(formatted.message);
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
        toast.error(formatted.message);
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
      toast.success('CV parsed and loaded into your Master Profile.');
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
      toast.error(formatted.message);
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
    toast.success(`Application moved to "${newStatus}".`);
  };

  const handleUpdateNotes = (id: string, notes: string) => {
    setApplications((prev) => prev.map((a) => (a.id === id ? { ...a, notes } : a)));
  };

  const handleDeleteApplication = (id: string) => {
    setApplications((prev) => prev.filter((a) => a.id !== id));
    if (activeGeneratedApp?.id === id) {
      setActiveGeneratedApp(null);
    }
    toast.success('Application removed from tracker.');
  };

  const handleSelectApplicationForView = (app: TailoredApplication) => {
    setActiveGeneratedApp(app);
    navigateToTab('generator');
  };

  const handleResetProfile = () => {
    setMasterProfile(emptyMasterProfile);
    toast.success('Master Profile cleared.');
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
    toast.success(`Logged outreach to ${record.agencyName}.`);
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
    toast.success(`Outreach status updated to "${status}".`);
  };

  const handleDeleteOutreachRecord = (id: string) => {
    setOutreachRecords((prev) => prev.filter((r) => r.id !== id));
    toast.success('Outreach record removed.');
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
    toast.success(`Saved job alert for "${alert.roleTitle}".`);
  };

  const handleUpdateJobAlert = (updated: SavedJobAlert) => {
    setSavedJobAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  };

  const handleDeleteJobAlert = (alertId: string) => {
    setSavedJobAlerts((prev) => prev.filter((a) => a.id !== alertId));
    toast.success('Job alert removed.');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-950">
      <Navbar
        activeTab={activeTab}
        setActiveTab={navigateToTab}
        totalApplicationsCount={applications.length}
        membershipTier={membershipTier}
        onOpenMembershipModal={() => navigateToTab('membership')}
        onOpenAuthModal={handleOpenAuthModal}
        onOpenProfileDetailsModal={() => navigateToTab('account')}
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
              toast.success('Application saved to your tracker.');
            }}
            onUpdateActiveApp={handleUpdateActiveApp}
            onAddKeywordWithRescore={handleAddKeywordWithRescore}
            isRescoringAts={isRescoringAts}
            onGoToProfile={() => navigateToTab('profile')}
            initialJob={prefilledJob}
            membershipTier={membershipTier}
            monthlyTailorCount={activeMonthlyCount}
            onOpenMembershipModal={() => navigateToTab('membership')}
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
            onOpenMembershipModal={() => navigateToTab('membership')}
            onTailorForJob={(job) => {
              setPrefilledJob(job);
              navigateToTab('generator');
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
        {/* Dedicated Account Details Page */}
        {activeTab === 'account' && (
          <AccountDetailsPage
            membershipTier={membershipTier}
            applicationsCount={applications.length}
            monthlyTailorCount={activeMonthlyCount}
            outreachCount={outreachRecords.length}
            savedAlertsCount={savedJobAlerts.length}
            onNavigateTab={navigateToTab}
            onOpenAuthModal={handleOpenAuthModal}
          />
        )}

        {/* Dedicated Membership Plans Page */}
        {activeTab === 'membership' && (
          <MembershipPage
            currentTier={membershipTier}
            monthlyTailorCount={activeMonthlyCount}
            isAuthenticated={isAuthenticated}
            userUid={user?.uid}
            userEmail={user?.email || masterProfile?.contact?.email || ''}
            isVerifyingPayment={isVerifyingPaystack}
            verifiedPaymentReceipt={verifiedPaymentReceipt}
            onClearVerifiedReceipt={() => setVerifiedPaymentReceipt(null)}
            onSelectTier={handleSelectMembershipTier}
            onNavigateTab={navigateToTab}
            onOpenAuthModal={handleOpenAuthModal}
          />
        )}
      </main>

      {/* Global Application Footer */}
      <Footer
        activeTab={activeTab}
        setActiveTab={navigateToTab}
        onOpenMembershipModal={() => navigateToTab('membership')}
      />

      {/* Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authModalMode}
      />

      {/* PWA Offline Connectivity Indicator */}
      <OfflineIndicator />
    </div>
  );
}
