"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { LayoutDashboard, Building2, LogOut, Shield, Menu, X, Bell, PieChart, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import DashboardView from "@/components/views/superadmin/DashboardView";
import AccountsView from "@/components/views/superadmin/AccountsView";
import AlertsView from "@/components/views/superadmin/AlertsView";
import AnalyticsView from "@/components/views/superadmin/AnalyticsView";
import LeadsView from "@/components/views/superadmin/LeadsView";

interface Props {
  admin: { id: string; name: string };
  onLogout: () => void;
}

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'accounts', label: 'Contas', icon: Building2 },
  { id: 'leads', label: 'Leads (Cadastros)', icon: Users },
  { id: 'alerts', label: 'Avisos', icon: Bell },
  { id: 'analytics', label: 'Relatórios', icon: PieChart },
];

export default function SuperAdminShell({ admin, onLogout }: Props) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const renderView = () => {
    switch (activeTab) {
      case 'dashboard': return <DashboardView />;
      case 'accounts': return <AccountsView />;
      case 'leads': return <LeadsView />;
      case 'alerts': return <AlertsView />;
      case 'analytics': return <AnalyticsView />;
      default: return <DashboardView />;
    }
  };

  return (
    <div className="h-screen w-screen bg-[#0a0a0a] flex overflow-hidden font-sans">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "fixed lg:relative inset-y-0 left-0 z-50 lg:z-auto w-64 bg-zinc-950 border-r border-zinc-800/60 flex flex-col transition-transform duration-300",
        sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}>
        {/* Logo */}
        <div className="px-5 py-6 border-b border-zinc-800/60">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-zinc-900 border border-zinc-800 rounded-lg flex items-center justify-center">
              <Shield size={16} className="text-zinc-100" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="font-bold text-[14px] tracking-tight text-zinc-100">
                GestorJet
              </h2>
              <p className="text-[9px] text-zinc-500 font-medium uppercase tracking-wider">Corporate Admin</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id); setSidebarOpen(false); }}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-md text-[13px] font-medium transition-all",
                  isActive
                    ? "bg-zinc-800/50 text-white border border-zinc-700/30"
                    : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/50"
                )}
              >
                <Icon size={16} strokeWidth={isActive ? 2 : 1.5} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* User */}
        <div className="p-3 border-t border-zinc-800/60 mt-auto">
          <button onClick={onLogout} className="w-full flex items-center gap-3 px-3 py-2 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/50 rounded-md transition-all text-[13px] font-medium">
            <LogOut size={16} strokeWidth={1.5} />
            Sair do Sistema
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile header */}
        <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-zinc-800/60 bg-zinc-950 shrink-0">
          <button onClick={() => setSidebarOpen(true)} className="text-zinc-400">
            <Menu size={20} />
          </button>
          <h1 className="font-extrabold text-[15px] tracking-tight">
            <span className="text-blue-500">Gestor</span>
            <span className="text-zinc-300">Jet</span>
          </h1>
          <div className="w-7" />
        </header>

        <div className="flex-1 overflow-auto p-4 lg:p-6">
          <motion.div key={activeTab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="h-full">
            {renderView()}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
