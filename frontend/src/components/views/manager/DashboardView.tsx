"use client";

import { useMemo } from "react";

import { motion } from "framer-motion";
import { TrendingUp, DollarSign, ShoppingBag, Clock, ArrowUpRight, ArrowDownRight, Sparkles } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useOrders } from "@/contexts/OrdersContext";

// Mocks serão controlados dentro do componente

const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.04 } } };
const itemVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.4 } } };

export default function DashboardView() {
  const { orders } = useOrders();
  
  // Filter to today's orders only for accurate "today" metrics
  const todayOrders = useMemo(() => {
    const now = new Date();
    const todayStr = now.toLocaleDateString('pt-BR');
    return orders.filter(o => {
      const orderDate = new Date(o.timestamp).toLocaleDateString('pt-BR');
      return orderDate === todayStr;
    });
  }, [orders]);

  const totalPedidos = todayOrders.length;
  const totalFaturamento = todayOrders.reduce((acc, o) => acc + o.total, 0);
  const totalItems = todayOrders.reduce((acc, o) => acc + o.items.reduce((sum, i) => sum + i.quantity, 0), 0);
  const avgItems = totalPedidos > 0 ? (totalItems / totalPedidos).toFixed(1) : "0";

  const cards = [
    { title: "Faturamento Hoje", value: `R$ ${totalFaturamento.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, change: "Hoje", isUp: true, icon: DollarSign },
    { title: "Pedidos Hoje", value: `${totalPedidos}`, change: "Hoje", isUp: true, icon: ShoppingBag },
    { title: "Ticket Médio", value: totalPedidos > 0 ? `R$ ${(totalFaturamento / totalPedidos).toFixed(2)}` : "R$ 0", change: "Hoje", isUp: true, icon: TrendingUp },
    { title: "Itens p/ Pedido", value: avgItems, change: "Hoje", isUp: true, icon: ShoppingBag },
  ];

  const chartData = useMemo(() => {
    if (orders.length === 0) {
      return [
        { time: '08:00', total: 0 }, { time: '10:00', total: 0 }, { time: '12:00', total: 0 },
        { time: '14:00', total: 0 }, { time: '16:00', total: 0 }, { time: '18:00', total: 0 },
        { time: '20:00', total: 0 }, { time: '22:00', total: 0 }, { time: '23:59', total: 0 },
      ];
    }
    
    // Agrupa por hora
    const hoursMap: Record<string, number> = {};
    orders.forEach(o => {
      const hour = o.createdAt.split(':')[0] + ':00';
      hoursMap[hour] = (hoursMap[hour] || 0) + o.total;
    });

    const hours = Object.keys(hoursMap).sort();
    return hours.map(h => ({ time: h, total: hoursMap[h] }));
  }, [orders]);

  const topProducts = useMemo(() => {
    if (orders.length === 0) return [];
    const productMap: Record<string, { name: string, qtd: number, val: number }> = {};
    
    orders.forEach(o => {
      o.items.forEach(item => {
        if (!productMap[item.id]) {
          productMap[item.id] = { name: item.name, qtd: 0, val: 0 };
        }
        productMap[item.id].qtd += item.quantity;
        productMap[item.id].val += item.price * item.quantity;
      });
    });

    const sorted = Object.values(productMap).sort((a, b) => b.qtd - a.qtd).slice(0, 5);
    return sorted.map(p => ({
      name: p.name,
      qtd: p.qtd,
      val: `R$ ${p.val.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
    }));
  }, [orders]);

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="w-full h-full pb-2 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-6 shrink-0">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Visão Geral</h1>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 shrink-0 mb-6">
        {cards.map((card, i) => (
          <motion.div 
            key={i} 
            variants={itemVariants} 
            className="relative p-[1px] rounded-2xl overflow-hidden group"
          >
            {/* Borda com gradiente luminoso sutil */}
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/[0.08] via-transparent to-white/[0.03] group-hover:from-white/[0.12] group-hover:to-white/[0.06] transition-all duration-700" />
            
            {/* Card interno */}
            <div className="relative bg-card rounded-[15px] p-6 overflow-hidden">
              {/* Efeito de luz superior — feixe sutil */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[70%] h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              
              {/* Glow ambiente no canto superior direito */}
              <div className="absolute -right-8 -top-8 size-32 bg-gradient-to-bl from-emerald-500/[0.06] via-emerald-500/[0.02] to-transparent rounded-full blur-2xl group-hover:from-emerald-500/[0.10] group-hover:via-emerald-500/[0.04] transition-all duration-700" />
              
              {/* Reflexo interno diagonal */}
              <div className="absolute inset-0 bg-gradient-to-br from-white/[0.02] via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
              
              <div className="relative z-10">
                <div className="flex justify-between items-start mb-5">
                  <div className="p-2.5 bg-muted/60 border border-border/30 rounded-xl backdrop-blur-sm">
                    <card.icon size={18} className="text-muted-foreground group-hover:text-foreground transition-colors duration-500" strokeWidth={1.8} />
                  </div>
                  <div className={`flex items-center gap-1 text-xs font-semibold tracking-wide ${card.isUp ? 'text-emerald-500' : 'text-rose-500'}`}>
                    {card.isUp ? <ArrowUpRight size={14} strokeWidth={2.5} /> : <ArrowDownRight size={14} strokeWidth={2.5} />}
                    {card.change}
                  </div>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-semibold uppercase tracking-wider mb-1.5">{card.title}</p>
                  <h3 className="text-[22px] font-bold tracking-tight text-foreground">{card.value}</h3>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
        <motion.div variants={itemVariants} className="lg:col-span-2 glass-card p-6 rounded-2xl flex flex-col h-full min-h-0">
          <div className="mb-6">
            <h3 className="text-lg font-semibold">Faturamento por Horário</h3>
            <p className="text-sm text-muted-foreground">Evolução de vendas em tempo real</p>
          </div>
          <div className="flex-1 min-h-0 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" opacity={0.5} />
                <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} tickFormatter={(value) => `R$${value/1000}k`} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--color-card)', borderColor: 'var(--color-border)', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} itemStyle={{ color: 'var(--color-foreground)' }} />
                <Area type="monotone" dataKey="total" stroke="var(--color-primary)" strokeWidth={3} fillOpacity={1} fill="url(#colorTotal)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="glass-card p-6 rounded-2xl flex flex-col">
          <div className="mb-6">
            <h3 className="text-lg font-semibold">Top Produtos</h3>
            <p className="text-sm text-muted-foreground">Mais vendidos no dia</p>
          </div>
          <div className="flex-1 flex flex-col gap-4">
            {topProducts.length > 0 ? topProducts.map((prod, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-xl hover:bg-muted/30 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">#{i+1}</div>
                  <div>
                    <p className="font-medium text-sm">{prod.name}</p>
                    <p className="text-xs text-muted-foreground">{prod.qtd} pedidos</p>
                  </div>
                </div>
                <div className="font-semibold text-sm">{prod.val}</div>
              </div>
            )) : (
              <div className="h-full flex items-center justify-center text-muted-foreground text-sm font-medium">
                Nenhuma venda registrada ainda.
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
