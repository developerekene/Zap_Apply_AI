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
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  serverTimestamp
} from 'firebase/firestore';
import { MembershipTier } from './types';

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
export const db = getFirestore(app);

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
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup Firestore connection check
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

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

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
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
      handleFirestoreError(error, OperationType.UPDATE, userPath);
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

/**
 * Updates a signed-in user's membership tier in the Firestore `users` collection.
 */
export async function updateUserMembershipInFirestore(
  uid: string,
  membershipTier: MembershipTier
): Promise<void> {
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      membershipTier,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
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
