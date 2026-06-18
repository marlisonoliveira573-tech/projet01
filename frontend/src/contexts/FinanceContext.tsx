"use client";

import { createContext, useContext, useState, ReactNode, useCallback, useEffect } from "react";
import { useSession } from "@/contexts/SessionContext";

export type TransactionType = 'INCOME' | 'EXPENSE';
export type TransactionStatus = 'PENDING' | 'PAID';

export interface FinanceTransaction {
  id: string;
  description: string;
  type: TransactionType;
  amount: number;
  date: string;
  status: TransactionStatus;
  category: string;
}

interface FinanceContextType {
  manualTransactions: FinanceTransaction[];
  addManualTransaction: (tx: FinanceTransaction) => void;
  removeManualTransaction: (id: string) => void;
  payManualTransaction: (id: string) => void;
  clearFinance: () => void;
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

export function FinanceProvider({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const tenantId = user?.tenantId || '';
  // Scope localStorage key to tenantId for proper isolation between tenants
  const storageKey = tenantId ? `finance_tx_${tenantId}` : 'finance_tx_guest';

  const [manualTransactions, setManualTransactions] = useState<FinanceTransaction[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Reset and reload when tenantId changes
  useEffect(() => {
    setIsLoaded(false);
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        setManualTransactions(JSON.parse(saved));
      } catch (e) {
        setManualTransactions([]);
        console.error(e);
      }
    } else {
      setManualTransactions([]);
    }
    setIsLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem(storageKey, JSON.stringify(manualTransactions));
    }
  }, [manualTransactions, isLoaded, storageKey]);

  const addManualTransaction = useCallback((tx: FinanceTransaction) => {
    setManualTransactions(prev => [tx, ...prev]);
  }, []);

  const removeManualTransaction = useCallback((id: string) => {
    setManualTransactions(prev => prev.filter(t => t.id !== id));
  }, []);

  const payManualTransaction = useCallback((id: string) => {
    setManualTransactions(prev => prev.map(t => t.id === id ? { ...t, status: 'PAID' } : t));
  }, []);

  const clearFinance = useCallback(() => {
    setManualTransactions([]);
  }, []);

  return (
    <FinanceContext.Provider value={{
      manualTransactions,
      addManualTransaction,
      removeManualTransaction,
      payManualTransaction,
      clearFinance
    }}>
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error("useFinance must be used within FinanceProvider");
  return ctx;
}
