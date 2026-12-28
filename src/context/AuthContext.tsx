import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ADMIN_ALLOWLIST_EMAIL, auth, db, googleProvider } from '../lib/firebase';
import type { UserProfile } from '../types';

const GUEST_USER: UserProfile = {
  uid: 'guest',
  displayName: 'Citizen',
  email: '',
  role: 'customer',
};

interface AuthContextValue {
  user: UserProfile;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  isSignedIn: boolean;
  isAdmin: boolean;
  isStaffOrAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function resolveProfile(fbUser: FirebaseUser): Promise<UserProfile> {
  if (fbUser.isAnonymous) {
    return GUEST_USER;
  }
  const isOwner =
    Boolean(fbUser.emailVerified) &&
    (fbUser.email || '').toLowerCase() === ADMIN_ALLOWLIST_EMAIL.toLowerCase();
  const ref = doc(db, 'users', fbUser.uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Partial<UserProfile>;
      return {
        uid: fbUser.uid,
        displayName: data.displayName || fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
        email: data.email || fbUser.email || '',
        phone: data.phone || '',
        address: data.address || '',
        photoURL: data.photoURL || fbUser.photoURL || '',
        role: isOwner ? 'admin' : data.role || 'customer',
        notificationPrefs: data.notificationPrefs || { emailUpdates: true, statusAlerts: true },
      };
    }
  } catch {
    // Fallback to Auth token info when Firestore profile doc cannot be read yet
  }

  const profile: UserProfile = {
    uid: fbUser.uid,
    displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
    email: fbUser.email || '',
    photoURL: fbUser.photoURL || '',
    role: isOwner ? 'admin' : 'customer',
    notificationPrefs: { emailUpdates: true, statusAlerts: true },
  };
  try {
    const payload = {
      uid: profile.uid,
      displayName: profile.displayName,
      email: profile.email,
      ...(profile.photoURL ? { photoURL: profile.photoURL } : {}),
      role: profile.role,
      notificationPrefs: profile.notificationPrefs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
  } catch {
    // Ignore when rules reject write or profile already exists
  }
  return profile;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserProfile>(GUEST_USER);
  const [loading, setLoading] = useState(true);

  const loadForUser = useCallback(async (fbUser: FirebaseUser | null) => {
    setFirebaseUser(fbUser);
    if (!fbUser) {
      setUser(GUEST_USER);
      setLoading(false);
      return;
    }
    const profile = await resolveProfile(fbUser);
    setUser(profile);
    setLoading(false);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      loadForUser(fbUser).catch(() => setLoading(false));
    });
    return () => unsub();
  }, [loadForUser]);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  const refreshUser = useCallback(async () => {
    if (auth.currentUser) {
      await loadForUser(auth.currentUser);
    }
  }, [loadForUser]);

  const isSignedIn = Boolean(firebaseUser && !firebaseUser.isAnonymous);
  const isAdmin = isSignedIn && user.role === 'admin';
  const isStaffOrAdmin = isSignedIn && (user.role === 'admin' || user.role === 'staff');

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        isSignedIn,
        isAdmin,
        isStaffOrAdmin,
        signInWithGoogle,
        signInWithEmail,
        signOut,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
