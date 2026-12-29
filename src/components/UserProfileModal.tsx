import React from 'react';
import {
  X,
  User,
  Mail,
  Calendar,
  Crown,
  LogOut,
  ShieldCheck,
  ArrowUpRight
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store';
import { logoutUser } from '../store/userSlice';
import { signOutFromFirebase } from '../firebase';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenMembershipModal: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  onOpenMembershipModal
}) => {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.user);

  if (!isOpen || !user) return null;

  const handleLogout = async () => {
    try {
      await signOutFromFirebase();
    } catch (err) {
      console.error('Sign out error:', err);
    }
    dispatch(logoutUser());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-profile-modal-title"
    >
      <div className="relative bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-md w-full shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Obsidian Header */}
        <div className="bg-[#0B1120] text-white p-5 sm:p-6 relative border-b border-slate-800 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center absolute top-4 right-4 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Close user profile"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-4 pr-10">
            <img
              src={
                user.avatarUrl ||
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.email)}`
              }
              alt={`${user.firstName} ${user.lastName}`}
              referrerPolicy="no-referrer"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-800 border border-slate-700 object-cover shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-400 flex items-center gap-1">
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <span>{user.membershipTier} Member</span>
              </p>
              <h2
                id="user-profile-modal-title"
                className="font-display text-lg sm:text-xl font-bold text-white truncate"
              >
                {user.firstName} {user.lastName}
              </h2>
              <p className="text-xs text-slate-300 truncate">{user.email}</p>
            </div>
          </div>
        </div>

        {/* Account Details Body */}
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto pb-safe">
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 pb-2.5 border-b border-slate-200">
              Account Details
            </h3>

            <dl className="divide-y divide-slate-200/70 text-xs sm:text-sm">
              <div className="py-2.5 flex items-center justify-between gap-3">
                <dt className="text-slate-500 flex items-center gap-2 shrink-0">
                  <User className="w-4 h-4 text-slate-400" />
                  <span>Full Name</span>
                </dt>
                <dd className="font-semibold text-slate-900 truncate">
                  {user.firstName} {user.lastName}
                </dd>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <dt className="text-slate-500 flex items-center gap-2 shrink-0">
                  <Mail className="w-4 h-4 text-slate-400" />
                  <span>Email</span>
                </dt>
                <dd className="font-semibold text-slate-900 truncate">{user.email}</dd>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <dt className="text-slate-500 flex items-center gap-2 shrink-0">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  <span>Registered</span>
                </dt>
                <dd className="font-mono tabular-nums font-semibold text-blue-700">
                  {user.registrationDate}
                </dd>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <dt className="text-slate-500 flex items-center gap-2 shrink-0">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Sign-In Method</span>
                </dt>
                <dd className="font-semibold text-slate-800">Google</dd>
              </div>
            </dl>
          </div>

          {/* Membership Summary */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-slate-900">
                Active Plan:{' '}
                <span className="uppercase text-blue-600">{user.membershipTier}</span>
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {user.membershipTier === 'silver'
                  ? 'Upgrade to Gold (£4.99/mo) or Platinum (£9.99/mo) for unlimited tailoring.'
                  : 'All premium direct web roles & STAR tools are active.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMembershipModal();
              }}
              className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs sm:text-sm transition-colors shrink-0 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <span>Manage Plan</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
