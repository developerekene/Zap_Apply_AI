import React, { useState } from 'react';
import {
  ShieldCheck,
  Check,
  Sparkles,
  Crown,
  CreditCard,
  X,
  Lock,
  CheckCircle2
} from 'lucide-react';
import { MembershipTier, MembershipPlan } from '../types';

interface MembershipModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTier: MembershipTier;
  onSelectTier: (tier: MembershipTier) => void;
}

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: 'silver',
    name: 'Silver Mode',
    price: 'Free',
    priceNumber: 0,
    period: 'forever',
    badge: 'Standard',
    description: 'Essential toolkit for starting your job search and drafting ATS-ready resumes.',
    features: [
      '2 Tailored CVs & Resumes / month',
      'Master Profile Experience Vault',
      'Direct Company Career Search (Top roles)',
      'Specialist Recruitment Agency Directory',
      'Standard ATS Vector PDF Downloads'
    ],
    buttonLabel: 'Switch to Silver (Free)'
  },
  {
    id: 'gold',
    name: 'Gold Member',
    price: '£4.99',
    priceNumber: 4.99,
    period: 'month',
    badge: 'Most Popular',
    description: 'High-velocity job hunt suite with unlimited tailored applications and direct company search.',
    features: [
      'Unlimited 1-Click Tailored CVs & Resumes',
      'Unlimited Custom Cover Letters & STAR Statements',
      'Automated Direct Company Website Role Matching',
      'Specialist Recruiter 1-Click Outreach Email Links',
      'Full ATS Keyword Optimization & Scoring Audit',
      'Application Pipeline Tracker with Status Logs'
    ],
    highlight: true,
    buttonLabel: 'Upgrade to Gold (£4.99/mo)'
  },
  {
    id: 'platinum',
    name: 'Platinum VIP',
    price: '£9.99',
    priceNumber: 9.99,
    period: 'month',
    badge: 'VIP Elite',
    description: 'The executive package with priority AI tailoring, recruiter outreach, and interview prep.',
    features: [
      'Everything in Gold Included',
      'Priority AI Engine (Ultra-Fast Response Times)',
      'Executive & C-Suite Leadership Tone Tuning',
      'Automated Recruiter Outreach Message Generator',
      'Automated Interview Q&A + STAR Prep for Every Job',
      'Dedicated Job Search Strategy & Insights'
    ],
    buttonLabel: 'Upgrade to Platinum (£9.99/mo)'
  }
];

export const MembershipModal: React.FC<MembershipModalProps> = ({
  isOpen,
  onClose,
  currentTier,
  onSelectTier
}) => {
  const [selectedPlan, setSelectedPlan] = useState<MembershipTier | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState<MembershipTier | null>(null);

  if (!isOpen) return null;

  const handleStartCheckout = (tier: MembershipTier) => {
    if (tier === currentTier) {
      onClose();
      return;
    }
    if (tier === 'silver') {
      onSelectTier('silver');
      setCheckoutSuccess('silver');
      return;
    }
    setSelectedPlan(tier);
  };

  const handleConfirmPayment = () => {
    if (!selectedPlan) return;
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      onSelectTier(selectedPlan);
      setCheckoutSuccess(selectedPlan);
      setSelectedPlan(null);
    }, 1000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 md:p-6 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="membership-modal-title"
    >
      <div className="relative bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-5xl w-full shadow-2xl flex flex-col max-h-[92vh] sm:max-h-[90vh] overflow-hidden">
        {/* Sticky Obsidian Header */}
        <div className="bg-[#0B1120] text-white px-5 py-4 sm:px-7 sm:py-6 shrink-0 border-b border-slate-800">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-400 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5" />
                <span>Zap Apply Membership</span>
              </p>
              <h2
                id="membership-modal-title"
                className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white"
              >
                Choose Your Career Growth Plan
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 hidden sm:block">
                Tailor applications faster, discover direct company vacancies, and reach specialist recruiters. Cancel or switch anytime.
              </p>
            </div>

            <button
              type="button"
              id="btn-close-membership-header"
              onClick={onClose}
              className="min-w-[42px] min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
              aria-label="Close membership modal"
            >
              <X className="w-5 h-5" />
              <span className="text-xs font-semibold hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1 p-4 sm:p-6 md:p-8 space-y-5 overscroll-contain bg-[#F6F8FB]">
          {/* Success Confirmation */}
          {checkoutSuccess && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
                <div>
                  <p className="text-sm font-bold">
                    {checkoutSuccess === 'silver'
                      ? 'Switched to Silver (Free Mode)'
                      : `Welcome to Zap ${checkoutSuccess.toUpperCase()}!`}
                  </p>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    {checkoutSuccess === 'silver'
                      ? 'Your account is now on the free tier.'
                      : 'Your membership is active. Unlimited tailoring, direct company roles, and recruiter outreach are unlocked.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutSuccess(null)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-900 hover:bg-emerald-100 shrink-0 cursor-pointer self-end sm:self-auto"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Checkout Confirmation Drawer */}
          {selectedPlan && (
            <div className="p-4 sm:p-6 bg-white border-2 border-blue-600 rounded-2xl space-y-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-blue-600 shrink-0" />
                  <h3 className="font-display text-base font-bold text-slate-950">
                    Confirm Upgrade to {selectedPlan === 'gold' ? 'Gold (£4.99/mo)' : 'Platinum (£9.99/mo)'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPlan(null)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Billing Summary
                  </p>
                  <div className="flex justify-between text-xs sm:text-sm text-slate-600">
                    <span>Selected Plan</span>
                    <span className="font-semibold text-slate-900 uppercase">{selectedPlan} Monthly</span>
                  </div>
                  <div className="flex justify-between text-xs sm:text-sm text-slate-600">
                    <span>Total Due Now</span>
                    <span className="font-mono tabular-nums font-bold text-blue-600">
                      {selectedPlan === 'gold' ? '£4.99' : '£9.99'} / mo
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 pt-1">Cancel anytime, zero lock-in.</p>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Instant Unlocks
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Unlimited Tailored CVs &amp; Cover Letters</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Direct Company Website Roles &amp; Links</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Specialist Headhunters &amp; Outreach Mail</span>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedPlan(null)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Back to Plans
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPayment}
                  disabled={isProcessing}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-xs disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isProcessing ? (
                    <>
                      <Sparkles className="w-4 h-4 animate-spin" />
                      <span>Activating Plan...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Pay {selectedPlan === 'gold' ? '£4.99' : '£9.99'} &amp; Unlock</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Pricing Plans Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
            {MEMBERSHIP_PLANS.map((plan) => {
              const isCurrent = currentTier === plan.id;
              const isGold = plan.id === 'gold';
              const isPlatinum = plan.id === 'platinum';

              return (
                <div
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 sm:p-6 transition-all ${
                    isCurrent
                      ? 'border-blue-600 ring-2 ring-blue-600/15 bg-white shadow-md'
                      : isGold
                      ? 'border-amber-400 bg-white shadow-md'
                      : 'border-slate-200/80 bg-white shadow-xs'
                  }`}
                >
                  <div className="space-y-4">
                    {/* Plan Header */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-bold uppercase tracking-[0.12em] ${
                            isPlatinum
                              ? 'text-blue-700'
                              : isGold
                              ? 'text-amber-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {plan.name}
                        </span>
                        <span className="font-semibold text-[11px] text-slate-500">
                          {isCurrent ? (
                            <span className="text-blue-600 font-bold">Active Plan</span>
                          ) : (
                            plan.badge
                          )}
                        </span>
                      </div>

                      <div className="flex items-baseline gap-1">
                        <span className="font-mono tabular-nums text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight">
                          {plan.price}
                        </span>
                        {plan.priceNumber > 0 && (
                          <span className="text-xs sm:text-sm text-slate-500 font-medium">
                            /{plan.period}
                          </span>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {plan.description}
                      </p>
                    </div>

                    {/* Feature List */}
                    <div className="border-t border-slate-100 pt-4">
                      <ul className="space-y-2.5">
                        {plan.features.map((feat, fIdx) => (
                          <li
                            key={fIdx}
                            className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 leading-snug"
                          >
                            <Check
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                isPlatinum
                                  ? 'text-blue-600'
                                  : isGold
                                  ? 'text-amber-600'
                                  : 'text-slate-400'
                              }`}
                            />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* CTA Button */}
                  <div className="pt-5 mt-5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleStartCheckout(plan.id)}
                      className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        isCurrent
                          ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                          : isGold
                          ? 'bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold'
                          : isPlatinum
                          ? 'bg-blue-600 hover:bg-blue-700 text-white'
                          : 'bg-slate-900 hover:bg-slate-800 text-white'
                      }`}
                    >
                      {isCurrent ? 'Current Plan' : plan.buttonLabel}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Security Footer Line */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 text-center sm:text-left">
            <div className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Encrypted checkout · Instant activation · Cancel anytime</span>
            </div>
            <span>Visa · Mastercard · Amex · Apple Pay · PayPal</span>
          </div>
        </div>

        {/* Sticky Bottom Close Footer */}
        <div className="px-4 py-3.5 sm:px-6 bg-white border-t border-slate-200 flex items-center justify-between gap-3 shrink-0 pb-safe">
          <p className="text-xs text-slate-500 hidden sm:block">
            Current Tier: <strong className="text-slate-900 uppercase">{currentTier}</strong>
          </p>

          <button
            type="button"
            id="btn-close-membership-footer"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ml-auto"
          >
            <X className="w-4 h-4 text-slate-500" />
            <span>Close</span>
          </button>
        </div>
      </div>
    </div>
  );
};
