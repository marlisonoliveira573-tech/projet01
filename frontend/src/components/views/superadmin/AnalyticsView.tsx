"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { TrendingUp, Users, Activity, BarChart3, Store } from "lucide-react";
import { getAdvancedAnalytics } from "@/app/actions";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

export default function AnalyticsView() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const res = await getAdvancedAnalytics();
    if (res.success) setData(res.data);
    setLoading(false);
  };

  if (loading) {
    return <div className="text-center py-20 text-zinc-500">Carregando relatórios avançados...</div>;
  }

  if (!data) return null;

  const churnData = [
    { name: 'Ativos', value: data.churn.active, color: '#d4d4d8' }, // zinc-300
    { name: 'Inativos/Suspensos', value: data.churn.inactive, color: '#52525b' } // zinc-600
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-zinc-100">Relatórios Avançados</h2>
        <p className="text-sm text-zinc-500">Métricas de crescimento, churn e ranking global de lojas.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-6 bg-[#0c0c0e] border border-zinc-800 rounded-lg relative overflow-hidden flex flex-col justify-between border-t-[3px] border-t-zinc-300">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium text-zinc-400 text-[13px] uppercase tracking-wider">Volume Transacionado (GMV)</h3>
            <Activity size={16} className="text-zinc-300" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-3xl font-bold text-white tracking-tight">
              {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(data.gmv)}
            </p>
            <p className="text-xs text-zinc-500 mt-1">Soma de todos os pedidos da plataforma</p>
          </div>
        </div>

        <div className="p-6 bg-[#0c0c0e] border border-zinc-800 rounded-lg relative overflow-hidden flex flex-col justify-between border-t-[3px] border-t-zinc-400">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium text-zinc-400 text-[13px] uppercase tracking-wider">Saúde da Base (Retenção vs Churn)</h3>
            <Users size={16} className="text-zinc-400" strokeWidth={1.5} />
          </div>
          <div className="flex items-center gap-8 mt-1">
            <div>
              <p className="text-2xl font-bold text-white">{data.churn.active}</p>
              <p className="text-xs text-zinc-300 uppercase font-medium tracking-wider">Ativos</p>
            </div>
            <div className="h-8 w-px bg-zinc-800" />
            <div>
              <p className="text-2xl font-bold text-white">{data.churn.inactive}</p>
              <p className="text-xs text-zinc-500 uppercase font-medium tracking-wider">Inativos</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Gráfico Churn */}
        <div className="p-5 bg-[#0c0c0e] border border-zinc-800 rounded-lg">
          <h3 className="font-semibold text-zinc-200 mb-6 flex items-center gap-2 text-[14px]">
            <BarChart3 size={16} className="text-zinc-400" strokeWidth={1.5} />
            Distribuição de Contas
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={churnData} layout="vertical" margin={{ top: 0, right: 30, left: 20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" horizontal={false} />
                <XAxis type="number" stroke="#52525b" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis dataKey="name" type="category" stroke="#a1a1aa" fontSize={12} tickLine={false} axisLine={false} width={100} />
                <Tooltip 
                  cursor={{fill: '#27272a', opacity: 0.4}}
                  contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', borderRadius: '8px' }}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={32}>
                  {churnData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Ranking Lojas */}
        <div className="p-5 bg-[#0c0c0e] border border-zinc-800 rounded-lg flex flex-col">
          <h3 className="font-semibold text-zinc-200 mb-4 flex items-center gap-2 text-[14px]">
            <TrendingUp size={16} className="text-zinc-400" strokeWidth={1.5} />
            Top Lojas (Por Volume - GMV)
          </h3>
          
          <div className="flex-1 overflow-auto pr-2 space-y-3">
            {data.topStores.length === 0 ? (
              <div className="text-center text-zinc-500 text-sm py-10">Nenhum dado transacional ainda.</div>
            ) : (
              data.topStores.map((store: any, idx: number) => (
                <div key={store.id} className="flex items-center gap-4 p-3 bg-zinc-900/30 border border-zinc-800/50 rounded-md">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-zinc-200 text-sm truncate">{store.name}</h4>
                    <p className="text-[11px] text-zinc-500">{store.ordersCount} pedidos realizados</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-zinc-300 text-sm">
                      {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(store.gmv)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
