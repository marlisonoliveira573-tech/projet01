"use client";

import { useSession } from "@/contexts/SessionContext";
import { AnimatePresence, motion } from "framer-motion";
import ManagerShell from "@/components/views/ManagerShell";
import { UnsavedProvider } from "@/contexts/UnsavedContext";
import { useState } from "react";
import { Building2, Lock, Mail, ArrowRight, Eye, EyeOff, Shield } from "lucide-react";

export default function GestorJetPortal() {
  const { currentView, isAuthenticated, login, confirmLogin } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  // Multi-Tenant state
  const [availableAccounts, setAvailableAccounts] = useState<any[]>([]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await login(email, password);
    if (!res.success) {
      setError("Credenciais inválidas");
    } else if (res.needsSelection) {
      setAvailableAccounts(res.accounts);
    }
    setLoading(false);
  };

  const handleSelectAccount = (account: any) => {
    confirmLogin(account, email);
  };

  // Se estiver autenticado e a view for do gestor ou garçom, renderiza o Shell
  if (isAuthenticated && (currentView === 'MANAGER' || currentView === 'WAITER' || currentView === 'KITCHEN')) {
    return (
      <div className="h-screen w-screen overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div key={currentView} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="h-full w-full">
            <UnsavedProvider>
              <ManagerShell />
            </UnsavedProvider>
          </motion.div>
        </AnimatePresence>
      </div>
    );
  }

  // Tela de Login para o Restaurante (Dono / Funcionários)
  // Tela de Login para o Restaurante (Dono / Funcionários)
  // Tela de Login para o Restaurante (Dono / Funcionários)
  return (
    <div className="min-h-screen w-full flex bg-[#fdfdfd] relative font-sans overflow-hidden">
      
      {/* Top Header */}
      <div className="absolute top-0 w-full p-6 md:p-8 flex justify-between items-center z-20">
        <div className="flex items-center gap-2">
          <img src="/logo.png" alt="GestorJet" className="w-10 h-10 object-contain" />
          <span className="text-xl font-extrabold tracking-tight text-blue-600">
            Gestor<span className="text-zinc-500">Jet</span>
          </span>
        </div>
        <button className="w-10 h-10 rounded-full border border-zinc-200 flex items-center justify-center text-zinc-500 hover:bg-zinc-50 transition-colors">
          <span className="font-bold text-sm">?</span>
        </button>
      </div>

      {/* Left Side - Curved Background & Illustration (Hidden on mobile) */}
      <div className="hidden lg:flex w-1/2 relative items-center justify-center">
        {/* Soft blue curved background mimicking the pink iFood circle */}
        <div className="absolute -left-[20%] w-[120%] h-[150%] bg-[#f0f5ff] rounded-[100%] z-0" />
        
        {/* Custom Illustration from User */}
        <div className="relative z-10 flex items-center justify-center w-full max-w-4xl px-4">
           <img 
             src="/illustration-gestorjet.png" 
             alt="Ilustração GestorJet" 
             className="w-full h-auto" 
           />
        </div>
      </div>

      {/* Right Side - Login Card */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 relative z-10">
        <div className="w-full max-w-[440px] bg-white p-10 md:p-12 rounded-2xl shadow-[0_8px_40px_rgba(0,0,0,0.06)] border border-zinc-100">
          
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-zinc-900 mb-3 tracking-tight">
              Acesse sua conta!
            </h1>
            <p className="text-zinc-500 text-sm font-medium">
              Informe seus dados para continuar.
            </p>
          </div>

          {availableAccounts.length > 0 ? (
            <div className="space-y-4">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-zinc-800 text-center">Qual loja deseja acessar?</h3>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                {availableAccounts.map(account => (
                  <button
                    key={`${account.tenantId}-${account.id}`}
                    onClick={() => handleSelectAccount(account)}
                    className="w-full text-left p-4 rounded-xl border border-zinc-200 hover:border-blue-500 hover:bg-blue-50 transition-colors group flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-sm text-zinc-900 group-hover:text-blue-700 transition-colors">{account.tenantName || 'Restaurante'}</div>
                      <div className="text-xs text-zinc-500 mt-1">{account.role === 'ADMIN' ? 'Administrador' : account.role}</div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-blue-600 transition-colors" />
                  </button>
                ))}
              </div>
              <button onClick={() => setAvailableAccounts([])} className="w-full mt-4 text-sm font-bold text-zinc-500 hover:text-zinc-800 transition-colors text-center py-2">
                Voltar
              </button>
            </div>
          ) : (
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} required
                  className="w-full bg-white border border-zinc-300 rounded-md px-4 py-3.5 text-[15px] font-medium text-zinc-900 outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all placeholder:text-zinc-400"
                  placeholder="E-mail" />
              </div>
              
              <div>
                <div className="relative">
                  <input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} required
                    className="w-full bg-white border border-zinc-300 rounded-md px-4 py-3.5 text-[15px] font-medium text-zinc-900 outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all pr-12 placeholder:text-zinc-400"
                    placeholder="Senha" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 transition-colors p-2">
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-red-500 text-sm font-medium text-center">{error}</p>
              )}

              <button type="submit" disabled={loading}
                className="w-full bg-[#1b5df2] text-white py-3.5 rounded-md text-[15px] font-bold hover:bg-[#154ac2] transition-colors mt-2 disabled:opacity-70 flex items-center justify-center gap-2 shadow-sm">
                {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : null}
                {loading ? "Acessando..." : "Entrar"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
