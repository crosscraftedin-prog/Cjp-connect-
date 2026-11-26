import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db, googleProvider } from './config.ts';
import { handleFirestoreError, OperationType } from './errors.ts';
import type { CjpUser, HelpdeskPermission } from '../shared/types.ts';
import {
  ALL_HELPDESK_PERMISSIONS,
  hasHelpdeskPermission,
  isLeaderRole,
} from '../shared/workflow.ts';

interface AuthContextValue {
  user: User | null;
  cjpProfile: CjpUser | null;
  authReady: boolean;
  isLeader: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  can: (perm: HelpdeskPermission) => boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  cjpProfile: null,
  authReady: false,
  isLeader: false,
  signInWithGoogle: async () => undefined,
  signOut: async () => undefined,
  refreshProfile: async () => undefined,
  can: () => false,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [cjpProfile, setCjpProfile] = useState<CjpUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const loadOrCreateUserProfile = useCallback(async (fbUser: User) => {
    const userPath = `users/${fbUser.uid}`;
    const ref = doc(db, 'users', fbUser.uid);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data() as CjpUser;
        // Guarantee bootstrapped National Admin retains full access
        if (
          fbUser.emailVerified &&
          fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          data.role !== 'national_admin'
        ) {
          const upgraded: CjpUser = {
            ...data,
            role: 'national_admin',
            helpdeskPermissions: [...ALL_HELPDESK_PERMISSIONS],
            active: true,
          };
          setCjpProfile(upgraded);
        } else {
          setCjpProfile(data);
        }
        return;
      }

      const isBootstrapAdmin =
        fbUser.emailVerified &&
        fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

      const newProfile: CjpUser = {
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: (fbUser.displayName || fbUser.email?.split('@')[0] || 'CJP User').slice(0, 120),
        role: isBootstrapAdmin ? 'national_admin' : 'member',
        helpdeskPermissions: isBootstrapAdmin ? [...ALL_HELPDESK_PERMISSIONS] : [],
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(ref, newProfile);
      setCjpProfile(newProfile);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, userPath);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (fbUser) {
        try {
          await loadOrCreateUserProfile(fbUser);
        } catch (err) {
          console.error('Failed to load CJP user profile:', err);
          setCjpProfile(null);
        }
      } else {
        setCjpProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [loadOrCreateUserProfile]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setCjpProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await loadOrCreateUserProfile(user);
    }
  }, [user, loadOrCreateUserProfile]);

  const can = useCallback(
    (perm: HelpdeskPermission) => hasHelpdeskPermission(cjpProfile, perm),
    [cjpProfile]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        cjpProfile,
        authReady,
        isLeader: Boolean(cjpProfile?.active && isLeaderRole(cjpProfile.role)),
        signInWithGoogle,
        signOut,
        refreshProfile,
        can,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
