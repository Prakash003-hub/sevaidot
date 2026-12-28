import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { authService } from '../services/apiServices';
import type { UserProfile } from '../types';

const DEFAULT_LOCAL_USER: UserProfile = {
  uid: 'usr_admin_01',
  displayName: 'Subi Local Workspace',
  email: 'admin@subionline.local',
  role: 'admin',
};

interface AuthContextValue {
  user: UserProfile;
  loading: boolean;
  isAdmin: boolean;
  isStaffOrAdmin: boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile>(DEFAULT_LOCAL_USER);
  const [loading, setLoading] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      setLoading(true);
      const profile = await authService.me();
      if (profile) setUser(profile);
    } catch {
      // Keep default local workspace profile when API is temporarily unavailable
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin: true,
        isStaffOrAdmin: true,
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
