"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { 
  LayoutDashboard, 
  ShoppingBag, 
  Utensils, 
  Users, 
  Settings, 
  ChevronLeft, 
  ChevronRight, 
  PieChart,
  Printer
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/" },
  { icon: ShoppingBag, label: "Pedidos & Delivery", href: "/orders" },
  { icon: PieChart, label: "Financeiro", href: "/finance" },
  { icon: Users, label: "Clientes (CRM)", href: "/crm" },
  { icon: Printer, label: "Spooler de Impressão", href: "/printer" },
  { icon: Settings, label: "Configurações", href: "/settings" },
];

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <motion.aside
      initial={{ width: 280 }}
      animate={{ width: collapsed ? 80 : 280 }}
      transition={{ duration: 0.3, type: "spring", bounce: 0 }}
      className="h-full z-20 flex flex-col glass-card rounded-none border-r border-y-0 border-l-0"
    >
      <div className="p-6 flex items-center justify-between h-20 border-b border-border/50">
        {!collapsed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="font-bold text-2xl tracking-tighter text-primary"
          >
            Gestor<span className="text-foreground">Jet</span>
          </motion.div>
        )}
        <button 
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "p-2 rounded-md hover:bg-muted/50 transition-colors",
            collapsed && "mx-auto"
          )}
        >
          {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>
      </div>

      <nav className="flex-1 py-6 flex flex-col gap-2 px-3">
        {navItems.map((item, index) => (
          <motion.a
            key={item.label}
            href={item.href}
            whileHover={{ scale: 1.02, x: 2 }}
            whileTap={{ scale: 0.98 }}
            className={cn(
              "flex items-center gap-4 px-3 py-3 rounded-xl text-muted-foreground hover:text-foreground hover:bg-primary/10 transition-all group relative overflow-hidden",
              index === 0 && "bg-primary/10 text-primary font-medium"
            )}
          >
            {index === 0 && (
              <motion.div 
                layoutId="active-indicator"
                className="absolute left-0 w-1 h-full bg-primary rounded-r-full"
              />
            )}
            <item.icon size={22} className={cn("shrink-0", index === 0 && "text-primary")} />
            {!collapsed && (
              <motion.span
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                className="whitespace-nowrap"
              >
                {item.label}
              </motion.span>
            )}
          </motion.a>
        ))}
      </nav>

      {/* ─── INSTITUCIONAL RODAPÉ ─── */}
      <div className="p-4 border-t border-border/50 shrink-0">
        {!collapsed ? (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-[10px] text-muted-foreground/60 text-center font-medium"
          >
            © 2026 GestorJet.<br/>Todos os direitos reservados.
          </motion.div>
        ) : (
          <div className="text-[10px] text-muted-foreground/60 text-center font-bold">
            ©
          </div>
        )}
      </div>
    </motion.aside>
  );
}
