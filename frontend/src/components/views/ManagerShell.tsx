"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  LayoutDashboard, ShoppingBag, PieChart, Users, Settings,
  ChevronLeft, ChevronRight, Bell, Search, Sun, Moon, LogOut, Utensils,
  ChefHat, Store, Package, X, MessageCircle, MonitorSmartphone, Menu
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useSession } from "@/contexts/SessionContext";
import { useSettings } from "@/contexts/SettingsContext";
import { useTheme } from "next-themes";
import { useEffect } from "react";
import { getSystemAlerts } from "@/app/actions";

// Sub-Views (importadas lazy)
import DashboardView from "./manager/DashboardView";
import OrdersView from "./manager/OrdersView";
import FinanceView from "./manager/FinanceView";
import ProductsView from "./manager/ProductsView";
import SalonView from "./manager/SalonView";
import SettingsView from "./manager/SettingsView";
import ChatsView from "./manager/ChatsView";

type ManagerPage = 'MY_ORDERS' | 'SALON' | 'PRODUCTS' | 'FINANCE' | 'DASHBOARD' | 'CRM' | 'SETTINGS' | 'CHATS';

const navItems: { icon: any; label: string; page: ManagerPage }[] = [
  { icon: ShoppingBag, label: "Meus Pedidos", page: "MY_ORDERS" },
  { icon: Store, label: "Salão & Mesas", page: "SALON" },
  { icon: Package, label: "Produtos", page: "PRODUCTS" },
  { icon: MessageCircle, label: "Central WhatsApp", page: "CHATS" },
  { icon: LayoutDashboard, label: "Dashboard", page: "DASHBOARD" },
  { icon: PieChart, label: "Financeiro", page: "FINANCE" },
  { icon: Settings, label: "Configurações", page: "SETTINGS" },
];

export default function ManagerShell() {
  const { user, logout, switchView } = useSession();
  const { settings } = useSettings();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [activePage, setActivePage] = useState<ManagerPage>('MY_ORDERS');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [globalSearch, setGlobalSearch] = useState("");

  useEffect(() => { 
    setMounted(true); 
    loadAlerts();
  }, []);

  const loadAlerts = async () => {
    const res = await getSystemAlerts();
    if (res.success) {
      const dismissed = JSON.parse(localStorage.getItem('dismissedAlerts') || '[]');
      const activeAlerts = res.data.filter((a: any) => !dismissed.includes(a.id));
      setAlerts(activeAlerts);
    }
  };

  const handleDismissAlert = (id: string) => {
    const dismissed = JSON.parse(localStorage.getItem('dismissedAlerts') || '[]');
    dismissed.push(id);
    localStorage.setItem('dismissedAlerts', JSON.stringify(dismissed));
    setAlerts(alerts.filter(a => a.id !== id));
  };

  const renderPage = () => {
    switch (activePage) {
      case 'MY_ORDERS': return <OrdersView navigateTo={setActivePage} />;
      case 'SALON': return <SalonView navigateTo={setActivePage} globalSearch={globalSearch} />;
      case 'PRODUCTS': return <ProductsView />;
      case 'DASHBOARD': return <DashboardView />;
      case 'FINANCE': return <FinanceView />;
      case 'CHATS': return <ChatsView navigateTo={setActivePage} />;
      case 'CRM': return (
        <div className="flex items-center justify-center h-full text-muted-foreground">
          <div className="text-center">
            <Users size={48} className="mx-auto mb-4 opacity-30" />
            <h3 className="font-bold text-lg">Módulo CRM</h3>
            <p className="text-sm">Em desenvolvimento</p>
          </div>
        </div>
      );
      case 'SETTINGS': return <SettingsView />;
    }
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* ─── Sidebar ─── */}
      <motion.aside
        initial={{ width: 280 }}
        animate={{ width: collapsed ? 80 : 280 }}
        transition={{ duration: 0.3, type: "spring", bounce: 0 }}
        className="h-full z-20 hidden md:flex flex-col bg-card border-r border-border/40 shrink-0"
      >
        <div className="p-6 flex items-center justify-between h-20 border-b border-border/50">
          {!collapsed && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="font-bold text-2xl tracking-tighter text-blue-600">
              Gestor<span className="text-muted-foreground">Jet</span>
            </motion.div>
          )}
          <button onClick={() => setCollapsed(!collapsed)} className={cn("p-2 rounded-md hover:bg-muted/50 transition-colors", collapsed && "mx-auto")}>
            {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          </button>
        </div>

        <nav className="flex-1 py-6 flex flex-col gap-1 px-3">
          {navItems.map((item) => (
            <motion.button
              key={item.page}
              onClick={() => setActivePage(item.page)}
              whileTap={{ scale: 0.98 }}
              className={cn(
                "flex items-center gap-3 px-3 py-3 rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] transition-colors relative overflow-hidden w-full text-left group",
                activePage === item.page && "bg-white/[0.06] text-zinc-100 font-medium shadow-sm"
              )}
            >
              {activePage === item.page && (
                <motion.div layoutId="active-nav" className="absolute left-0 w-1 h-[50%] top-[25%] bg-foreground rounded-r-full" />
              )}
              <item.icon size={20} className={cn("shrink-0 transition-transform duration-300 group-hover:scale-110", activePage === item.page && "text-foreground")} />
              {!collapsed && (
                <motion.span initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="whitespace-nowrap text-[13px] tracking-wide">
                  {item.label}
                </motion.span>
              )}
            </motion.button>
          ))}
        </nav>

        {/* Botão Sair */}
        <div className="p-3 border-t border-border/50 shrink-0">
          <button
            onClick={logout}
            className={cn("flex items-center gap-4 px-3 py-3 rounded-xl text-rose-500 hover:bg-rose-500/10 transition-all w-full", collapsed && "justify-center")}
          >
            <LogOut size={22} />
            {!collapsed && <span className="text-sm font-medium">Sair da Gestão</span>}
          </button>
        </div>
      </motion.aside>

      {/* ─── Conteúdo Principal ─── */}
      <div className="flex-1 flex flex-col overflow-hidden relative bg-background">
        
        {/* Topbar */}
        <header className="h-16 px-4 md:px-6 flex items-center justify-between bg-card/80 backdrop-blur-md border-b border-border/40 z-10 sticky top-0 shrink-0">
          <div className="flex items-center gap-2 md:gap-4 w-1/2 md:w-1/3">
            <button 
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-2 text-foreground hover:bg-muted/50 rounded-lg transition-colors"
            >
              <Menu size={24} />
            </button>
            <div className="relative w-full max-w-md group hidden sm:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4 group-focus-within:text-primary transition-colors" />
              <input 
                type="text" 
                value={globalSearch}
                onChange={e => setGlobalSearch(e.target.value)}
                placeholder={activePage === 'SALON' ? "Buscar produto..." : "Buscar pedidos, clientes, produtos..."} 
                className="w-full bg-muted/30 border border-border/50 rounded-full pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all" 
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Botão de Notificação Removido */}

            {/* Botão de Tema Removido */}

            <div className="flex items-center ml-2 sm:ml-4 sm:border-l border-border/30 pl-2 sm:pl-4">
              <div className="flex items-center hover:bg-white/[0.03] p-1.5 px-3 rounded-full border border-transparent hover:border-white/5 transition-all cursor-pointer group">
                <div className="flex flex-col items-end hidden sm:flex">
                  <span className="text-[13px] font-semibold text-zinc-300 group-hover:text-zinc-100 transition-colors">{user?.name || "Administrador"}</span>
                  <span className="text-[10px] font-medium tracking-wider text-zinc-500 uppercase mt-0.5 group-hover:text-zinc-400 transition-colors">Acesso Gestão</span>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile Menu Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <>
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileMenuOpen(false)}
                className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden"
              />
              <motion.aside
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", bounce: 0, duration: 0.4 }}
                className="fixed inset-y-0 left-0 w-[280px] bg-card border-r border-border/40 z-50 flex flex-col md:hidden shadow-2xl"
              >
                <div className="p-6 flex items-center justify-between h-20 border-b border-border/50">
                  <div className="font-bold text-2xl tracking-tighter text-blue-600">
                    Gestor<span className="text-muted-foreground">Jet</span>
                  </div>
                  <button onClick={() => setMobileMenuOpen(false)} className="p-2 rounded-md hover:bg-muted/50 transition-colors">
                    <X size={20} />
                  </button>
                </div>

                <nav className="flex-1 py-6 flex flex-col gap-1 px-3 overflow-y-auto">
                  {navItems.map((item) => (
                    <button
                      key={item.page}
                      onClick={() => { setActivePage(item.page); setMobileMenuOpen(false); }}
                      className={cn(
                        "flex items-center gap-3 px-3 py-3 rounded-md text-muted-foreground hover:text-foreground hover:bg-zinc-500/10 transition-all w-full text-left font-medium",
                        activePage === item.page && "bg-zinc-500/10 text-foreground"
                      )}
                    >
                      <item.icon size={22} className={cn("shrink-0", activePage === item.page && "text-primary")} />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </nav>

                <div className="p-4 border-t border-border/50 shrink-0">
                  <button
                    onClick={logout}
                    className="flex items-center gap-4 px-3 py-3 rounded-xl text-rose-500 hover:bg-rose-500/10 transition-all w-full"
                  >
                    <LogOut size={22} />
                    <span className="text-sm font-medium">Sair da Gestão</span>
                  </button>
                </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* System Alerts Modal */}
        <AnimatePresence>
          {alerts.length > 0 && (
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            >
              <motion.div 
                initial={{ scale: 0.98, opacity: 0, y: 10 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.98, opacity: 0, y: 10 }}
                className="w-full max-w-md flex flex-col gap-4 relative"
              >
                {alerts.map(alert => (
                  <div key={alert.id} className="bg-[#0c0c0e] border border-zinc-800 shadow-2xl rounded-xl overflow-hidden flex flex-col">
                    {/* Linha indicadora de severidade no topo */}
                    <div className={cn(
                      "h-1 w-full",
                      alert.type === 'WARNING' ? 'bg-amber-500' :
                      alert.type === 'MAINTENANCE' ? 'bg-red-500' :
                      'bg-blue-500'
                    )} />
                    
                    <div className="p-6 flex flex-col gap-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "flex items-center justify-center rounded-lg w-9 h-9 border",
                            alert.type === 'WARNING' ? 'bg-amber-500/10 border-amber-500/20 text-amber-500' :
                            alert.type === 'MAINTENANCE' ? 'bg-red-500/10 border-red-500/20 text-red-500' :
                            'bg-blue-500/10 border-blue-500/20 text-blue-500'
                          )}>
                             <Bell size={18} />
                          </div>
                          <h3 className="font-semibold text-base text-zinc-100 tracking-tight leading-none">{alert.title}</h3>
                        </div>
                        <button onClick={() => handleDismissAlert(alert.id)} className="text-zinc-500 hover:text-zinc-300 transition-colors shrink-0">
                          <X size={18} />
                        </button>
                      </div>
                      
                      <div className="pl-[48px]">
                        <p className="text-sm text-zinc-400 leading-relaxed whitespace-pre-wrap">{alert.message}</p>
                      </div>
                      
                      <div className="flex justify-end mt-2 pt-5 border-t border-zinc-800/60">
                        <button 
                          onClick={() => handleDismissAlert(alert.id)}
                          className="px-5 py-2.5 rounded-lg font-medium text-sm transition-all bg-zinc-100 hover:bg-white text-zinc-950 active:scale-[0.98]"
                        >
                          Ciente e prosseguir
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Conteúdo da Sub-View */}
        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-transparent p-4 flex flex-col relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, filter: "blur(4px)" }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, filter: "blur(4px)" }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="flex-1 flex flex-col min-h-0"
            >
              <div className="flex-1 flex flex-col min-h-0">
                {renderPage()}
              </div>
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className="w-full shrink-0 text-center py-2 bg-transparent z-10">
          <p className="text-[11px] font-medium text-muted-foreground/40">
            © 2026 GestorJet. Todos os direitos reservados.
          </p>
        </footer>
      </div>
    </div>
  );
}
