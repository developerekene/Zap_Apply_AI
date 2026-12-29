import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported, Analytics } from 'firebase/analytics';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User as FirebaseUser
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  Firestore
} from 'firebase/firestore';
import {
  MembershipTier,
  ResumeData,
  TailoredApplication,
  OutreachRecord,
  SavedJobAlert,
  MonthlyQuotaUsage
} from './types';

// Keep existing config & helpers intact...


// User-provided Firebase configuration
const firebaseConfig = {
  apiKey: 'AIzaSyBiMIbVyYnEN94MuJVLQPSHd0QWHxeFL-Q',
  authDomain: 'systems-0ne.firebaseapp.com',
  projectId: 'systems-0ne',
  storageBucket: 'systems-0ne.firebasestorage.app',
  messagingSenderId: '172003627306',
  appId: '1:172003627306:web:068e88235be8e6f6bc8e53',
  measurementId: 'G-65E21C4W5X'
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Force HTTPS long-polling so Cloud Firestore connects reliably in preview iframes & restricted proxies
let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(app, {
    experimentalForceLongPolling: true
  });
} catch {
  firestoreInstance = getFirestore(app);
}
export const db = firestoreInstance;

// Initialize Google Analytics safely in supported browser environments
export let analytics: Analytics | null = null;
isSupported()
  .then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  })
  .catch(() => {
    analytics = null;
  });

// Google-only authentication provider
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Structured Firestore error handling
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isFirestoreOfflineError(error: unknown): boolean {
  const code = typeof (error as any)?.code === 'string' ? (error as any).code : '';
  const message = error instanceof Error ? error.message : String(error || '');
  return (
    code === 'unavailable' ||
    /client is offline|could not reach cloud firestore|backend didn't respond|network/i.test(message)
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  if (import.meta.env.DEV && !isFirestoreOfflineError(error)) {
    console.warn('Firestore Error:', JSON.stringify(errInfo));
  }
  throw new Error(JSON.stringify(errInfo));
}

export interface AuthenticatedUserRecord {
  uid: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  registrationDate: string;
  membershipTier: MembershipTier;
  avatarUrl?: string;
  provider: 'google';
}

const getFormattedDeviceDate = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const parseNameParts = (displayName: string | null, email: string | null) => {
  if (displayName && displayName.trim()) {
    const parts = displayName.trim().split(/\s+/);
    const firstName = parts[0] || 'User';
    const lastName = parts.slice(1).join(' ') || 'Member';
    return { firstName, lastName, fullDisplay: displayName.trim() };
  }
  const handle = (email || 'user@gmail.com').split('@')[0];
  const segments = handle.split(/[._-]/).filter(Boolean);
  const first = segments[0] || 'User';
  const last = segments[1] || 'Member';
  const firstName = first.charAt(0).toUpperCase() + first.slice(1);
  const lastName = last.charAt(0).toUpperCase() + last.slice(1);
  return { firstName, lastName, fullDisplay: `${firstName} ${lastName}` };
};

/**
 * Creates or updates the authenticated user's document in the Firestore `users` collection.
 */
export async function syncAuthenticatedUserToFirestore(
  firebaseUser: FirebaseUser
): Promise<AuthenticatedUserRecord> {
  const userPath = `users/${firebaseUser.uid}`;
  const userRef = doc(db, 'users', firebaseUser.uid);

  const email = (firebaseUser.email || '').toLowerCase();
  const { firstName, lastName, fullDisplay } = parseNameParts(firebaseUser.displayName, email);
  const avatarUrl =
    firebaseUser.photoURL ||
    `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(email || firebaseUser.uid)}`;

  const getLocalFallbackRecord = (): AuthenticatedUserRecord => {
    const cachedTier = localStorage.getItem('zap_membership_tier');
    const membershipTier: MembershipTier =
      cachedTier === 'gold' || cachedTier === 'platinum' ? cachedTier : 'silver';
    return {
      uid: firebaseUser.uid,
      firstName,
      lastName,
      displayName: fullDisplay,
      email,
      registrationDate: getFormattedDeviceDate(),
      membershipTier,
      avatarUrl,
      provider: 'google'
    };
  };

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return getLocalFallbackRecord();
    }
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (existingSnap.exists()) {
    const data = existingSnap.data();
    const registrationDate =
      typeof data.registrationDate === 'string' && data.registrationDate
        ? data.registrationDate
        : getFormattedDeviceDate();
    const membershipTier: MembershipTier =
      data.membershipTier === 'gold' || data.membershipTier === 'platinum'
        ? data.membershipTier
        : 'silver';

    try {
      await updateDoc(userRef, {
        displayName: fullDisplay,
        firstName,
        lastName,
        email,
        photoURL: avatarUrl,
        provider: 'google',
        lastLoginAt: serverTimestamp()
      });
    } catch (error) {
      if (!isFirestoreOfflineError(error)) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    }

    return {
      uid: firebaseUser.uid,
      firstName,
      lastName,
      displayName: fullDisplay,
      email,
      registrationDate,
      membershipTier,
      avatarUrl,
      provider: 'google'
    };
  }

  const registrationDate = getFormattedDeviceDate();
  const newUserDoc = {
    uid: firebaseUser.uid,
    firstName,
    lastName,
    displayName: fullDisplay,
    email,
    photoURL: avatarUrl,
    provider: 'google' as const,
    membershipTier: 'silver' as MembershipTier,
    registrationDate,
    createdAt: serverTimestamp(),
    lastLoginAt: serverTimestamp()
  };

  try {
    await setDoc(userRef, newUserDoc);
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return getLocalFallbackRecord();
    }
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  return {
    uid: firebaseUser.uid,
    firstName,
    lastName,
    displayName: fullDisplay,
    email,
    registrationDate,
    membershipTier: 'silver',
    avatarUrl,
    provider: 'google'
  };
}

export interface MembershipPaymentMetadata {
  provider: 'paystack';
  reference: string;
  channel?: string;
  amount?: number;
  currency?: string;
  paidAt?: string;
}

/**
 * Updates a signed-in user's membership tier (and verified Paystack receipt details if provided)
 * in the Firestore `users` collection.
 */
export async function updateUserMembershipInFirestore(
  uid: string,
  membershipTier: MembershipTier,
  payment?: MembershipPaymentMetadata
): Promise<void> {
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  const payload: Record<string, unknown> = {
    membershipTier,
    membershipStatus: membershipTier === 'silver' ? 'free' : 'active',
    updatedAt: serverTimestamp()
  };

  if (payment) {
    payload.paymentProvider = payment.provider;
    payload.lastPaymentReference = payment.reference;
    if (payment.channel) payload.lastPaymentChannel = payment.channel;
    if (typeof payment.amount === 'number') payload.lastPaymentAmount = payment.amount;
    if (payment.currency) payload.lastPaymentCurrency = payment.currency;
    if (payment.paidAt) payload.lastPaidAt = payment.paidAt;
    payload.membershipActivatedAt = serverTimestamp();
  }

  try {
    await updateDoc(userRef, payload);
  } catch {
    try {
      await setDoc(userRef, payload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }
}

/**
 * Authenticates the user exclusively via Google Sign-In popup and syncs them to Firestore.
 */
export async function signInWithGoogleAccount(): Promise<AuthenticatedUserRecord> {
  const credential = await signInWithPopup(auth, googleProvider);
  return syncAuthenticatedUserToFirestore(credential.user);
}

/**
 * Signs out the current Firebase Auth session.
 */
export async function signOutFromFirebase(): Promise<void> {
  await signOut(auth);
}

export interface UserCloudWorkspace {
  masterProfile?: ResumeData;
  applications?: TailoredApplication[];
  outreachRecords?: OutreachRecord[];
  savedJobAlerts?: SavedJobAlert[];
  monthlyQuota?: MonthlyQuotaUsage;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        cleaned[key] = stripUndefinedDeep(val);
      }
    }
    return cleaned as T;
  }
  return value;
}

/**
 * Loads the signed-in user's synced workspace (Master Profile, Applications, Outreach CRM,
 * Saved Job Alerts, and Monthly Quota) from their Firestore `users/{uid}` document.
 */
export async function loadUserWorkspaceFromFirestore(
  uid: string
): Promise<UserCloudWorkspace | null> {
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) return null;
    const data = snap.data();
    const workspace = (data.workspace || {}) as UserCloudWorkspace;
    return {
      masterProfile: workspace.masterProfile,
      applications: Array.isArray(workspace.applications) ? workspace.applications : undefined,
      outreachRecords: Array.isArray(workspace.outreachRecords)
        ? workspace.outreachRecords
        : undefined,
      savedJobAlerts: Array.isArray(workspace.savedJobAlerts)
        ? workspace.savedJobAlerts
        : undefined,
      monthlyQuota: workspace.monthlyQuota
    };
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

/**
 * Persists a partial workspace update into `users/{uid}.workspace` in Firestore.
 * Caps stored applications at 25 most recent to stay safely within Firestore's 1MB document limit.
 */
export async function saveUserWorkspaceToFirestore(
  uid: string,
  partial: Partial<UserCloudWorkspace>
): Promise<void> {
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  const sanitized: Record<string, unknown> = {};
  if (partial.masterProfile !== undefined) {
    sanitized['workspace.masterProfile'] = stripUndefinedDeep(partial.masterProfile);
  }
  if (partial.applications !== undefined) {
    // Keep up to 25 most recent applications and cap rawJobDescription length for compact cloud storage
    const compactApps = partial.applications.slice(0, 25).map((app) => ({
      ...app,
      rawJobDescription: (app.rawJobDescription || '').slice(0, 6000)
    }));
    sanitized['workspace.applications'] = stripUndefinedDeep(compactApps);
  }
  if (partial.outreachRecords !== undefined) {
    sanitized['workspace.outreachRecords'] = stripUndefinedDeep(partial.outreachRecords.slice(0, 100));
  }
  if (partial.savedJobAlerts !== undefined) {
    sanitized['workspace.savedJobAlerts'] = stripUndefinedDeep(partial.savedJobAlerts.slice(0, 30));
  }
  if (partial.monthlyQuota !== undefined) {
    sanitized['workspace.monthlyQuota'] = stripUndefinedDeep(partial.monthlyQuota);
  }

  if (Object.keys(sanitized).length === 0) return;

  try {
    await updateDoc(userRef, {
      ...sanitized,
      workspaceUpdatedAt: serverTimestamp()
    });
  } catch (error) {
    if (isFirestoreOfflineError(error)) return;
    // Fallback to setDoc merge if document wasn't created yet
    try {
      await setDoc(
        userRef,
        {
          workspace: stripUndefinedDeep(partial),
          workspaceUpdatedAt: serverTimestamp()
        },
        { merge: true }
      );
    } catch (innerError) {
      if (isFirestoreOfflineError(innerError)) return;
      handleFirestoreError(innerError, OperationType.WRITE, userPath);
    }
  }
}

