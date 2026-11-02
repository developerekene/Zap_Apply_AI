import React from 'react';
import {
  X,
  User,
  Mail,
  Calendar,
  Crown,
  LogOut,
  ShieldCheck,
  Award,
  Sparkles,
  ArrowUpRight
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store';
import { logoutUser } from '../store/userSlice';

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

  const handleLogout = () => {
    dispatch(logoutUser());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative bg-white border border-slate-200 rounded-3xl max-w-md w-full shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-200">
        {/* Header Bar */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Close user profile"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center space-x-4">
            <img
              src={user.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.email)}`}
              alt={`${user.firstName} ${user.lastName}`}
              className="w-16 h-16 rounded-2xl bg-indigo-600/30 border-2 border-indigo-400/50 shadow-md object-cover shrink-0"
            />
            <div className="space-y-1">
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950">
                <Crown className="w-3 h-3" />
                <span>{user.membershipTier} Member</span>
              </span>
              <h2 className="text-xl font-black text-white">
                {user.firstName} {user.lastName}
              </h2>
              <p className="text-xs text-slate-300 font-medium">{user.email}</p>
            </div>
          </div>
        </div>

        {/* Profile Details Content */}
        <div className="p-6 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-2">
              Account Registration Details
            </h3>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  Full Name
                </span>
                <span className="font-bold text-slate-900">
                  {user.firstName} {user.lastName}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  Email Address
                </span>
                <span className="font-bold text-slate-900">{user.email}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  Date of Registration
                </span>
                <span className="font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                  {user.registrationDate}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Authentication Method
                </span>
                <span className="font-bold text-slate-800 capitalize">
                  {user.provider || 'email'} Sign In
                </span>
              </div>
            </div>
          </div>

          {/* Membership Tier Banner */}
          <div className="bg-gradient-to-r from-indigo-50 via-slate-50 to-amber-50 border border-indigo-200 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-black text-slate-900">
                Active Tier: <span className="uppercase text-indigo-700">{user.membershipTier}</span>
              </p>
              <p className="text-[11px] text-slate-600">
                {user.membershipTier === 'silver'
                  ? 'Upgrade to Gold (£4.99) or Platinum (£9.99) for unlimited tailored applications.'
                  : 'All premium direct web roles & STAR cover letter tools active.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMembershipModal();
              }}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs shadow-xs transition-colors shrink-0 cursor-pointer flex items-center space-x-1"
            >
              <span>Plans</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Log Out Action */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs transition-colors flex items-center justify-center space-x-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Log Out of Account</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
