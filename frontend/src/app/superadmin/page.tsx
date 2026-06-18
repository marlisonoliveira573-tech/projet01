"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, Eye, EyeOff, Shield } from "lucide-react";
import { verifySuperAdminLogin } from "@/app/actions";
import SuperAdminShell from "@/components/views/SuperAdminShell";

export default function SuperAdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [admin, setAdmin] = useState<{ id: string; name: string } | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(false);
    const res = await verifySuperAdminLogin(email, password);
    if (res.success && res.data) {
      setAdmin(res.data);
    } else {
      setError(true);
      setTimeout(() => setError(false), 3000);
    }
    setLoading(false);
  };

  if (admin) return <SuperAdminShell admin={admin} onLogout={() => setAdmin(null)} />;

  return (
    <div className="min-h-screen bg-[#060606] flex items-center justify-center p-4 relative overflow-hidden">
      
      {/* Premium Texture Background */}
      <div 
        className="absolute inset-0 z-0 pointer-events-none opacity-40" 
        style={{ 
          backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='20' height='20' viewBox='0 0 20 20' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23ffffff' fill-opacity='0.05' fill-rule='evenodd'%3E%3Ccircle cx='3' cy='3' r='1'/%3E%3Ccircle cx='13' cy='13' r='1'/%3E%3C/g%3E%3C/svg%3E\")"
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-zinc-900/40 via-transparent to-black pointer-events-none z-0" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-[420px]"
      >
        <div className="bg-zinc-950/60 backdrop-blur-2xl border border-white/10 p-10 rounded-2xl shadow-2xl">
          {/* Logo */}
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
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5 block">E-mail Corporativo</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="admin@gestorjet.com"
                required
                className="w-full bg-zinc-950/50 border border-zinc-800 rounded-xl px-4 py-3 text-sm font-medium text-white outline-none focus:border-zinc-500 transition-colors placeholder:text-zinc-600"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5 block">Senha de Acesso</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-zinc-950/50 border border-zinc-800 rounded-xl px-4 py-3 text-sm font-medium text-white outline-none focus:border-zinc-500 transition-colors pr-12 placeholder:text-zinc-600"
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors p-1">
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <AnimatePresence>
              {error && (
                <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="text-red-400 text-xs font-bold text-center bg-red-500/10 p-2 rounded-lg border border-red-500/20">
                  Credenciais inválidas.
                </motion.p>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-zinc-100 text-zinc-950 py-3 rounded-xl text-sm font-extrabold shadow-lg hover:bg-white transition-colors active:scale-95 mt-2 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? <div className="w-4 h-4 border-2 border-zinc-950/30 border-t-zinc-950 rounded-full animate-spin" /> : <Lock size={14} />}
              {loading ? "Autenticando..." : "Acessar GST"}
            </button>
          </form>
        </div>

      </motion.div>
    </div>
  );
}
