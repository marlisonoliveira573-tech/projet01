"use client";

import { useMemo, useState, useRef, useEffect } from "react";

import { motion, AnimatePresence } from "framer-motion";
import { TrendingUp, DollarSign, ShoppingBag, Clock, ArrowUpRight, ArrowDownRight, Sparkles, ChevronDown, Check } from "lucide-react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useOrders } from "@/contexts/OrdersContext";
import { useSettings } from "@/contexts/SettingsContext";
import { cn } from "@/lib/utils";

// Mocks serão controlados dentro do componente

const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.04 } } };
const itemVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.4 } } };

const originLabels: Record<string, string> = {
  DELIVERY_APP: "Cardápio Digital / Delivery",
  APP_SALON: "Cardápio Digital / Local",
  APP_TAKEAWAY: "Cardápio Digital / Retirada",
  DELIVERY_MANUAL: "Delivery Unidade",
  DELIVERY_IFOOD: "iFood",
  DELIVERY_WHATSAPP: "WhatsApp",
  TAKEAWAY: "Retirada / Balcão",
  SALON: "Local / Balcão",
  QR_CODE: "Mesa / Local",
  TABLE_TAKEAWAY: "Mesa / Retirada",
  TOTEM: "Totem"
};

export default function DashboardView() {
  const { orders } = useOrders();
  const { settings } = useSettings();
  const [originFilter, setOriginFilter] = useState<string[]>([]);
  const [periodFilter, setPeriodFilter] = useState<string>("hoje");
  const [dateFilter, setDateFilter] = useState<string>("");
  const [timeStart, setTimeStart] = useState<string>("");
  const [timeEnd, setTimeEnd] = useState<string>("");
  const [originDropdownOpen, setOriginDropdownOpen] = useState(false);
  const originDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (originDropdownRef.current && !originDropdownRef.current.contains(e.target as Node)) {
        setOriginDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getSyntheticOrigin = (o: any) => {
    let syntheticOrigin = o.origin;
    if (o.attendantName === 'Cardápio Digital') {
      if (o.origin === 'SALON') syntheticOrigin = 'APP_SALON';
      else if (o.origin === 'TAKEAWAY') syntheticOrigin = 'APP_TAKEAWAY';
    } else if (o.tableNumber && o.origin === 'TAKEAWAY') {
      syntheticOrigin = 'TABLE_TAKEAWAY';
    }
    return syntheticOrigin;
  };
  
  const filteredBaseOrders = useMemo(() => {
    return orders.filter(o => {
      // Filtro de Origem
      if (originFilter.length > 0 && !originFilter.includes(getSyntheticOrigin(o))) return false;
      
      // Filtro de Data / Período
      if (periodFilter === 'custom') {
        if (!dateFilter) return false;
        
        const d = new Date(o.timestamp);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const orderDateStr = `${yyyy}-${mm}-${dd}`;
        if (orderDateStr !== dateFilter) return false;
      } else if (periodFilter !== 'tudo') {
        const orderDate = new Date(o.timestamp);
        const now = new Date();
        now.setHours(23, 59, 59, 999);
        
        let daysToSubtract = 0;
        if (periodFilter === 'hoje') daysToSubtract = 0;
        else if (periodFilter === '5_dias') daysToSubtract = 5;
        else if (periodFilter === '15_dias') daysToSubtract = 15;
        else if (periodFilter === '30_dias') daysToSubtract = 30;
        
        const pastDate = new Date();
        pastDate.setDate(pastDate.getDate() - daysToSubtract);
        pastDate.setHours(0, 0, 0, 0);
        
        if (orderDate < pastDate || orderDate > now) return false;
      }
      
      // Filtro de Horário
      if (timeStart && o.createdAt < timeStart) return false;
      if (timeEnd && o.createdAt > timeEnd) return false;
      
      return true;
    });
  }, [orders, originFilter, periodFilter, dateFilter, timeStart, timeEnd]);
  
  const todayOrders = filteredBaseOrders;

  const totalPedidos = todayOrders.length;
  const totalFaturamento = todayOrders.reduce((acc, o) => acc + o.total, 0);
  const totalItems = todayOrders.reduce((acc, o) => acc + o.items.reduce((sum, i) => sum + i.quantity, 0), 0);
  const avgItems = totalPedidos > 0 ? (totalItems / totalPedidos).toFixed(1) : "0";

  const cards = [
    { title: "Faturamento", value: `R$ ${totalFaturamento.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, change: "Filtrado", isUp: true, icon: DollarSign },
    { title: "Pedidos", value: `${totalPedidos}`, change: "Filtrado", isUp: true, icon: ShoppingBag },
    { title: "Ticket Médio", value: totalPedidos > 0 ? `R$ ${(totalFaturamento / totalPedidos).toFixed(2)}` : "R$ 0", change: "Filtrado", isUp: true, icon: TrendingUp },
  ];

  const chartData = useMemo(() => {
    const isMultiDay = periodFilter !== 'hoje' && periodFilter !== 'custom';
    
    let defaultStart = 0;
    let defaultEnd = 23;
    if (settings?.schedule) {
      let minH = 24;
      let maxH = 0;
      settings.schedule.forEach(s => {
        if (s.isOpen) {
          const o = parseInt(s.openTime.split(':')[0]);
          const c = parseInt(s.closeTime.split(':')[0]);
          if (!isNaN(o) && o < minH) minH = o;
          if (!isNaN(c) && c > maxH) maxH = c;
        }
      });
      if (minH <= maxH && minH !== 24) {
        defaultStart = minH;
        defaultEnd = maxH;
      }
    }

    const startHour = timeStart ? parseInt(timeStart.split(':')[0]) : defaultStart;
    let endHour = timeEnd ? parseInt(timeEnd.split(':')[0]) : defaultEnd;
    if (endHour < startHour) endHour = defaultEnd >= startHour ? defaultEnd : 23;

    const map: Record<string, number> = {};

    if (isMultiDay && periodFilter !== 'tudo') {
      let daysCount = 5;
      if (periodFilter === '15_dias') daysCount = 15;
      if (periodFilter === '30_dias') daysCount = 30;

      for (let i = daysCount; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        
        for (let h = startHour; h <= endHour; h++) {
          const hourStr = String(h).padStart(2, '0') + ':00';
          map[`${dateStr} ${hourStr}`] = 0;
        }
      }
    } else if (!isMultiDay) {
      for (let h = startHour; h <= endHour; h++) {
        const hourStr = String(h).padStart(2, '0') + ':00';
        map[hourStr] = 0;
      }
    }

    if (filteredBaseOrders.length > 0) {
      filteredBaseOrders.forEach(o => {
        const d = new Date(o.timestamp);
        const dateStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        const hourStr = o.createdAt.split(':')[0] + ':00';
        
        if (isMultiDay) {
          const key = `${dateStr} ${hourStr}`;
          if (map[key] !== undefined) {
            map[key] += o.total;
          } else if (periodFilter === 'tudo' || (!timeStart && !timeEnd)) {
            map[key] = (map[key] || 0) + o.total;
          }
        } else {
          const key = hourStr;
          if (map[key] !== undefined) {
            map[key] += o.total;
          } else if (!timeStart && !timeEnd) {
            map[key] = (map[key] || 0) + o.total;
          }
        }
      });
    }

    const sortedKeys = Object.keys(map).sort();
    return sortedKeys.map(k => {
      let displayTime = k;
      if (isMultiDay) {
        // k é "YYYY-MM-DD HH:00"
        const [dPart, tPart] = k.split(' ');
        const dParts = dPart.split('-');
        displayTime = `${dParts[2]}/${dParts[1]} ${tPart}`;
      }
      return {
        time: displayTime,
        total: map[k]
      };
    });
  }, [filteredBaseOrders, timeStart, timeEnd, periodFilter, settings]);

  const topProducts = useMemo(() => {
    if (filteredBaseOrders.length === 0) return [];
    const productMap: Record<string, { name: string, qtd: number, val: number }> = {};
    
    filteredBaseOrders.forEach(o => {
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
  }, [filteredBaseOrders]);

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="w-full h-full pb-2 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-6 shrink-0">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Visão Geral</h1>
        </div>
        <div className="flex items-center gap-3">
          <select 
            value={periodFilter} 
            onChange={e => setPeriodFilter(e.target.value)} 
            className="px-3 py-2 bg-background border border-border/60 rounded-xl text-sm font-sans font-semibold focus:border-primary outline-none text-muted-foreground shadow-sm cursor-pointer min-w-[140px]"
            title="Filtrar por Período"
          >
            <option value="hoje">Hoje</option>
            <option value="5_dias">Últimos 5 dias</option>
            <option value="15_dias">Últimos 15 dias</option>
            <option value="30_dias">Últimos 30 dias</option>
            <option value="tudo">Todo o período</option>
            <option value="custom">Data Específica</option>
          </select>
          
          {periodFilter === 'custom' && (
            <input 
              type="date" 
              value={dateFilter} 
              onChange={e => setDateFilter(e.target.value)} 
              className="px-3 py-2 bg-background border border-border/60 rounded-xl text-sm font-sans font-semibold focus:border-primary outline-none text-muted-foreground shadow-sm cursor-pointer"
              title="Filtrar por Dia"
            />
          )}
          <div className="flex items-center bg-background border border-border/60 rounded-xl shadow-sm px-3 focus-within:border-primary overflow-hidden transition-colors">
            <Clock size={15} className="text-muted-foreground mr-2" />
            <input 
              type="time" 
              value={timeStart} 
              onChange={e => setTimeStart(e.target.value)} 
              className="py-2 bg-transparent text-sm font-sans font-semibold outline-none text-muted-foreground w-auto min-w-[75px]"
              title="Horário Inicial"
            />
            <span className="text-muted-foreground/50 font-bold px-2 text-xs uppercase tracking-wider">até</span>
            <input 
              type="time" 
              value={timeEnd} 
              onChange={e => setTimeEnd(e.target.value)} 
              className="py-2 bg-transparent text-sm font-sans font-semibold outline-none text-muted-foreground w-auto min-w-[75px]"
              title="Horário Final"
            />
          </div>
          
          <div className="relative" ref={originDropdownRef}>
            <button 
              onClick={() => setOriginDropdownOpen(!originDropdownOpen)}
              className="px-4 py-2 bg-background border border-border/60 rounded-xl text-sm font-sans font-semibold focus:border-primary outline-none transition-colors flex items-center justify-between min-w-[200px] shadow-sm"
            >
              <span className="truncate mr-2">
                {originFilter.length === 0 ? "Todas Origens" : `${originFilter.length} Selecionada${originFilter.length > 1 ? 's' : ''}`}
              </span>
              <ChevronDown size={16} className="text-muted-foreground shrink-0" />
            </button>
          <AnimatePresence>
            {originDropdownOpen && (
              <motion.div 
                initial={{ opacity: 0, y: 5 }} 
                animate={{ opacity: 1, y: 0 }} 
                exit={{ opacity: 0, y: 5 }} 
                className="absolute top-full right-0 mt-2 w-[240px] bg-card border border-border/60 rounded-xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] z-50 overflow-hidden flex flex-col"
              >
                <div className="max-h-[300px] overflow-y-auto p-1 scrollbar-hide">
                  <button
                    onClick={() => setOriginFilter([])}
                    className={cn("w-full text-left px-3 py-2.5 text-[13px] font-sans font-semibold rounded-lg flex items-center gap-3 transition-colors", originFilter.length === 0 ? "bg-primary/10 text-primary" : "hover:bg-muted text-foreground")}
                  >
                    <div className={cn("w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors", originFilter.length === 0 ? "bg-primary border-primary text-primary-foreground" : "border-border/60")}>
                      {originFilter.length === 0 && <Check size={12} strokeWidth={3} />}
                    </div>
                    Todas Origens
                  </button>
                  {Object.entries(originLabels).map(([val, label]) => {
                    const isSelected = originFilter.includes(val);
                    return (
                      <button
                        key={val}
                        onClick={() => setOriginFilter(prev => isSelected ? prev.filter(x => x !== val) : [...prev, val])}
                        className={cn("w-full text-left px-3 py-2.5 text-[13px] font-sans font-semibold rounded-lg flex items-center gap-3 transition-colors", isSelected ? "bg-primary/5 text-foreground" : "hover:bg-muted text-muted-foreground")}
                      >
                        <div className={cn("w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors", isSelected ? "bg-primary border-primary text-primary-foreground" : "border-border/60")}>
                          {isSelected && <Check size={12} strokeWidth={3} />}
                        </div>
                        {label}
                      </button>
                    )
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 shrink-0 mb-2">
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
              <div className="absolute -right-8 -top-8 size-32 bg-gradient-to-bl from-blue-500/[0.06] via-blue-500/[0.02] to-transparent rounded-full blur-2xl group-hover:from-blue-500/[0.10] group-hover:via-blue-500/[0.04] transition-all duration-700" />
              
              {/* Reflexo interno diagonal */}
              <div className="absolute inset-0 bg-gradient-to-br from-white/[0.02] via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
              
              <div className="relative z-10">
                <div className="flex justify-between items-start mb-5">
                  <div className="p-2.5 bg-muted/60 border border-border/30 rounded-xl backdrop-blur-sm">
                    <card.icon size={18} className="text-muted-foreground group-hover:text-foreground transition-colors duration-500" strokeWidth={1.8} />
                  </div>
                  <div className={`flex items-center gap-1 text-xs font-semibold tracking-wide ${card.isUp ? 'text-blue-500' : 'text-rose-500'}`}>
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 flex-1 min-h-0">
        <motion.div variants={itemVariants} className="lg:col-span-2 glass-card p-6 rounded-2xl flex flex-col h-full min-h-0">
          <div className="mb-6">
            <h3 className="text-lg font-semibold">
              {periodFilter === 'hoje' || periodFilter === 'custom' ? "Faturamento por Horário" : "Faturamento por Período"}
            </h3>
            <p className="text-sm text-muted-foreground">Evolução de vendas em tempo real</p>
          </div>
          <div className="flex-1 min-h-0 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" opacity={0.5} />
                <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} dy={10} tickFormatter={(value) => value && value.includes(' ') ? value.split(' ')[1] : value} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} tickFormatter={(value) => `R$${value/1000}k`} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--color-card)', borderColor: 'var(--color-border)', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} itemStyle={{ color: 'var(--color-foreground)' }} cursor={{ stroke: 'var(--color-muted)', strokeWidth: 1 }} />
                <Line type="monotone" dataKey="total" stroke="#0068ff" strokeWidth={3} dot={false} activeDot={{ r: 6 }} />
              </LineChart>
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
