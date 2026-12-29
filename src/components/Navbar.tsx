import React, { useState, useRef, useEffect } from 'react';
import {
  Zap,
  FileText,
  Target,
  Layers,
  ChevronDown,
  Briefcase,
  Crown,
  User,
  LogOut,
  LogIn
} from 'lucide-react';
import { MembershipTier } from '../types';
import { useAppSelector, useAppDispatch } from '../store';
import { logoutUser } from '../store/userSlice';
import { signOutFromFirebase } from '../firebase';
import { PWAInstallButton } from './PWAInstallButton';
import { useToast } from '../context/ToastContext';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  totalApplicationsCount: number;
  membershipTier: MembershipTier;
  onOpenMembershipModal: () => void;
  onOpenAuthModal: (mode?: 'login' | 'signup') => void;
  onOpenProfileDetailsModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  totalApplicationsCount,
  membershipTier,
  onOpenMembershipModal,
  onOpenAuthModal,
  onOpenProfileDetailsModal
}) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const { isAuthenticated, user } = useAppSelector((state) => state.user);

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleSelectTab = (tabId: string) => {
    setActiveTab(tabId);
    setProfileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navLinks = [
    { id: 'generator', label: 'Tailor Studio', shortLabel: 'Tailor', icon: Zap },
    { id: 'jobs', label: 'Job Matches', shortLabel: 'Jobs', icon: Briefcase },
    { id: 'profile', label: 'Master Profile', shortLabel: 'Profile', icon: FileText },
    { id: 'ats', label: 'ATS Audit', shortLabel: 'ATS', icon: Target },
    { id: 'tracker', label: 'Tracker', shortLabel: 'Tracker', icon: Layers }
  ];

  const tierLabel =
    membershipTier === 'platinum'
      ? 'Platinum'
      : membershipTier === 'gold'
      ? 'Gold'
      : 'Silver';

  return (
    <>
      {/* Top Navigation Bar — Clean 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleSelectTab('generator')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer group min-h-[44px]"
          >
            <span className="w-8 h-8 rounded-lg bg-[#0B1120] group-hover:bg-blue-600 transition-colors duration-200 flex items-center justify-center text-white">
              <Zap className="w-4 h-4 fill-current" />
            </span>
            <span className="font-display font-extrabold text-lg tracking-tight text-slate-950">
              Zap<span className="text-blue-600">Apply</span>
            </span>
          </button>

          {/* Zone 2: 5 Clean Single-Line Text Navigation Links (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 lg:gap-8"
          >
            {navLinks.map((link) => {
              const isActive = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  id={`nav-tab-${link.id}`}
                  type="button"
                  onClick={() => handleSelectTab(link.id)}
                  className={`relative py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'text-slate-950 font-semibold'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <span>{link.label}</span>
                  {link.id === 'tracker' && totalApplicationsCount > 0 && (
                    <span className="font-mono tabular-nums text-xs text-blue-600 font-semibold">
                      ({totalApplicationsCount})
                    </span>
                  )}
                  <span
                    className={`absolute bottom-0 left-0 right-0 h-0.5 rounded-full transition-opacity duration-200 ${
                      isActive ? 'bg-blue-600 opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: PWA Install + Account Profile Trigger & Dropdown */}
          <div className="relative flex items-center gap-2 shrink-0" ref={profileRef}>
            <PWAInstallButton compact />
            <button
              type="button"
              id="btn-profile-dropdown"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              aria-expanded={profileMenuOpen}
              aria-haspopup="menu"
              aria-label="Account and membership menu"
              className="flex items-center gap-2.5 min-h-[44px] pl-2 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isAuthenticated && user ? (
                <>
                  <img
                    src={
                      user.avatarUrl ||
                      `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.email)}`
                    }
                    alt={user.firstName}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-lg bg-slate-100 object-cover shrink-0"
                  />
                  <span className="text-sm font-semibold text-slate-900 max-w-[100px] truncate hidden sm:inline">
                    {user.firstName}
                  </span>
                </>
              ) : (
                <>
                  <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </span>
                  <span className="text-sm font-semibold text-slate-800 hidden sm:inline">
                    Account
                  </span>
                </>
              )}
              <span className="hidden lg:inline text-xs font-medium text-slate-400">·</span>
              <span
                className={`hidden lg:inline text-xs font-semibold ${
                  membershipTier === 'platinum'
                    ? 'text-purple-700'
                    : membershipTier === 'gold'
                    ? 'text-amber-700'
                    : 'text-slate-600'
                }`}
              >
                {tierLabel}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform duration-150 ${
                  profileMenuOpen ? 'rotate-180 text-slate-700' : ''
                }`}
              />
            </button>

            {/* Profile Dropdown Menu */}
            {profileMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-72 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-xl shadow-slate-900/10 border border-slate-200 overflow-hidden z-50"
              >
                {isAuthenticated && user ? (
                  <>
                    <div className="px-4 py-3.5 bg-slate-50 border-b border-slate-200/80">
                      <div className="flex items-center gap-3">
                        <img
                          src={
                            user.avatarUrl ||
                            `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.email)}`
                          }
                          alt={user.firstName}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-xl bg-white border border-slate-200 object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-950 truncate">
                            {user.firstName} {user.lastName}
                          </p>
                          <p className="text-xs text-slate-500 truncate">{user.email}</p>
                          <p className="text-xs font-medium text-blue-700 mt-0.5">
                            {tierLabel} plan
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="p-2 space-y-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onOpenProfileDetailsModal();
                        }}
                        className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors text-left cursor-pointer ${
                          activeTab === 'account'
                            ? 'bg-blue-50 text-blue-700 font-semibold'
                            : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950'
                        }`}
                      >
                        <User
                          className={`w-4 h-4 shrink-0 ${
                            activeTab === 'account' ? 'text-blue-600' : 'text-slate-500'
                          }`}
                        />
                        <span>Account details</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onOpenMembershipModal();
                        }}
                        className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors text-left cursor-pointer ${
                          activeTab === 'membership'
                            ? 'bg-amber-50 text-amber-950 font-semibold'
                            : 'text-slate-700 hover:bg-amber-50 hover:text-amber-950'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Crown className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>Membership plans</span>
                        </span>
                        <span className="text-xs font-mono tabular-nums text-amber-700 font-semibold">
                          {membershipTier === 'silver' ? '£4.99+' : tierLabel}
                        </span>
                      </button>

                      <div className="my-1 border-t border-slate-100" />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={async () => {
                          setProfileMenuOpen(false);
                          try {
                            await signOutFromFirebase();
                            dispatch(logoutUser());
                            toast.success('Signed out of your Google account.');
                            if (activeTab === 'account') {
                              handleSelectTab('generator');
                            }
                          } catch (err) {
                            if (import.meta.env.DEV) {
                              console.error('Sign out error:', err);
                            }
                            toast.error('Could not sign out right now. Please try again.');
                          }
                        }}
                        className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-700 hover:bg-rose-50 transition-colors text-left cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>Log out</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="p-2 space-y-1">
                    <div className="px-3 py-2 border-b border-slate-100 mb-1">
                      <p className="text-sm font-bold text-slate-950">Welcome to ZapApply</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Sign in to upload your CV and save applications.
                      </p>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenAuthModal('login');
                      }}
                      className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors text-left cursor-pointer"
                    >
                      <LogIn className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>Sign in with Google</span>
                    </button>

                    <div className="my-1 border-t border-slate-100" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenProfileDetailsModal();
                      }}
                      className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors text-left cursor-pointer ${
                        activeTab === 'account'
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950'
                      }`}
                    >
                      <User className="w-4 h-4 text-slate-500 shrink-0" />
                      <span>Account details</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenMembershipModal();
                      }}
                      className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors text-left cursor-pointer ${
                        activeTab === 'membership'
                          ? 'bg-amber-50 text-amber-950 font-semibold'
                          : 'text-slate-800 hover:bg-amber-50 hover:text-amber-950'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Crown className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Membership plans</span>
                      </span>
                      <span className="text-xs font-mono tabular-nums font-semibold text-amber-700">
                        £4.99
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = activeTab === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleSelectTab(link.id)}
                className={`relative flex flex-col items-center justify-center min-h-[48px] py-1 px-1 rounded-xl transition-colors duration-150 cursor-pointer ${
                  isActive ? 'text-blue-600' : 'text-slate-500 active:text-slate-900'
                }`}
              >
                <span className="relative flex items-center justify-center">
                  <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                  {link.id === 'tracker' && totalApplicationsCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-blue-600 text-white text-[10px] font-mono tabular-nums font-semibold flex items-center justify-center">
                      {totalApplicationsCount > 9 ? '9+' : totalApplicationsCount}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[11px] leading-none mt-1.5 whitespace-nowrap ${
                    isActive ? 'font-bold text-blue-600' : 'font-medium text-slate-600'
                  }`}
                >
                  {link.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
