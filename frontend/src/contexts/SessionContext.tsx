"use client";

import { createContext, useContext, useState, ReactNode } from "react";

export type SystemView = 'CUSTOMER' | 'MANAGER' | 'WAITER' | 'KITCHEN' | 'SUPER_ADMIN';
export type UserRole = 'MANAGER' | 'WAITER' | 'KITCHEN' | 'CASHIER' | 'SUPER_ADMIN';

interface UserSession {
  name: string;
  email: string;
  role: UserRole;
  tenantId: string; // '' for super admin
}

interface SessionContextType {
  currentView: SystemView;
  isAuthenticated: boolean;
  user: UserSession | null;
  login: (email: string, password: string) => Promise<boolean>;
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

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const res = await verifyLogin(email, password);
      if (res.success && res.data) {
        setUser({ name: res.data.name, email, role: res.data.role as UserRole, tenantId: res.data.tenantId });
        setIsAuthenticated(true);
        switch (res.data.role) {
          case 'MANAGER':
          case 'CASHIER':
            setCurrentView('MANAGER');
            break;
          case 'WAITER':
            setCurrentView('WAITER');
            break;
          case 'KITCHEN':
            setCurrentView('KITCHEN');
            break;
        }
        return true;
      }
      return false;
    } catch (e) {
      console.error(e);
      return false;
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
    <SessionContext.Provider value={{ currentView, isAuthenticated, user, login, logout, switchView, updateSessionEmail, publicTenantId, setPublicTenantId }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}
