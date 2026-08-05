"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Briefcase, CreditCard, History, Plus, IdCard } from "lucide-react";
import EmployeesList from "./employees/EmployeesList";
import RolesList from "./employees/RolesList";
import PaymentsList from "./employees/PaymentsList";
import EmployeeHistory from "./employees/EmployeeHistory";

import { useSession } from "@/contexts/SessionContext";

type Tab = 'EMPLOYEES' | 'ROLES' | 'PAYMENTS' | 'HISTORY';

export default function EmployeesView() {
  const { user } = useSession();
  
  const isMaster = user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN';

  const allTabs = [
    { id: 'EMPLOYEES', label: 'Colaboradores', icon: Users, perm: 'VIEW_EMPLOYEES' },
    { id: 'ROLES', label: 'Cargos', icon: IdCard, perm: 'MANAGE_ROLES' },
    { id: 'PAYMENTS', label: 'Pagamentos', icon: CreditCard, perm: 'VIEW_PAYMENTS' },
    { id: 'HISTORY', label: 'Histórico', icon: History, perm: 'VIEW_EMPLOYEES' },
  ] as const;

  const tabs = allTabs.filter(t => isMaster || user?.permissions?.includes(t.perm));
  
  // Se a aba ativa não estiver mais disponível, muda pra primeira disponível
  const [activeTab, setActiveTab] = useState<Tab>(tabs.length > 0 ? tabs[0].id as Tab : 'EMPLOYEES');

  return (
    <div className="flex flex-col h-full bg-[#060606] text-white">
      {/* Header */}
      <div className="flex items-center justify-between p-6 border-b border-white/10 shrink-0">
        <div>
          <h1 className="text-2xl font-bold">Gestão de Equipe</h1>
          <p className="text-sm text-zinc-400 mt-1">Gerencie colaboradores, cargos e pagamentos.</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 p-6 border-b border-white/10 shrink-0 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as Tab)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20"
                : "bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800"
            }`}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute inset-0 overflow-y-auto p-6"
          >
            {activeTab === 'EMPLOYEES' && <EmployeesList />}
            {activeTab === 'ROLES' && <RolesList />}
            {activeTab === 'PAYMENTS' && <PaymentsList />}
            {activeTab === 'HISTORY' && <EmployeeHistory />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
