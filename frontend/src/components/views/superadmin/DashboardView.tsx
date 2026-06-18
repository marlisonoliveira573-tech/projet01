"use client";

import { useState, useEffect } from "react";
import { Building2, TrendingUp, DollarSign, ShoppingBag, AlertTriangle, CheckCircle2, Clock, RefreshCw } from "lucide-react";
import { getPlatformStats } from "@/app/actions";
import { cn } from "@/lib/utils";

interface Stats {
  totalTenants: number;
  activeTenants: number;
  suspendedTenants: number;
  inactiveTenants: number;
  totalOrders: number;
  totalRevenue: number;
  recentTenants: any[];
}

export default function DashboardView() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStats = async () => {
    setLoading(true);
    const res = await getPlatformStats();
    if (res.success) setStats(res.data);
    setLoading(false);
  };

  useEffect(() => { loadStats(); }, []);

  const statusColor: Record<string, string> = {
    ACTIVE: "text-zinc-300 border-zinc-500/30 bg-zinc-500/10",
    SUSPENDED: "text-zinc-400 border-zinc-600/30 bg-zinc-600/10",
    INACTIVE: "text-zinc-500 border-zinc-700 bg-zinc-800/30",
  };
  const statusLabel: Record<string, string> = { ACTIVE: "Ativa", SUSPENDED: "Suspensa", INACTIVE: "Inativa" };

  return (
    <div className="space-y-6 w-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight">Dashboard da Plataforma</h1>
          <p className="text-sm text-zinc-500 mt-0.5">Visão geral de todas as contas e métricas globais</p>
        </div>
        <button onClick={loadStats} disabled={loading} className="flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white transition-colors bg-zinc-900 border border-zinc-800 px-3 py-2 rounded-lg">
          <RefreshCw size={13} className={cn(loading && "animate-spin")} />
          Atualizar
        </button>
      </div>

      {/* Metric Cards */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-[#0c0c0e] border border-zinc-800 rounded-lg p-5 animate-pulse h-28" />
          ))}
        </div>
      ) : stats && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Contas Ativas", value: stats.activeTenants, icon: CheckCircle2, color: "text-zinc-300", border: "border-t-zinc-300" },
              { label: "Contas Suspensas", value: stats.suspendedTenants, icon: AlertTriangle, color: "text-zinc-400", border: "border-t-zinc-400" },
              { label: "Total de Pedidos", value: stats.totalOrders, icon: ShoppingBag, color: "text-zinc-300", border: "border-t-zinc-300" },
              { label: "Faturamento Total", value: `R$ ${stats.totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, icon: DollarSign, color: "text-zinc-400", border: "border-t-zinc-500" },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.label} className={cn("bg-[#0c0c0e] border border-zinc-800 rounded-lg p-5 flex flex-col justify-between border-t-[3px]", card.border)}>
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-[13px] text-zinc-400 font-medium uppercase tracking-wider">{card.label}</p>
                    <Icon size={16} className={card.color} strokeWidth={1.5} />
                  </div>
                  <p className="text-2xl font-bold text-white tracking-tight">{card.value}</p>
                </div>
              );
            })}
          </div>

          {/* Account summary row */}
          <div className="bg-[#0c0c0e] border border-zinc-800 rounded-lg p-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 size={16} className="text-zinc-500" strokeWidth={1.5} />
              <h3 className="font-semibold text-zinc-200 text-[13px]">Total de Contas: <span className="text-white font-bold">{stats.totalTenants}</span></h3>
            </div>
            <div className="flex gap-4">
              {[
                { label: `${stats.activeTenants} Ativas`, color: "bg-zinc-300" },
                { label: `${stats.suspendedTenants} Suspensas`, color: "bg-zinc-500" },
                { label: `${stats.inactiveTenants} Inativas`, color: "bg-zinc-700" },
              ].map(s => (
                <div key={s.label} className="flex items-center gap-2">
                  <div className={cn("w-2 h-2 rounded-full", s.color)} />
                  <span className="text-xs text-zinc-400 font-medium">{s.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent accounts */}
          <div className="bg-[#0c0c0e] border border-zinc-800 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 bg-zinc-900/30">
              <h3 className="font-semibold text-zinc-200 text-[13px] uppercase tracking-wider">Contas Recentes</h3>
            </div>
            <div className="divide-y divide-zinc-800">
              {stats.recentTenants.length === 0 ? (
                <p className="text-center py-8 text-zinc-600 text-sm">Nenhuma conta cadastrada ainda.</p>
              ) : stats.recentTenants.map((t: any) => (
                <div key={t.id} className="px-5 py-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div>
                      <p className="font-semibold text-zinc-200 text-[13px] leading-tight">{t.name}</p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">{t.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {t.lastLoginAt && (
                      <div className="hidden sm:flex items-center gap-1 text-[11px] text-zinc-600">
                        <Clock size={11} />
                        {new Date(t.lastLoginAt).toLocaleDateString('pt-BR')}
                      </div>
                    )}
                    <span className={cn("px-2 py-0.5 rounded text-[10px] font-bold border", statusColor[t.status] ?? statusColor.INACTIVE)}>
                      {statusLabel[t.status] ?? t.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
