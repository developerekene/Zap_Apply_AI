import crypto from 'crypto';

export type PaidMembershipPlan = 'gold' | 'platinum';

export type SupportedPaystackCurrency = 'GBP' | 'NGN' | 'USD' | 'GHS' | 'ZAR' | 'KES';

// Authoritative server-side minor-unit pricing per currency (never trust client amounts)
const PLAN_MINOR_AMOUNTS: Record<SupportedPaystackCurrency, Record<PaidMembershipPlan, number>> = {
  GBP: { gold: 499, platinum: 999 },
  USD: { gold: 649, platinum: 1299 },
  NGN: { gold: 950000, platinum: 1900000 },
  GHS: { gold: 9500, platinum: 19000 },
  ZAR: { gold: 11900, platinum: 23900 },
  KES: { gold: 85000, platinum: 170000 }
};

const SUPPORTED_CURRENCIES = new Set<SupportedPaystackCurrency>([
  'GBP',
  'NGN',
  'USD',
  'GHS',
  'ZAR',
  'KES'
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REFERENCE_REGEX = /^[A-Za-z0-9_-]{6,120}$/;
const UID_REGEX = /^[A-Za-z0-9_-]{4,128}$/;

export function getPaystackCurrency(): SupportedPaystackCurrency {
  const raw = (process.env.PAYSTACK_CURRENCY || 'GBP').trim().toUpperCase();
  if (SUPPORTED_CURRENCIES.has(raw as SupportedPaystackCurrency)) {
    return raw as SupportedPaystackCurrency;
  }
  return 'GBP';
}

export function isPaystackSecretConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY && process.env.PAYSTACK_SECRET_KEY.trim().length > 10);
}

export function isValidPaidPlan(value: unknown): value is PaidMembershipPlan {
  return value === 'gold' || value === 'platinum';
}

export function buildSafeCallbackUrl(rawOriginOrHost: string | undefined, plan: PaidMembershipPlan): string {
  const candidates = [process.env.APP_URL, rawOriginOrHost].filter(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );

  for (const candidate of candidates) {
    try {
      const parsed = new URL(candidate.trim());
      const isHttps = parsed.protocol === 'https:';
      const isLocalHttp =
        parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');

      if (!isHttps && !isLocalHttp) continue;

      const callbackUrl = new URL('/', parsed.origin);
      callbackUrl.searchParams.set('paystack_callback', '1');
      callbackUrl.searchParams.set('plan', plan);
      return callbackUrl.toString();
    } catch {
      // try next candidate
    }
  }

  throw new Error('Could not determine a valid return URL for Paystack checkout.');
}

export interface PaystackInitializeResult {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
  plan: PaidMembershipPlan;
  amount: number;
  currency: SupportedPaystackCurrency;
}

export async function initializePaystackCheckout(params: {
  plan: PaidMembershipPlan;
  email: string;
  uid?: string;
  originUrl?: string;
}): Promise<PaystackInitializeResult> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey) {
    const err = new Error(
      'Paystack is not configured on the server yet. Add PAYSTACK_SECRET_KEY in Settings → Secrets to enable checkout.'
    );
    (err as any).code = 'PAYSTACK_NOT_CONFIGURED';
    throw err;
  }

  const email = params.email.trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    throw new Error('A valid email address is required to start Paystack checkout.');
  }

  const cleanUid =
    typeof params.uid === 'string' && UID_REGEX.test(params.uid.trim()) ? params.uid.trim() : '';

  const currency = getPaystackCurrency();
  const amount = PLAN_MINOR_AMOUNTS[currency][params.plan];
  const reference = `ZAP_${params.plan.toUpperCase()}_${Date.now()}_${crypto
    .randomBytes(6)
    .toString('hex')}`;
  const callbackUrl = buildSafeCallbackUrl(params.originUrl, params.plan);

  const response = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      email,
      amount,
      currency,
      reference,
      callback_url: callbackUrl,
      metadata: {
        plan: params.plan,
        uid: cleanUid,
        source: 'zapapply_web'
      }
    })
  });

  const payload = (await response.json().catch(() => null)) as any;

  if (!response.ok || !payload?.status || !payload?.data?.authorization_url) {
    const providerMessage =
      typeof payload?.message === 'string' && payload.message.trim()
        ? payload.message.trim()
        : 'Paystack could not initialize checkout right now.';
    throw new Error(`Paystack checkout initialization failed: ${providerMessage}`);
  }

  // Strictly validate Paystack redirect URL host to prevent open redirects
  let parsedAuthUrl: URL;
  try {
    parsedAuthUrl = new URL(payload.data.authorization_url);
  } catch {
    throw new Error('Paystack returned an invalid checkout URL.');
  }

  if (
    parsedAuthUrl.protocol !== 'https:' ||
    !(
      parsedAuthUrl.hostname === 'checkout.paystack.com' ||
      parsedAuthUrl.hostname.endsWith('.paystack.com')
    )
  ) {
    throw new Error('Paystack returned an untrusted checkout destination.');
  }

  return {
    authorizationUrl: parsedAuthUrl.toString(),
    accessCode: String(payload.data.access_code || ''),
    reference: String(payload.data.reference || reference),
    plan: params.plan,
    amount,
    currency
  };
}

export interface PaystackVerificationResult {
  verified: true;
  plan: PaidMembershipPlan;
  reference: string;
  amount: number;
  currency: string;
  channel: string;
  paidAt: string;
  customerEmail: string;
  uid?: string;
}

export async function verifyPaystackTransaction(
  reference: string
): Promise<PaystackVerificationResult> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey) {
    const err = new Error(
      'Paystack verification is unavailable because PAYSTACK_SECRET_KEY is not configured.'
    );
    (err as any).code = 'PAYSTACK_NOT_CONFIGURED';
    throw err;
  }

  const cleanRef = reference.trim();
  if (!REFERENCE_REGEX.test(cleanRef)) {
    throw new Error('Invalid Paystack payment reference.');
  }

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(cleanRef)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json'
      }
    }
  );

  const payload = (await response.json().catch(() => null)) as any;

  if (!response.ok || !payload?.status || !payload?.data) {
    const providerMessage =
      typeof payload?.message === 'string' && payload.message.trim()
        ? payload.message.trim()
        : 'Could not verify Paystack transaction.';
    throw new Error(`Paystack verification failed: ${providerMessage}`);
  }

  const tx = payload.data;
  if (tx.status !== 'success') {
    throw new Error(
      `Payment was not completed (status: ${String(tx.status || 'unknown')}). Your plan has not been changed.`
    );
  }

  const metadataPlan = tx.metadata?.plan;
  let plan: PaidMembershipPlan | null = isValidPaidPlan(metadataPlan) ? metadataPlan : null;

  if (!plan) {
    if (cleanRef.startsWith('ZAP_PLATINUM_')) plan = 'platinum';
    else if (cleanRef.startsWith('ZAP_GOLD_')) plan = 'gold';
  }

  if (!plan) {
    throw new Error('Verified payment is missing a valid ZapApply membership plan.');
  }

  const txCurrency = String(tx.currency || getPaystackCurrency()).toUpperCase();
  const expectedAmount = SUPPORTED_CURRENCIES.has(txCurrency as SupportedPaystackCurrency)
    ? PLAN_MINOR_AMOUNTS[txCurrency as SupportedPaystackCurrency][plan]
    : PLAN_MINOR_AMOUNTS.GBP[plan];

  if (typeof tx.amount !== 'number' || tx.amount < expectedAmount) {
    throw new Error('Payment amount did not match the selected membership plan.');
  }

  return {
    verified: true,
    plan,
    reference: String(tx.reference || cleanRef),
    amount: tx.amount,
    currency: txCurrency,
    channel: String(tx.channel || 'paystack'),
    paidAt: String(tx.paid_at || new Date().toISOString()),
    customerEmail: String(tx.customer?.email || ''),
    uid: typeof tx.metadata?.uid === 'string' && tx.metadata.uid ? tx.metadata.uid : undefined
  };
}
