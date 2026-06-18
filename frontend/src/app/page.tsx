"use client";

import { useSession } from "@/contexts/SessionContext";
import { AnimatePresence, motion } from "framer-motion";
import ManagerShell from "@/components/views/ManagerShell";
import { useState } from "react";
import { Building2, Lock, Mail, ArrowRight, Eye, EyeOff } from "lucide-react";

export default function GestorJetPortal() {
  const { currentView, isAuthenticated, login } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const success = await login(email, password);
    if (!success) {
      setError("Credenciais inválidas");
    }
    setLoading(false);
  };

  // Se estiver autenticado e a view for do gestor ou garçom, renderiza o Shell
  if (isAuthenticated && (currentView === 'MANAGER' || currentView === 'WAITER' || currentView === 'KITCHEN')) {
    return (
      <div className="h-screen w-screen overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div key={currentView} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="h-full w-full">
            <ManagerShell />
          </motion.div>
        </AnimatePresence>
      </div>
    );
  }

  // Tela de Login para o Restaurante (Dono / Funcionários)
  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 relative bg-[#060606] overflow-hidden">
      
      {/* Premium Texture Background (Same as SuperAdmin) */}
      <div 
        className="absolute inset-0 z-0 pointer-events-none opacity-40" 
        style={{ 
          backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='20' height='20' viewBox='0 0 20 20' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23ffffff' fill-opacity='0.05' fill-rule='evenodd'%3E%3Ccircle cx='3' cy='3' r='1'/%3E%3Ccircle cx='13' cy='13' r='1'/%3E%3C/g%3E%3C/svg%3E\")"
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-zinc-900/40 via-transparent to-black pointer-events-none z-0" />

      {/* Login Card - Premium Dark Glassmorphism (Seriedade) */}
      <div className="relative z-10 w-full max-w-[420px]">
        <div className="bg-zinc-950/60 backdrop-blur-2xl border border-white/10 p-10 rounded-2xl shadow-2xl">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center -mt-16 -mb-20">
              <img src="/logo.png" alt="Logo GestorJet" className="w-48 h-48 md:w-56 md:h-56 object-contain drop-shadow-2xl scale-[1.35]" />
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight relative z-10 -mt-12">
              <span className="text-blue-600">Gestor</span>
              <span className="text-zinc-400">Jet</span>
            </h1>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5 block">E-mail de Acesso</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required
                className="w-full bg-zinc-950/50 border border-zinc-800 rounded-xl px-4 py-3 text-sm font-medium text-white outline-none focus:border-zinc-500 transition-colors placeholder:text-zinc-600"
                placeholder="seu@restaurante.com" />
            </div>
            
            <div>
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5 block">Senha</label>
              <div className="relative">
                <input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} required
                  className="w-full bg-zinc-950/50 border border-zinc-800 rounded-xl px-4 py-3 text-sm font-medium text-white outline-none focus:border-zinc-500 transition-colors pr-12 placeholder:text-zinc-600"
                  placeholder="••••••••" />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors p-1">
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-rose-400 text-xs font-semibold text-center bg-rose-500/10 py-2 rounded-lg border border-rose-500/20">{error}</p>
            )}

            <button type="submit" disabled={loading}
              className="w-full bg-zinc-100 text-zinc-950 py-3 rounded-xl text-sm font-extrabold shadow-lg hover:bg-white transition-colors active:scale-95 mt-2 disabled:opacity-50 flex items-center justify-center gap-2">
              {loading ? <div className="w-4 h-4 border-2 border-zinc-950/30 border-t-zinc-950 rounded-full animate-spin" /> : <Lock size={14} />}
              {loading ? "Acessando..." : "Entrar no Sistema"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
