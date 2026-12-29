import React, { useState } from 'react';
import {
  Check,
  Crown,
  Lock,
  ArrowLeft,
  User,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ArrowRight
} from 'lucide-react';
import PaystackPop from '@paystack/inline-js';
import { MembershipTier } from '../types';
import { MEMBERSHIP_PLANS } from './MembershipModal';
import { useToast } from '../context/ToastContext';
import { MembershipPaymentMetadata } from '../firebase';

export interface VerifiedPaymentReceipt {
  plan: 'gold' | 'platinum';
  reference: string;
  channel: string;
  amount: number;
  currency: string;
  paidAt: string;
  syncedToFirebase: boolean;
}

interface MembershipPageProps {
  currentTier: MembershipTier;
  monthlyTailorCount?: number;
  isAuthenticated: boolean;
  userUid?: string;
  userEmail?: string;
  isVerifyingPayment?: boolean;
  verifiedPaymentReceipt?: VerifiedPaymentReceipt | null;
  onClearVerifiedReceipt?: () => void;
  onSelectTier: (
    tier: MembershipTier,
    payment?: MembershipPaymentMetadata
  ) => Promise<void> | void;
  onNavigateTab: (tab: string) => void;
  onOpenAuthModal: (mode?: 'login' | 'signup') => void;
}

export const MembershipPage: React.FC<MembershipPageProps> = ({
  currentTier,
  monthlyTailorCount = 0,
  isAuthenticated,
  userUid,
  userEmail = '',
  isVerifyingPayment = false,
  verifiedPaymentReceipt = null,
  onClearVerifiedReceipt,
  onSelectTier,
  onNavigateTab,
  onOpenAuthModal
}) => {
  const toast = useToast();
  const paystackPublicKey = (import.meta.env.VITE_PAYSTACK_PUBLIC_KEY || '').trim();

  const [redirectingPlan, setRedirectingPlan] = useState<MembershipTier | null>(null);
  const [setupNotice, setSetupNotice] = useState<string | null>(null);

  const launchInlinePaystackFallback = (tier: 'gold' | 'platinum', email: string) => {
    const amountPence = tier === 'gold' ? 499 : 999;
    const reference = `ZAP_${tier.toUpperCase()}_${Date.now()}`;

    try {
      const paystack = new PaystackPop();
      paystack.newTransaction({
        key: paystackPublicKey,
        email,
        amount: amountPence,
        currency: 'GBP',
        reference,
        onSuccess: async (transaction: any) => {
          setRedirectingPlan(null);
          await onSelectTier(tier, {
            provider: 'paystack',
            reference: String(transaction?.reference || reference),
            channel: 'paystack_inline',
            amount: amountPence,
            currency: 'GBP',
            paidAt: new Date().toISOString()
          });
        },
        onCancel: () => {
          setRedirectingPlan(null);
          toast.error('Paystack checkout was cancelled before payment completed.');
        }
      });
    } catch {
      setRedirectingPlan(null);
      toast.error('Could not open Paystack checkout. Please try again.');
    }
  };

  const handlePlanClick = async (tier: MembershipTier) => {
    setSetupNotice(null);

    if (tier === currentTier) {
      toast.success(`You are already on the ${tier.toUpperCase()} plan.`);
      return;
    }

    if (tier === 'silver') {
      await onSelectTier('silver');
      return;
    }

    if (!isAuthenticated || !userEmail) {
      toast.error('Please sign in with Google first so your upgraded plan saves to Firebase.');
      onOpenAuthModal('login');
      return;
    }

    setRedirectingPlan(tier);
    if (onClearVerifiedReceipt) onClearVerifiedReceipt();

    try {
      const response = await fetch('/api/payments/paystack/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: tier,
          email: userEmail,
          uid: userUid
        })
      });

      const payload = await response.json().catch(() => null);

      if (response.ok && payload?.success && payload?.data?.authorizationUrl) {
        const authUrl = String(payload.data.authorizationUrl);
        if (authUrl.startsWith('https://')) {
          toast.success(`Redirecting to Paystack for ${tier.toUpperCase()} checkout...`);
          window.location.assign(authUrl);
          return;
        }
      }

      // If server secret key isn't configured yet, seamlessly fall back to public key Paystack inline if present
      if (payload?.code === 'PAYSTACK_NOT_CONFIGURED' && paystackPublicKey) {
        launchInlinePaystackFallback(tier, userEmail);
        return;
      }

      setRedirectingPlan(null);
      const errMsg =
        payload?.error ||
        'Could not launch Paystack checkout right now. Please try again shortly.';

      if (payload?.code === 'PAYSTACK_NOT_CONFIGURED') {
        setSetupNotice(errMsg);
      }
      toast.error(errMsg);
    } catch {
      if (paystackPublicKey) {
        launchInlinePaystackFallback(tier, userEmail);
        return;
      }
      setRedirectingPlan(null);
      toast.error('Network error while connecting to Paystack. Please try again.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb Bar */}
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
          onClick={() => onNavigateTab('account')}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
        >
          <User className="w-4 h-4 text-slate-500" />
          <span>Account Details</span>
        </button>
      </div>

      {/* Paystack Return Verification Progress Banner */}
      {isVerifyingPayment && (
        <section className="p-5 sm:p-6 rounded-2xl bg-blue-50 border border-blue-200 text-blue-950 flex items-center gap-3.5 shadow-xs">
          <Loader2 className="w-6 h-6 text-blue-600 animate-spin shrink-0" />
          <div>
            <h2 className="font-display text-base font-bold">
              Verifying Your Paystack Payment...
            </h2>
            <p className="text-xs sm:text-sm text-blue-800/80 mt-0.5">
              Confirming your transaction with Paystack and activating your plan in Firebase.
            </p>
          </div>
        </section>
      )}

      {/* Verified Payment Receipt Banner */}
      {!isVerifyingPayment && verifiedPaymentReceipt && (
        <section className="p-5 sm:p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="font-display text-base sm:text-lg font-bold">
                Payment Confirmed — {verifiedPaymentReceipt.plan.toUpperCase()} Plan Active
              </h2>
              <p className="text-xs sm:text-sm text-emerald-900/85">
                Ref:{' '}
                <span className="font-mono font-semibold">{verifiedPaymentReceipt.reference}</span>
                {verifiedPaymentReceipt.channel ? ` · Paid via ${verifiedPaymentReceipt.channel}` : ''}
                {verifiedPaymentReceipt.syncedToFirebase ? ' · Updated in Firebase' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab('generator')}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Start Tailoring</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Paystack Key Setup Notice (only shown if server secret key is missing) */}
      {setupNotice && (
        <section className="p-4 sm:p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950 flex items-start gap-3 shadow-xs">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm">
            <p className="font-bold">Paystack Server Key Needed</p>
            <p className="leading-relaxed text-rose-900/85">
              {setupNotice} Add <code className="px-1.5 py-0.5 rounded bg-white border border-rose-200 font-mono text-xs">PAYSTACK_SECRET_KEY</code> (from your Paystack Dashboard &rarr; Settings &rarr; API Keys &amp; Webhooks) in AI Studio <strong>Settings &rarr; Secrets</strong>, then click Upgrade again.
            </p>
          </div>
        </section>
      )}

      {/* Obsidian Membership Hero */}
      <section className="bg-[#0B1120] text-white border border-slate-800 rounded-2xl sm:rounded-3xl p-6 sm:p-8 lg:p-10 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-400 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" />
              <span>Zap Apply Membership Plans</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white">
              Choose Your Career Growth Plan
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Click Gold or Platinum to go straight to Paystack checkout where you can choose Card, Bank Transfer, Apple Pay, or USSD. Once paid, you return automatically to ZapApply with your plan activated in Firebase.
            </p>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-2xl p-4 sm:p-5 min-w-[240px] space-y-1.5 shrink-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Your Active Tier
            </p>
            <p className="font-display text-xl font-bold text-white uppercase">{currentTier}</p>
            <p className="text-xs font-mono tabular-nums text-blue-300">
              {currentTier === 'silver'
                ? `${Math.min(monthlyTailorCount, 2)} / 2 free tailorings used this month`
                : `${monthlyTailorCount} tailored this month · Unlimited`}
            </p>
          </div>
        </div>
      </section>

      {/* 3-Column Pricing Plans Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {MEMBERSHIP_PLANS.map((plan) => {
          const isCurrent = currentTier === plan.id;
          const isGold = plan.id === 'gold';
          const isPlatinum = plan.id === 'platinum';
          const isRedirecting = redirectingPlan === plan.id;

          return (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-2xl sm:rounded-3xl border p-6 sm:p-7 transition-all ${
                isCurrent
                  ? 'border-blue-600 ring-2 ring-blue-600/15 bg-white shadow-md'
                  : isGold
                  ? 'border-amber-400 bg-white shadow-md'
                  : 'border-slate-200/80 bg-white shadow-xs'
              }`}
            >
              <div className="space-y-4">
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

                  {plan.id === 'silver' && (
                    <p className="text-xs font-mono tabular-nums text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5">
                      This month:{' '}
                      <strong className="text-slate-900">
                        {Math.min(monthlyTailorCount, 2)} / 2
                      </strong>{' '}
                      free tailorings used
                    </p>
                  )}
                </div>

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

              <div className="pt-5 mt-5 border-t border-slate-100">
                <button
                  type="button"
                  id={`btn-select-plan-${plan.id}`}
                  disabled={redirectingPlan !== null || isVerifyingPayment}
                  onClick={() => handlePlanClick(plan.id)}
                  className={`w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed ${
                    isCurrent
                      ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                      : isGold
                      ? 'bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold'
                      : isPlatinum
                      ? 'bg-blue-600 hover:bg-blue-700 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  {isRedirecting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>Opening Paystack...</span>
                    </>
                  ) : isCurrent ? (
                    <span>Current Plan</span>
                  ) : (
                    <>
                      <span>{plan.buttonLabel}</span>
                      {plan.id !== 'silver' && <ExternalLink className="w-3.5 h-3.5 shrink-0" />}
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Security & Payment Providers Footer Line */}
      <div className="bg-white border border-slate-200/80 rounded-2xl px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 text-center sm:text-left">
        <div className="flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>Secured by Paystack · Choose Card, Bank Transfer, Apple Pay, or USSD · Instant Firebase activation</span>
        </div>
        <span className="font-semibold text-slate-700">Paystack Checkout</span>
      </div>
    </div>
  );
};
