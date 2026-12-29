import React, { useState, useEffect } from 'react';
import {
  X,
  AlertCircle,
  ShieldCheck,
  CheckCircle2,
  Loader2
} from 'lucide-react';
import { useAppDispatch } from '../store';
import { setAuthUser } from '../store/userSlice';
import { signInWithGoogleAccount } from '../firebase';
import { useToast } from '../context/ToastContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'signup';
  onAuthSuccess?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAuthSuccess
}) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsSubmitting(true);

    try {
      const userRecord = await signInWithGoogleAccount();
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
      toast.success(`Signed in as ${userRecord.firstName}.`);
      if (onAuthSuccess) onAuthSuccess();
      onClose();
    } catch (err: any) {
      const code = err?.code || '';
      const message = err?.message || '';

      if (code === 'auth/popup-closed-by-user') {
        const msg = 'Sign-in was cancelled. Click "Continue with Google" to try again.';
        setError(msg);
        toast.error(msg);
      } else if (code === 'auth/popup-blocked') {
        const msg = 'Your browser blocked the Google sign-in popup. Please allow popups and try again.';
        setError(msg);
        toast.error(msg);
      } else if (code === 'auth/unauthorized-domain') {
        const msg =
          'Sign-in is not yet enabled for this domain. Please try again later or contact support.';
        setError(msg);
        toast.error(msg);
      } else if (
        message.includes('Missing or insufficient permissions') ||
        message.includes('permission-denied')
      ) {
        const msg =
          'Signed in with Google, but we could not save your account profile right now. Please try again.';
        setError(msg);
        toast.error(msg);
      } else {
        if (import.meta.env.DEV) {
          console.warn('Google authentication issue:', err);
        }
        const msg = 'Unable to sign in with Google right now. Please try again.';
        setError(msg);
        toast.error(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-md w-full shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Obsidian Header */}
        <div className="bg-[#0B1120] text-white px-5 py-5 sm:p-6 shrink-0 border-b border-slate-800">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-300">
                Zap Apply Account
              </p>
              <h2
                id="auth-modal-title"
                className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white"
              >
                Sign in with Google
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Authenticate securely with your Google account to upload your CV, match roles, and save your career profile.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
              aria-label="Close authentication modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto pb-safe">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-950 text-xs sm:text-sm">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="font-medium leading-relaxed">{error}</span>
              </div>
            </div>
          )}

          {/* Account Benefits Summary */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Included with your Google account
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Upload and parse PDF, DOCX, or TXT resumes into your Master Profile</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Account details and membership tier synced securely across devices</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>One-tap sign-in with no passwords to remember</span>
              </li>
            </ul>
          </div>

          {/* Primary Google Sign-In CTA */}
          <button
            type="button"
            id="btn-google-auth"
            onClick={handleGoogleSignIn}
            disabled={isSubmitting}
            className="w-full min-h-[48px] flex items-center justify-center gap-3 px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-900 text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 text-blue-600 animate-spin shrink-0" />
                <span>Signing in with Google...</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google</span>
              </>
            )}
          </button>

          <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500 pt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Protected by Google Sign-In</span>
          </div>
        </div>
      </div>
    </div>
  );
};
