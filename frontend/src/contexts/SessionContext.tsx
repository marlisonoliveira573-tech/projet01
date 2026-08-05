"use client";

import { createContext, useContext, useState, ReactNode } from "react";

export type SystemView = 'CUSTOMER' | 'MANAGER' | 'WAITER' | 'KITCHEN' | 'SUPER_ADMIN';
export type UserRole = 'MANAGER' | 'WAITER' | 'KITCHEN' | 'CASHIER' | 'SUPER_ADMIN' | 'EMPLOYEE';

interface UserSession {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  tenantId: string; // '' for super admin
  permissions: string[];
}

interface SessionContextType {
  currentView: SystemView;
  isAuthenticated: boolean;
  user: UserSession | null;
  login: (email: string, password: string) => Promise<any>;
  confirmLogin: (account: any, email: string) => void;
  logout: () => void;
  switchView: (view: SystemView) => void;
  updateSessionEmail: (newEmail: string) => void;
  publicTenantId: string | null;
  setPublicTenantId: (id: string | null) => void;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

import { verifyLogin, getDefaultTenantId } from "@/app/actions";
import { useEffect } from "react";

export function SessionProvider({ children }: { children: ReactNode }) {
  const [currentView, setCurrentView] = useState<SystemView>('CUSTOMER');
  const [user, setUser] = useState<UserSession | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [publicTenantId, setPublicTenantId] = useState<string | null>(null);

  useEffect(() => {
    // Removed getDefaultTenantId() to prevent race conditions with [slug]/page.tsx
  }, []);

  const login = async (email: string, password: string): Promise<any> => {
    try {
      const res = await verifyLogin(email, password);
      if (res.success && res.data && res.data.account) {
         confirmLogin(res.data.account, email);
         return { success: true };
      } else if (res.success && res.data && res.data.needsSelection) {
         return { success: true, needsSelection: true, accounts: res.data.accounts };
      }
      return { success: false };
    } catch (error) {
      console.error(error);
      return { success: false };
    }
  };

  const confirmLogin = (account: any, email: string) => {
    const permissions = account.permissions || [];
    setUser({ id: account.id, name: account.name, email, role: account.role as UserRole, tenantId: account.tenantId, permissions });
    setIsAuthenticated(true);
    switch (account.role) {
      case 'SUPER_ADMIN':
        setCurrentView('SUPER_ADMIN');
        break;
      case 'MANAGER':
      case 'CASHIER':
      case 'EMPLOYEE':
        setCurrentView('MANAGER');
        break;
      case 'WAITER':
        setCurrentView('WAITER');
        break;
      case 'KITCHEN':
        setCurrentView('KITCHEN');
        break;
    }
  };

  const logout = () => {
    setUser(null);
    setIsAuthenticated(false);
    setCurrentView('CUSTOMER');
  };

  const switchView = (view: SystemView) => setCurrentView(view);

  const updateSessionEmail = (newEmail: string) => {
    if (user) setUser({ ...user, email: newEmail });
  };

  return (
    <SessionContext.Provider value={{ currentView, isAuthenticated, user, login, confirmLogin, logout, switchView, updateSessionEmail, publicTenantId, setPublicTenantId }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}
