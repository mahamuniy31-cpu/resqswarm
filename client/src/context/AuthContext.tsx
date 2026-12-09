import React, { createContext, useContext, useEffect, useState } from 'react';
import type { UserRole } from '../types/api';

interface AuthContextValue {
  role: UserRole;
  userName: string;
  setRole: (role: UserRole) => void;
  canManageEmergencies: boolean;
  canManageLogistics: boolean;
  canApproveDispatch: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const ROLE_DEFAULT_NAMES: Record<UserRole, string> = {
  Administrator: 'A. Deshpande (Admin)',
  'Emergency Coordinator': 'S. Kulkarni (Coordinator)',
  'Logistics Operator': 'V. Joshi (Logistics)',
  Viewer: 'Observer (Read-Only)',
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<UserRole>(() => {
    const saved = localStorage.getItem('resqswarm_role') as UserRole | null;
    if (saved && saved in ROLE_DEFAULT_NAMES) return saved;
    return 'Emergency Coordinator';
  });

  useEffect(() => {
    localStorage.setItem('resqswarm_role', role);
  }, [role]);

  const setRole = (next: UserRole) => setRoleState(next);

  const value: AuthContextValue = {
    role,
    userName: ROLE_DEFAULT_NAMES[role],
    setRole,
    canManageEmergencies: role === 'Administrator' || role === 'Emergency Coordinator',
    canManageLogistics:
      role === 'Administrator' ||
      role === 'Emergency Coordinator' ||
      role === 'Logistics Operator',
    canApproveDispatch: role === 'Administrator' || role === 'Emergency Coordinator',
    isAdmin: role === 'Administrator',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
