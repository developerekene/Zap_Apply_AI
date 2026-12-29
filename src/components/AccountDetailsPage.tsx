import React from 'react';
import {
  User,
  Mail,
  Calendar,
  Crown,
  LogOut,
  ShieldCheck,
  ArrowUpRight,
  ArrowLeft,
  Cloud,
  FileText,
  Layers,
  Bell,
  UserCheck,
  LogIn
} from 'lucide-react';
import { MembershipTier } from '../types';
import { useAppDispatch, useAppSelector } from '../store';
import { logoutUser } from '../store/userSlice';
import { signOutFromFirebase } from '../firebase';
import { useToast } from '../context/ToastContext';

interface AccountDetailsPageProps {
  membershipTier: MembershipTier;
  applicationsCount: number;
  monthlyTailorCount: number;
  outreachCount: number;
  savedAlertsCount: number;
  onNavigateTab: (tab: string) => void;
  onOpenAuthModal: (mode?: 'login' | 'signup') => void;
}

export const AccountDetailsPage: React.FC<AccountDetailsPageProps> = ({
  membershipTier,
  applicationsCount,
  monthlyTailorCount,
  outreachCount,
  savedAlertsCount,
  onNavigateTab,
  onOpenAuthModal
}) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const { isAuthenticated, user } = useAppSelector((state) => state.user);

  const handleLogout = async () => {
    try {
      await signOutFromFirebase();
      dispatch(logoutUser());
      toast.success('Signed out of your Google account.');
      onNavigateTab('generator');
    } catch {
      toast.error('Could not sign out right now. Please try again.');
    }
  };

  if (!isAuthenticated || !user) {
    return (
      <div className="space-y-6 max-w-2xl mx-auto">
        <button
          type="button"
          onClick={() => onNavigateTab('generator')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-950 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Tailor Studio</span>
        </button>

        <section className="bg-white border border-slate-200/80 rounded-3xl p-8 sm:p-12 text-center space-y-5 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#0B1120] text-white flex items-center justify-center mx-auto">
            <User className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-slate-950">
              Sign in to view your Account Details
            </h1>
            <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
              Sign in with Google to sync your Master Profile, tailored CVs, job alerts, and membership plan securely across devices.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOpenAuthModal('login')}
              className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign in with Google</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('membership')}
              className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
            >
              <Crown className="w-4 h-4 text-amber-600" />
              <span>View Membership Plans</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  const tierLabel =
    membershipTier === 'platinum'
      ? 'Platinum VIP'
      : membershipTier === 'gold'
      ? 'Gold Member'
      : 'Silver Mode (Free)';

  return (
    <div className="space-y-6">
      {/* Back Navigation */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigateTab('generator')}
          className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-950 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Tailor Studio</span>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Log Out</span>
        </button>
      </div>

      {/* Obsidian Account Hero */}
      <section className="bg-[#0B1120] text-white border border-slate-800 rounded-2xl sm:rounded-3xl p-6 sm:p-8 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
            <img
              src={
                user.avatarUrl ||
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.email)}`
              }
              alt={`${user.firstName} ${user.lastName}`}
              referrerPolicy="no-referrer"
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-800 border border-slate-700 object-cover shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-400 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <span>{tierLabel}</span>
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white truncate">
                {user.firstName} {user.lastName}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 truncate">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab('profile')}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-4 h-4 text-blue-300" />
              <span>Master Profile</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('membership')}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              <span>Manage Membership</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Workspace Snapshot KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            label: 'Saved Applications',
            value: String(applicationsCount),
            sub: 'Synced in tracker',
            icon: Layers,
            action: () => onNavigateTab('tracker')
          },
          {
            label: 'Tailored This Month',
            value: membershipTier === 'silver' ? `${Math.min(monthlyTailorCount, 2)}/2` : String(monthlyTailorCount),
            sub: membershipTier === 'silver' ? 'Silver free quota' : 'Unlimited active',
            icon: FileText,
            action: () => onNavigateTab('generator')
          },
          {
            label: 'Recruiter Outreach',
            value: String(outreachCount),
            sub: 'Agencies tracked',
            icon: UserCheck,
            action: () => onNavigateTab('tracker')
          },
          {
            label: 'Saved Job Alerts',
            value: String(savedAlertsCount),
            sub: 'Active search alerts',
            icon: Bell,
            action: () => onNavigateTab('jobs')
          }
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.action}
              className="text-left bg-white border border-slate-200/80 hover:border-blue-300 rounded-2xl p-4 sm:p-5 shadow-xs transition-all space-y-2 cursor-pointer"
            >
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[11px] font-semibold uppercase tracking-wider">{card.label}</span>
                <Icon className="w-4 h-4 text-blue-600 shrink-0" />
              </div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-950">
                {card.value}
              </p>
              <p className="text-xs text-slate-500">{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Main Account Details & Membership Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Identity & Security Card */}
        <section className="lg:col-span-2 bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-5 sm:p-7 shadow-xs space-y-4">
          <div className="pb-3.5 border-b border-slate-100">
            <h2 className="font-display text-lg font-bold text-slate-950">Account Information</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Verified details synced directly with your Google Firebase account.
            </p>
          </div>

          <dl className="divide-y divide-slate-100 text-sm">
            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
              <dt className="text-slate-500 flex items-center gap-2">
                <User className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Full Name</span>
              </dt>
              <dd className="font-semibold text-slate-950">
                {user.firstName} {user.lastName}
              </dd>
            </div>

            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
              <dt className="text-slate-500 flex items-center gap-2">
                <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Email Address</span>
              </dt>
              <dd className="font-semibold text-slate-950 break-all">{user.email}</dd>
            </div>

            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
              <dt className="text-slate-500 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Member Since</span>
              </dt>
              <dd className="font-mono tabular-nums font-semibold text-blue-700">
                {user.registrationDate}
              </dd>
            </div>

            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
              <dt className="text-slate-500 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Authentication Provider</span>
              </dt>
              <dd className="font-semibold text-slate-900">Google Sign-In</dd>
            </div>

            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
              <dt className="text-slate-500 flex items-center gap-2">
                <Cloud className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Cross-Device Cloud Sync</span>
              </dt>
              <dd className="font-semibold text-emerald-700">Active (Firestore)</dd>
            </div>
          </dl>
        </section>

        {/* Active Subscription Summary Card */}
        <section className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-5 sm:p-7 shadow-xs flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-600">
              <Crown className="w-4 h-4" />
              <span>Subscription Plan</span>
            </div>

            <h2 className="font-display text-2xl font-bold text-slate-950 capitalize">
              {membershipTier} Plan
            </h2>

            <p className="text-sm text-slate-600 leading-relaxed">
              {membershipTier === 'silver'
                ? 'You are on the free Silver plan with 2 tailored applications per month. Upgrade anytime for unlimited tailoring, interview prep kits, and full pipeline analytics.'
                : membershipTier === 'gold'
                ? 'Gold Member benefits are active — unlimited tailored CVs, Cover Letters, STAR Statements, Word exports, and live ATS re-scoring.'
                : 'Platinum VIP is active — every feature including tailored Interview Prep Kits and executive CV templates is unlocked.'}
            </p>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigateTab('membership')}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <span>View &amp; Change Plan</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-sm font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
