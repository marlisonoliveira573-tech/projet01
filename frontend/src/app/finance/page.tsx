"use client";

import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  TrendingUp, TrendingDown, DollarSign, Wallet, 
  ArrowUpRight, ArrowDownRight, CreditCard,
  Plus, Calendar, MoreHorizontal, Filter, CheckCircle2,
  X, Trash2, RotateCcw, Lock, Search, ShoppingBag, RefreshCw
} from "lucide-react";
import { cn } from "@/lib/utils";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend
} from 'recharts';
import { useSession } from "@/contexts/SessionContext";
import { verifyLogin, deleteAllOrders } from "@/app/actions";
import { getFinancialMovements, createFinancialMovement } from "@/app/financeActions";

export type FinanceTransaction = {
  id: string;
  description: string;
  type: 'INCOME' | 'EXPENSE';
  amount: number;
  date: string | Date;
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'REFUNDED';
  category: string;
};

export default function FinanceDashboard() {
  const [activeTab, setActiveTab] = useState<'RESUMO' | 'DRE' | 'LANCAMENTOS' | 'HISTORICO'>('RESUMO');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  // States para Filtros de Histórico
  const [historySearch, setHistorySearch] = useState("");
  const [historyStartDate, setHistoryStartDate] = useState("");
  const [historyEndDate, setHistoryEndDate] = useState("");
  
  const { user } = useSession();
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchTransactions = async () => {
    if (!user?.tenantId) return;
    setIsLoading(true);
    const res = await getFinancialMovements(user.tenantId);
    if (res.success && res.movements) {
      setTransactions(res.movements as any);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchTransactions();
  }, [user]);

  // Formulário de Nova Transação
  const [newDesc, setNewDesc] = useState("");
  const [newType, setNewType] = useState<'INCOME'|'EXPENSE'>("EXPENSE");
  const [newAmount, setNewAmount] = useState("");
  const [newCategory, setNewCategory] = useState("Despesas Diversas");

  // Modal de Zerar Histórico
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [clearPassword, setClearPassword] = useState("");
  const [clearError, setClearError] = useState(false);
  const [clearAgreed, setClearAgreed] = useState(false);

  const handlePay = async (id: string) => {
    setActiveDropdown(null);
    // Para simplificar, vou alterar localmente para demonstração.
    // Numa versão final real idealmente chamaríamos updateFinancialMovement
    setTransactions(prev => prev.map(t => t.id === id ? {...t, status: 'PAID'} : t));
  };

  const handleDelete = async (id: string) => {
    setActiveDropdown(null);
    // Para simplificar, vou alterar localmente para demonstração.
    setTransactions(prev => prev.filter(t => t.id !== id));
  };

  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!newDesc || !newAmount || !user?.tenantId) return;

    const res = await createFinancialMovement({
      tenantId: user.tenantId,
      description: newDesc,
      type: newType,
      amount: parseFloat(newAmount),
      category: newCategory,
      status: 'PAID'
    });

    if (res.success && res.movement) {
      setTransactions([res.movement as any, ...transactions]);
    }

    setIsModalOpen(false);
    setNewDesc("");
    setNewAmount("");
  };

  const [isClearing, setIsClearing] = useState(false);

  const handleClearHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !clearAgreed) return;

    setIsClearing(true);
    const res = await verifyLogin(user.email, clearPassword);
    setIsClearing(false);

    if (res.success) {
      setIsClearing(true);
      const resDel = await deleteAllOrders(user.tenantId);
      setIsClearing(false);
      
      if(resDel.success) {
        setTransactions([]);
        setIsClearModalOpen(false);
        setClearPassword("");
        setClearError(false);
        setClearAgreed(false);
      } else {
        setClearError(true);
      }
    } else {
      setClearError(true);
      setTimeout(() => setClearError(false), 2000);
    }
  };

  // Cálculos dinâmicos
  const totalReceitas = transactions.filter(t => t.type === 'INCOME' && t.status === 'PAID').reduce((acc, curr) => acc + curr.amount, 0);
  const totalDespesas = transactions.filter(t => t.type === 'EXPENSE' && t.status === 'PAID').reduce((acc, curr) => acc + curr.amount, 0);
  const lucroReal = totalReceitas - totalDespesas; 

  const dreData = useMemo(() => {
    const deliveryFees = transactions.filter(t => t.type === 'EXPENSE' && t.category === 'Deduções de Venda' && t.status === 'PAID').reduce((acc, curr) => acc + curr.amount, 0);
    const cmv = transactions.filter(t => t.type === 'EXPENSE' && t.category === 'CMV (Insumos)' && t.status === 'PAID').reduce((acc, curr) => acc + curr.amount, 0);
    const fixes = transactions.filter(t => t.type === 'EXPENSE' && t.category === 'Despesas Fixas' && t.status === 'PAID').reduce((acc, curr) => acc + curr.amount, 0);
    const estornos = transactions.filter(t => t.type === 'EXPENSE' && t.category === 'Devoluções e Estornos' && t.status === 'PAID').reduce((acc, curr) => acc + curr.amount, 0);
    const impostos = totalReceitas * 0.04; // Imposto simples fictício
    
    return [
      { label: "Receita Bruta Total", value: totalReceitas, type: "total" },
      { label: "(-) Taxas e Deduções", value: -deliveryFees, type: "deduction" },
      { label: "(-) Devoluções e Estornos", value: -estornos, type: "deduction" },
      { label: "(-) Impostos (Estimativa 4%)", value: -impostos, type: "deduction" },
      { label: "Receita Líquida", value: totalReceitas - deliveryFees - estornos - impostos, type: "total_sub" },
      { label: "(-) CMV (Custos de Insumos)", value: -cmv, type: "cogs" },
      { label: "Margem de Contribuição", value: (totalReceitas - deliveryFees - estornos - impostos) - cmv, type: "total_sub" },
      { label: "(-) Despesas Fixas", value: -fixes, type: "expense" },
      { label: "Lucro Líquido", value: (totalReceitas - deliveryFees - estornos - impostos) - cmv - fixes, type: "net_profit" },
    ];
  }, [totalReceitas, transactions]);

  const expensesData = useMemo(() => {
    if (totalDespesas === 0) return [];
    const colors = ['#0068ff', '#64748b', '#94a3b8', '#cbd5e1', '#f43f5e'];
    const expensesByCategory: Record<string, number> = {};
    transactions.filter(t => t.type === 'EXPENSE' && t.status === 'PAID').forEach(t => {
      expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + t.amount;
    });
    return Object.keys(expensesByCategory).map((cat, i) => ({
      name: cat,
      value: expensesByCategory[cat],
      color: colors[i % colors.length]
    }));
  }, [transactions, totalDespesas]);

  const weeklyData = useMemo(() => {
    return [
      { name: 'Qua', receitas: 0, despesas: 0 },
      { name: 'Qui', receitas: 0, despesas: 0 },
      { name: 'Sex', receitas: 0, despesas: 0 },
      { name: 'Sáb', receitas: 0, despesas: 0 },
      { name: 'Dom', receitas: 0, despesas: 0 },
      { name: 'Ontem', receitas: 0, despesas: 0 },
      { name: 'Hoje', receitas: totalReceitas, despesas: totalDespesas },
    ];
  }, [totalReceitas, totalDespesas]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      let matchesSearch = true;
      let matchesStart = true;
      let matchesEnd = true;

      if (historySearch.trim() !== '') {
        const searchTerm = historySearch.toLowerCase();
        matchesSearch = !!(t.description.toLowerCase().includes(searchTerm) || t.category.toLowerCase().includes(searchTerm));
      }

      if (historyStartDate) {
        const tDate = new Date(t.date);
        const startDate = new Date(historyStartDate);
        startDate.setHours(0, 0, 0, 0);
        matchesStart = tDate >= startDate;
      }

      if (historyEndDate) {
        const tDate = new Date(t.date);
        const endDate = new Date(historyEndDate);
        endDate.setHours(23, 59, 59, 999);
        matchesEnd = tDate <= endDate;
      }

      return matchesSearch && matchesStart && matchesEnd;
    });
  }, [transactions, historySearch, historyStartDate, historyEndDate]);

  return (
    <div className="flex flex-col overflow-hidden w-full pb-2 relative" style={{ height: 'calc(100vh - 145px)' }}>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 shrink-0">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Financeiro & DRE</h1>
        </div>

        <div className="flex gap-2">
          <button 
            onClick={() => setIsClearModalOpen(true)}
            className="bg-card text-blue-500 border border-blue-500/20 px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 hover:bg-blue-500/10 transition-colors active:scale-95"
            title="Zerar dados do dia"
          >
            <RotateCcw size={16} /> Zerar Histórico
          </button>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 shadow-lg shadow-primary/25 hover:bg-primary/90 transition-all active:scale-95"
          >
            <Plus size={16} /> Lançamento
          </button>
        </div>
      </div>

      {/* Navegação de Tabs */}
      <div className="flex gap-2 mb-6 border-b border-border/50 pb-px overflow-x-auto no-scrollbar shrink-0">
        {['RESUMO', 'DRE', 'LANCAMENTOS', 'HISTORICO'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as any)}
            className={cn(
              "px-6 py-3 text-sm font-bold border-b-2 transition-colors whitespace-nowrap",
              activeTab === tab 
                ? "border-primary text-primary" 
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
            )}
          >
            {tab === 'RESUMO' ? 'Visão Geral' : tab === 'LANCAMENTOS' ? 'A Pagar / Receber' : tab === 'HISTORICO' ? 'Histórico Geral' : tab}
          </button>
        ))}
      </div>

      {activeTab === 'RESUMO' && (
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: 'easeOut' }} className="flex-1 flex flex-col min-h-0 space-y-4">
          {/* Cards de KPIs Dinâmicos */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 shrink-0">
            {/* Receitas Geradas */}
            <div className="bg-card border border-border/60 rounded-xl p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className="p-2 bg-muted/40 border border-border/50 text-muted-foreground rounded-lg">
                    <TrendingUp size={18} strokeWidth={2} />
                  </div>
                  <span className="flex items-center text-[11px] font-medium text-muted-foreground bg-muted/30 border border-border/50 px-2 py-1 rounded">
                    <ArrowUpRight size={14} className="mr-1 opacity-70" /> Tempo Real
                  </span>
                </div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Receitas Recebidas</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground">R$ {totalReceitas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</h3>
              </div>
            </div>

            {/* Despesas e Custos */}
            <div className="bg-card border border-border/60 rounded-xl p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className="p-2 bg-muted/40 border border-border/50 text-muted-foreground rounded-lg">
                    <TrendingDown size={18} strokeWidth={2} />
                  </div>
                  <span className="flex items-center text-[11px] font-medium text-muted-foreground bg-muted/30 border border-border/50 px-2 py-1 rounded">
                    <ArrowDownRight size={14} className="mr-1 opacity-70" /> Tempo Real
                  </span>
                </div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Despesas Pagas</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground">R$ {totalDespesas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</h3>
              </div>
            </div>

            {/* Saldo em Caixa */}
            <div className="bg-card border border-border/60 rounded-xl p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className="p-2 bg-muted/40 border border-border/50 text-muted-foreground rounded-lg">
                    <Wallet size={18} strokeWidth={2} />
                  </div>
                  <button 
                    onClick={() => { fetchTransactions(); }}
                    className="flex items-center text-[11px] font-medium text-muted-foreground bg-muted/30 border border-border/50 px-2 py-1 rounded hover:bg-muted/50 transition-colors cursor-pointer active:scale-95"
                  >
                    <RefreshCw className={cn("mr-1.5", isLoading && "animate-spin")} size={12} /> Atualizar Agora
                  </button>
                </div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Saldo em Caixa</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground">R$ {lucroReal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</h3>
              </div>
            </div>
          </div>

          {/* Gráficos */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-1 min-h-0">
            {/* Receitas vs Despesas */}
            <div className="lg:col-span-2 bg-card border border-border/60 rounded-xl p-6 shadow-sm h-full min-h-0 flex flex-col">
              <h3 className="text-base font-semibold mb-6 shrink-0 text-foreground">Receitas vs Despesas (Últimos 7 dias)</h3>
              <div className="flex-1 min-h-0 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="name" stroke="#a1a1aa" fontSize={12} tickLine={false} axisLine={false} tick={{ fill: '#a1a1aa' }} />
                    <YAxis stroke="#a1a1aa" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `R$${value/1000}k`} tick={{ fill: '#a1a1aa' }} />
                    <Tooltip 
                      cursor={{fill: 'hsl(var(--muted))', opacity: 0.4}}
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '8px', border: '1px solid hsl(var(--border))', color: '#ffffff' }}
                      itemStyle={{ color: '#ffffff' }}
                    />
                    <Legend wrapperStyle={{ color: '#a1a1aa', fontSize: '12px' }} />
                    <Bar dataKey="receitas" name="Receitas" fill="#0068ff" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="despesas" name="Despesas" fill="#64748b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Composição de Gastos */}
            <div className="bg-card border border-border/60 rounded-xl p-6 shadow-sm h-full min-h-0 flex flex-col">
              <div className="flex flex-col flex-1">
                <h3 className="text-base font-semibold mb-1 text-foreground">Composição de Gastos (Mês)</h3>
                <p className="text-sm text-muted-foreground mb-6">Para onde está indo o dinheiro.</p>
                <div className="flex-1 min-h-[200px] flex items-center justify-center">
                  {expensesData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={expensesData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" stroke="none">
                          {expensesData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                        </Pie>
                        <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '8px', border: '1px solid hsl(var(--border))', color: '#ffffff' }} itemStyle={{ color: '#ffffff' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center gap-2">
                      <div className="size-12 rounded-full bg-muted/50 flex items-center justify-center">
                        <DollarSign size={20} className="text-muted-foreground/50" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Nenhuma despesa registrada</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'LANCAMENTOS' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, ease: 'easeOut' }} className="glass-card rounded-3xl border border-border/50 shadow-sm overflow-hidden flex flex-col flex-1 min-h-0">
          <div className="p-6 border-b border-border/50 flex justify-between items-center bg-muted/10 shrink-0">
            <h3 className="font-bold text-lg">Contas a Pagar e Receber</h3>
            <div className="flex gap-4 text-sm font-bold">
              <span className="text-emerald-500 flex items-center gap-1"><TrendingUp size={16}/> + R$ {totalReceitas.toFixed(2)}</span>
              <span className="text-rose-500 flex items-center gap-1"><TrendingDown size={16}/> - R$ {totalDespesas.toFixed(2)}</span>
            </div>
          </div>
          
          <div className="overflow-x-auto overflow-y-auto flex-1 p-0 m-0 w-full min-h-0 scrollbar-hide relative">
            <table className="w-full text-sm text-left relative">
              <thead className="text-xs uppercase bg-muted/50 text-muted-foreground border-b border-border/50">
                <tr>
                  <th className="px-6 py-4 font-bold">Data</th>
                  <th className="px-6 py-4 font-bold">Descrição</th>
                  <th className="px-6 py-4 font-bold">Categoria</th>
                  <th className="px-6 py-4 font-bold">Valor</th>
                  <th className="px-6 py-4 font-bold">Status</th>
                  <th className="px-6 py-4 font-bold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                <AnimatePresence>
                  {transactions.filter(t => t.status === 'PENDING').map(t => (
                    <motion.tr 
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      key={t.id} 
                      className="hover:bg-muted/30 transition-colors group"
                    >
                      <td className="px-6 py-4 font-medium text-muted-foreground whitespace-nowrap">{new Date(t.date).toLocaleDateString()}</td>
                      <td className="px-6 py-4 font-bold">{t.description}</td>
                      <td className="px-6 py-4">
                        <span className="bg-muted px-2 py-1 rounded text-xs font-semibold">{t.category}</span>
                      </td>
                      <td className={cn("px-6 py-4 font-bold", t.type === 'INCOME' ? "text-emerald-500" : "text-foreground")}>
                        {t.type === 'INCOME' ? '+' : '-'} R$ {t.amount.toFixed(2)}
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2.5 py-1 rounded-md text-xs font-bold border transition-colors bg-amber-500/10 text-amber-600 border-amber-500/20">
                          {t.type === 'INCOME' ? 'A Receber' : 'A Pagar'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right relative">
                        <button 
                          onClick={() => handlePay(t.id)}
                          className="text-emerald-500 hover:bg-emerald-500/10 p-2 rounded-lg transition-colors active:scale-95" 
                          title="Dar Baixa (Pagar)"
                        >
                          <CheckCircle2 size={18} />
                        </button>
                        <button 
                          onClick={() => handleDelete(t.id)}
                          className="text-rose-500 hover:bg-rose-500/10 p-2 rounded-lg transition-colors ml-2 active:scale-95" 
                          title="Excluir"
                        >
                          <Trash2 size={18} />
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
            {transactions.filter(t => t.status === 'PENDING').length === 0 && (
              <div className="p-8 text-center text-muted-foreground">
                Nenhum lançamento pendente.
              </div>
            )}
          </div>
        </motion.div>
      )}

      {activeTab === 'DRE' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, ease: 'easeOut' }} className="max-w-4xl mx-auto w-full flex-1 overflow-y-auto scrollbar-hide">
          <div className="glass-card rounded-3xl border border-border/50 shadow-sm overflow-hidden">
            <div className="p-8 border-b border-border/50 bg-muted/10 text-center">
              <h3 className="font-black text-2xl mb-1">DRE</h3>
              <p className="text-muted-foreground text-sm font-medium">Demonstração do Resultado do Exercício (Este Mês)</p>
            </div>
            
            <div className="p-8">
              <div className="space-y-1">
                {dreData.map((item, idx) => (
                  <div 
                    key={idx} 
                    className={cn(
                      "flex justify-between items-center py-3 px-4 rounded-xl transition-colors",
                      item.type === 'total' ? "bg-card font-bold text-lg border mb-2" :
                      item.type === 'total_sub' ? "bg-primary/5 text-primary font-bold text-lg border-t mt-4 mb-2" :
                      item.type === 'net_profit' ? "bg-primary text-primary-foreground font-black text-xl mt-6 shadow-lg" :
                      "hover:bg-muted/50 text-sm font-medium"
                    )}
                  >
                    <span className={cn(
                      item.type === 'deduction' || item.type === 'cogs' || item.type === 'expense' ? "text-muted-foreground pl-4" : "text-foreground"
                    )}>
                      {item.label}
                    </span>
                    <span className={cn(
                      item.value < 0 ? "text-rose-500" : "text-foreground",
                      item.type === 'net_profit' && "text-primary-foreground"
                    )}>
                      {item.value < 0 ? '- ' : ''}R$ {Math.abs(item.value).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'HISTORICO' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, ease: 'easeOut' }} className="glass-card rounded-3xl border border-border/50 shadow-sm overflow-hidden flex flex-col flex-1 min-h-0">
          
          {/* Cabeçalho de Filtros */}
          <div className="p-6 border-b border-border/50 bg-muted/10 flex flex-col md:flex-row md:items-center gap-4 shrink-0">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input 
                type="text"
                name="finance-search"
                autoComplete="off"
                placeholder="Pesquisar descrição ou categoria..."
                value={historySearch}
                onChange={e => setHistorySearch(e.target.value)}
                className="w-full bg-background border border-border/50 rounded-xl pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-primary transition-all font-medium placeholder:text-muted-foreground/60"
              />
            </div>
            
            <div className="flex gap-2 shrink-0">
              <div className="relative">
                <input 
                  type="date"
                  value={historyStartDate}
                  onChange={e => setHistoryStartDate(e.target.value)}
                  className="bg-background border border-border/50 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary transition-all font-medium text-foreground w-[140px]"
                  title="Data Inicial"
                />
              </div>
              <div className="relative">
                <input 
                  type="date"
                  value={historyEndDate}
                  onChange={e => setHistoryEndDate(e.target.value)}
                  className="bg-background border border-border/50 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary transition-all font-medium text-foreground w-[140px]"
                  title="Data Final"
                />
              </div>
              {(historySearch || historyStartDate || historyEndDate) && (
                <button 
                  onClick={() => { setHistorySearch(""); setHistoryStartDate(""); setHistoryEndDate(""); }}
                  className="p-2.5 hover:bg-rose-500/10 text-rose-500 rounded-xl transition-colors active:scale-95 border border-transparent hover:border-rose-500/20"
                  title="Limpar Filtros"
                >
                  <X size={18} />
                </button>
              )}
            </div>
          </div>

          {/* Tabela de Histórico */}
          <div className="flex-1 overflow-x-auto overflow-y-auto min-h-0 w-full scrollbar-hide relative">
            <table className="w-full text-sm text-left relative">
              <thead className="text-[10px] uppercase tracking-widest bg-muted/50 text-muted-foreground border-b border-border/50 font-extrabold sticky top-0 z-10 backdrop-blur-md">
                <tr>
                  <th className="px-6 py-4">Data e Hora</th>
                  <th className="px-6 py-4">Descrição</th>
                  <th className="px-6 py-4">Categoria</th>
                  <th className="px-6 py-4">Valor</th>
                  <th className="px-6 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                <AnimatePresence>
                  {filteredTransactions.map(t => (
                    <motion.tr 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      key={t.id} 
                      className="hover:bg-muted/30 transition-colors group"
                    >
                      <td className="px-6 py-4 font-bold text-muted-foreground whitespace-nowrap">
                        {new Date(t.date).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-extrabold text-foreground">{t.description}</p>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-xs font-semibold text-muted-foreground">{t.category}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn("font-black text-[15px]", t.type === 'INCOME' ? "text-emerald-500" : "text-foreground")}>
                          {t.type === 'INCOME' ? '+' : '-'} R$ {t.amount.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          "px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-widest border transition-colors",
                          t.status === 'PAID' ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" : 
                          t.status === 'CANCELLED' ? "bg-rose-500/10 text-rose-500 border-rose-500/20" : 
                          t.status === 'REFUNDED' ? "bg-indigo-500/10 text-indigo-500 border-indigo-500/20" :
                          "bg-amber-500/10 text-amber-600 border-amber-500/20"
                        )}>
                          {t.status === 'PAID' ? 'PAGO' : t.status === 'PENDING' ? 'PENDENTE' : t.status === 'REFUNDED' ? 'ESTORNADO' : 'CANCELADO'}
                        </span>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
            
            {filteredTransactions.length === 0 && (
              <div className="flex flex-col items-center justify-center p-12 text-center">
                <div className="w-16 h-16 bg-muted/50 rounded-full flex items-center justify-center mb-4">
                  <ShoppingBag className="w-8 h-8 text-muted-foreground/50" />
                </div>
                <h3 className="font-bold text-lg mb-1">Nenhum lançamento encontrado</h3>
                <p className="text-sm text-muted-foreground font-medium">Os lançamentos aparecerão aqui ou ajuste seus filtros para visualizar o histórico desejado.</p>
              </div>
            )}
          </div>

        </motion.div>
      )}

      {/* Modal de Novo Lançamento */}
      <AnimatePresence>
        {isModalOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40"
              onClick={() => setIsModalOpen(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-card border border-border shadow-2xl rounded-3xl p-6 z-50"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="font-bold text-xl">Novo Lançamento</h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-muted rounded-full transition-colors">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleCreateTransaction} className="space-y-4">
                <div className="grid grid-cols-2 gap-2 p-1 bg-muted rounded-xl">
                  <button 
                    type="button"
                    onClick={() => setNewType('INCOME')}
                    className={cn("py-2 rounded-lg text-sm font-bold transition-all", newType === 'INCOME' ? "bg-card shadow text-emerald-500" : "text-muted-foreground")}
                  >
                    Receita
                  </button>
                  <button 
                    type="button"
                    onClick={() => setNewType('EXPENSE')}
                    className={cn("py-2 rounded-lg text-sm font-bold transition-all", newType === 'EXPENSE' ? "bg-card shadow text-rose-500" : "text-muted-foreground")}
                  >
                    Despesa
                  </button>
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase mb-1 block">Descrição</label>
                  <input 
                    type="text" 
                    required
                    value={newDesc}
                    onChange={e => setNewDesc(e.target.value)}
                    placeholder="Ex: Compra de embalagens" 
                    className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase mb-1 block">Valor (R$)</label>
                    <input 
                      type="number" 
                      step="0.01"
                      required
                      value={newAmount}
                      onChange={e => setNewAmount(e.target.value)}
                      placeholder="0.00" 
                      className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-primary font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase mb-1 block">Categoria</label>
                    <select 
                      value={newCategory}
                      onChange={e => setNewCategory(e.target.value)}
                      className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-primary"
                    >
                      <option>Despesas Fixas</option>
                      <option>CMV (Insumos)</option>
                      <option>Deduções de Venda</option>
                      <option>Receita de Vendas</option>
                      <option>Devoluções e Estornos</option>
                    </select>
                  </div>
                </div>

                <button type="submit" className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-xl mt-4 hover:bg-primary/90 transition-all shadow-lg shadow-primary/25 active:scale-95">
                  Salvar Lançamento
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Modal Zerar Histórico */}
      <AnimatePresence>
        {isClearModalOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
              onClick={() => !isClearing && setIsClearModalOpen(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-card border border-rose-500/30 rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col"
            >
              <div className="p-6">
                <div className="w-16 h-16 rounded-full bg-rose-500/10 flex items-center justify-center mx-auto mb-6">
                  <Lock size={32} className="text-rose-500" />
                </div>
                <h3 className="text-xl font-black text-center text-foreground mb-4">Zerar Histórico Financeiro</h3>
                
                <div className="bg-rose-500/5 border border-rose-500/20 rounded-xl p-4 mb-6">
                  <p className="text-sm font-semibold text-rose-500/90 text-center leading-relaxed">
                    <strong>AÇÃO ESTritamente IRREVERSÍVEL!</strong><br /><br />
                    Você está prestes a excluir todo o histórico de lançamentos, receitas, despesas e relatórios consolidados em sua base de dados. Esta ação resultará na perda total e permanente do registro financeiro da sua loja. Por questões de segurança, a plataforma GestorJet não mantém backups de dados excluídos intencionalmente pelo usuário.
                  </p>
                </div>

                <label className="flex items-start gap-3 p-3 bg-muted/20 border border-border/50 rounded-xl cursor-pointer mb-6 hover:bg-muted/30 transition-colors">
                  <input 
                    type="checkbox"
                    checked={clearAgreed}
                    onChange={(e) => setClearAgreed(e.target.checked)}
                    className="mt-1 w-4 h-4 rounded text-rose-500 focus:ring-rose-500"
                  />
                  <span className="text-sm font-medium text-foreground">
                    Eu declaro estar ciente de que esta ação é permanente, irreversível e concordo expressamente em prosseguir com a exclusão definitiva destes dados.
                  </span>
                </label>

                <form onSubmit={handleClearHistory} className="space-y-4">
                  <div className="space-y-2 mb-8">
                    <label className="text-sm font-bold text-foreground">Senha de Autorização</label>
                    {/* Campo oculto para enganar o autocomplete do navegador e evitar que ele preencha a barra de pesquisa */}
                    <input type="text" name="hidden-username" autoComplete="username" className="hidden" aria-hidden="true" tabIndex={-1} />
                    <input
                      type="password"
                      name="clear-password"
                      value={clearPassword}
                      onChange={e => setClearPassword(e.target.value)}
                      placeholder="Digite sua senha..."
                      required
                      autoComplete="new-password"
                      disabled={!clearAgreed}
                      className="w-full bg-background border border-border/60 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-rose-500 transition-colors disabled:opacity-50"
                    />
                  </div>

                  <AnimatePresence>
                    {clearError && (
                      <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-rose-500 text-[13px] font-bold text-center mt-[-10px] mb-4">
                        Senha incorreta. Ação não autorizada.
                      </motion.p>
                    )}
                  </AnimatePresence>

                  <div className="flex gap-3">
                    <button type="button" onClick={() => setIsClearModalOpen(false)} disabled={isClearing} className="flex-1 py-3 bg-muted text-foreground font-bold rounded-xl hover:bg-border/60 transition-colors">Cancelar</button>
                    <button type="submit" disabled={!clearAgreed || !clearPassword || isClearing} className="flex-1 py-3 bg-rose-500 text-white font-bold rounded-xl hover:bg-rose-600 transition-colors disabled:opacity-50 flex items-center justify-center">
                      {isClearing ? "Processando..." : "Confirmar Exclusão"}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
