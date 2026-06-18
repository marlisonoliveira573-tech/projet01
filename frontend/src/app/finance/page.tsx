"use client";

import { useState, useMemo } from "react";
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
import { useOrders } from "@/contexts/OrdersContext";
import { useFinance, TransactionType, TransactionStatus, FinanceTransaction } from "@/contexts/FinanceContext";
import { useSession } from "@/contexts/SessionContext";
import { verifyLogin, deleteAllOrders } from "@/app/actions";

export default function FinanceDashboard() {
  const [activeTab, setActiveTab] = useState<'RESUMO' | 'DRE' | 'LANCAMENTOS' | 'HISTORICO'>('RESUMO');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  // States para Filtros de Histórico
  const [historySearch, setHistorySearch] = useState("");
  const [historyStartDate, setHistoryStartDate] = useState("");
  const [historyEndDate, setHistoryEndDate] = useState("");
  
  const { user } = useSession();
  const { orders, clearOrders } = useOrders();
  const { manualTransactions, addManualTransaction, payManualTransaction, removeManualTransaction, clearFinance } = useFinance();

  const transactions = useMemo(() => {
    const ordersAsTx: FinanceTransaction[] = orders.map(o => ({
      id: `order-${o.id}`,
      description: `Pedido #${o.orderNumber} (${o.origin})`,
      type: 'INCOME',
      amount: o.total,
      date: o.createdAt,
      status: 'PAID',
      category: 'Receita de Vendas'
    }));
    return [...ordersAsTx, ...manualTransactions].sort((a, b) => b.amount - a.amount);
  }, [orders, manualTransactions]);

  // Formulário de Nova Transação
  const [newDesc, setNewDesc] = useState("");
  const [newType, setNewType] = useState<TransactionType>("EXPENSE");
  const [newAmount, setNewAmount] = useState("");
  const [newCategory, setNewCategory] = useState("Despesas Diversas");

  // Modal de Zerar Histórico
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [clearPassword, setClearPassword] = useState("");
  const [clearError, setClearError] = useState(false);

  const handlePay = (id: string) => {
    payManualTransaction(id);
    setActiveDropdown(null);
  };

  const handleDelete = (id: string) => {
    removeManualTransaction(id);
    setActiveDropdown(null);
  };

  const handleCreateTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if(!newDesc || !newAmount) return;

    const newTx: FinanceTransaction = {
      id: Math.random().toString(36).substr(2, 9),
      description: newDesc,
      type: newType,
      amount: parseFloat(newAmount),
      date: "Hoje",
      status: "PAID",
      category: newCategory
    };

    addManualTransaction(newTx);
    setIsModalOpen(false);
    setNewDesc("");
    setNewAmount("");
  };

  const [isClearing, setIsClearing] = useState(false);

  const handleClearHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setIsClearing(true);
    const res = await verifyLogin(user.email, clearPassword);
    setIsClearing(false);

    if (res.success) {
      setIsClearing(true);
      await deleteAllOrders(user.tenantId);
      clearOrders(); // Zera também os pedidos no Dashboard
      clearFinance(); // Zera o FinanceContext
      setIsClearing(false);
      setIsClearModalOpen(false);
      setClearPassword("");
      setClearError(false);
    } else {
      setClearError(true);
      setTimeout(() => setClearError(false), 2000);
    }
  };

  // Cálculos dinâmicos
  const totalReceitas = transactions.filter(t => t.type === 'INCOME').reduce((acc, curr) => acc + curr.amount, 0);
  const totalDespesas = transactions.filter(t => t.type === 'EXPENSE').reduce((acc, curr) => acc + curr.amount, 0);
  const lucroReal = totalReceitas - totalDespesas; 

  const dreData = useMemo(() => {
    const deliveryFees = transactions.filter(t => t.type === 'EXPENSE' && t.category === 'Deduções de Venda').reduce((acc, curr) => acc + curr.amount, 0);
    const cmv = transactions.filter(t => t.type === 'EXPENSE' && t.category === 'CMV (Insumos)').reduce((acc, curr) => acc + curr.amount, 0);
    const fixes = transactions.filter(t => t.type === 'EXPENSE' && t.category === 'Despesas Fixas').reduce((acc, curr) => acc + curr.amount, 0);
    const impostos = totalReceitas * 0.04; // Imposto simples fictício
    
    return [
      { label: "Receita Bruta Total", value: totalReceitas, type: "total" },
      { label: "(-) Taxas e Deduções", value: -deliveryFees, type: "deduction" },
      { label: "(-) Impostos (Estimativa 4%)", value: -impostos, type: "deduction" },
      { label: "Receita Líquida", value: totalReceitas - deliveryFees - impostos, type: "total_sub" },
      { label: "(-) CMV (Custos de Insumos)", value: -cmv, type: "cogs" },
      { label: "Margem de Contribuição", value: (totalReceitas - deliveryFees - impostos) - cmv, type: "total_sub" },
      { label: "(-) Despesas Fixas", value: -fixes, type: "expense" },
      { label: "Lucro Líquido", value: (totalReceitas - deliveryFees - impostos) - cmv - fixes, type: "net_profit" },
    ];
  }, [totalReceitas, transactions]);

  const expensesData = useMemo(() => {
    if (totalDespesas === 0) return [];
    const colors = ['#3b82f6', '#64748b', '#94a3b8', '#cbd5e1'];
    const expensesByCategory: Record<string, number> = {};
    transactions.filter(t => t.type === 'EXPENSE').forEach(t => {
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

  const filteredOrders = useMemo(() => {
    return orders.filter(order => {
      let matchesSearch = true;
      let matchesStart = true;
      let matchesEnd = true;

      if (historySearch.trim() !== '') {
        const searchTerm = historySearch.toLowerCase();
        matchesSearch = !!(
          (order.customerName && order.customerName.toLowerCase().includes(searchTerm)) ||
          (order.phone && order.phone.includes(searchTerm))
        );
      }

      if (historyStartDate) {
        const orderDate = new Date(order.createdAt || order.timestamp);
        const startDate = new Date(historyStartDate);
        startDate.setHours(0, 0, 0, 0);
        matchesStart = orderDate >= startDate;
      }

      if (historyEndDate) {
        const orderDate = new Date(order.createdAt || order.timestamp);
        const endDate = new Date(historyEndDate);
        endDate.setHours(23, 59, 59, 999);
        matchesEnd = orderDate <= endDate;
      }

      return matchesSearch && matchesStart && matchesEnd;
    }).sort((a, b) => {
      const dateA = new Date(a.createdAt || a.timestamp).getTime();
      const dateB = new Date(b.createdAt || b.timestamp).getTime();
      return dateB - dateA;
    });
  }, [orders, historySearch, historyStartDate, historyEndDate]);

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
            className="bg-card text-rose-500 border border-rose-500/20 px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 hover:bg-rose-500/10 transition-colors active:scale-95"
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
        {['RESUMO', 'HISTORICO'].map(tab => (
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
            {tab === 'RESUMO' ? 'Visão Geral' : 'Histórico de Pedidos'}
          </button>
        ))}
      </div>

      {activeTab === 'RESUMO' && (
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: 'easeOut' }} className="flex-1 flex flex-col min-h-0 space-y-6">
          {/* Cards de KPIs Dinâmicos */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 shrink-0">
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
                <p className="text-sm font-medium text-muted-foreground mb-1">Receitas Geradas</p>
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
                <p className="text-sm font-medium text-muted-foreground mb-1">Despesas e Custos</p>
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
                    onClick={() => {
                      const btn = document.getElementById('refresh-btn');
                      if (btn) {
                        btn.classList.add('animate-spin');
                        setTimeout(() => btn.classList.remove('animate-spin'), 1000);
                      }
                    }}
                    className="flex items-center text-[11px] font-medium text-muted-foreground bg-muted/30 border border-border/50 px-2 py-1 rounded hover:bg-muted/50 transition-colors cursor-pointer active:scale-95"
                  >
                    <RefreshCw id="refresh-btn" size={12} className="mr-1.5" /> Atualizar Agora
                  </button>
                </div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Saldo em Caixa</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground">R$ {lucroReal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</h3>
              </div>
            </div>
          </div>

          {/* Gráficos */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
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
                    <Bar dataKey="receitas" name="Receitas" fill="#2563eb" radius={[4, 4, 0, 0]} />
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
                  {transactions.map(t => (
                    <motion.tr 
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      key={t.id} 
                      className="hover:bg-muted/30 transition-colors group"
                    >
                      <td className="px-6 py-4 font-medium text-muted-foreground whitespace-nowrap">{t.date}</td>
                      <td className="px-6 py-4 font-bold">{t.description}</td>
                      <td className="px-6 py-4">
                        <span className="bg-muted px-2 py-1 rounded text-xs font-semibold">{t.category}</span>
                      </td>
                      <td className={cn("px-6 py-4 font-bold", t.type === 'INCOME' ? "text-emerald-500" : "text-foreground")}>
                        {t.type === 'INCOME' ? '+' : '-'} R$ {t.amount.toFixed(2)}
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          "px-2.5 py-1 rounded-md text-xs font-bold border transition-colors",
                          t.status === 'PAID' ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                        )}>
                          {t.status === 'PAID' ? 'Pago' : 'A Pagar'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right relative">
                        {t.status === 'PENDING' && (
                          <button 
                            onClick={() => handlePay(t.id)}
                            className="text-emerald-500 hover:bg-emerald-500/10 p-2 rounded-lg transition-colors active:scale-95" 
                            title="Dar Baixa (Pagar)"
                          >
                            <CheckCircle2 size={18} />
                          </button>
                        )}
                        <button 
                          onClick={() => setActiveDropdown(activeDropdown === t.id ? null : t.id)}
                          className="text-muted-foreground hover:bg-muted p-2 rounded-lg transition-colors ml-2 active:scale-95" 
                        >
                          <MoreHorizontal size={18} />
                        </button>

                        {/* Dropdown de Opções */}
                        <AnimatePresence>
                          {activeDropdown === t.id && (
                            <motion.div 
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.95 }}
                              className="absolute right-10 top-10 bg-card border border-border rounded-xl shadow-xl p-1 z-50 min-w-[120px]"
                            >
                              <button 
                                onClick={() => handleDelete(t.id)}
                                className="w-full flex items-center gap-2 text-rose-500 hover:bg-rose-500/10 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                              >
                                <Trash2 size={16} /> Excluir
                              </button>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
            {transactions.length === 0 && (
              <div className="p-8 text-center text-muted-foreground">
                Nenhum lançamento encontrado.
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
                placeholder="Pesquisar por nome ou telefone..."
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
                  <th className="px-6 py-4">Cliente</th>
                  <th className="px-6 py-4">Resumo dos Produtos</th>
                  <th className="px-6 py-4">Valor Total</th>
                  <th className="px-6 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                <AnimatePresence>
                  {filteredOrders.map(order => (
                    <motion.tr 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      key={order.id} 
                      className="hover:bg-muted/30 transition-colors group"
                    >
                      <td className="px-6 py-4 font-bold text-muted-foreground whitespace-nowrap">
                        {new Date(order.createdAt || order.timestamp).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-extrabold text-foreground">{order.customerName || 'Cliente Balcão'}</p>
                        <p className="text-[11px] font-semibold text-muted-foreground mt-0.5">{order.phone || 'Sem contato'}</p>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1 max-w-[280px]">
                          {order.items.slice(0, 2).map((item, idx) => (
                            <span key={idx} className="text-xs font-semibold text-muted-foreground truncate">
                              {item.quantity}x {item.name}
                            </span>
                          ))}
                          {order.items.length > 2 && (
                            <span className="text-[10px] font-bold text-primary uppercase tracking-widest mt-1">
                              + {order.items.length - 2} itens...
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-black text-emerald-500 text-[15px]">R$ {order.total.toFixed(2)}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          "px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-widest border transition-colors",
                          order.status === 'COMPLETED' ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" : 
                          (order.status as string) === 'CANCELLED' ? "bg-rose-500/10 text-rose-500 border-rose-500/20" : 
                          "bg-primary/10 text-primary border-primary/20"
                        )}>
                          {order.status}
                        </span>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
            
            {filteredOrders.length === 0 && (
              <div className="flex flex-col items-center justify-center p-12 text-center">
                <div className="w-16 h-16 bg-muted/50 rounded-full flex items-center justify-center mb-4">
                  <ShoppingBag className="w-8 h-8 text-muted-foreground/50" />
                </div>
                <h3 className="font-bold text-lg mb-1">Nenhum pedido encontrado</h3>
                <p className="text-sm text-muted-foreground font-medium">Os pedidos aparecerão aqui ou ajuste seus filtros para visualizar o histórico desejado.</p>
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
              className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40"
              onClick={() => setIsClearModalOpen(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-sm bg-card border border-rose-500/30 shadow-2xl rounded-3xl p-6 z-50"
            >
              <div className="text-center mb-6">
                <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <Lock size={24} />
                </div>
                <h3 className="font-bold text-xl">Autorização Gerencial</h3>
                <p className="text-sm text-muted-foreground mt-1">Insira a senha do gerente para zerar o faturamento do dia.</p>
              </div>

              <form onSubmit={handleClearHistory} className="space-y-4">
                <input
                  type="password"
                  value={clearPassword}
                  onChange={e => setClearPassword(e.target.value)}
                  placeholder="Senha"
                  required
                  className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-rose-500 transition-all text-center"
                />

                <AnimatePresence>
                  {clearError && (
                    <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-rose-500 text-[13px] font-bold text-center">
                      Senha incorreta.
                    </motion.p>
                  )}
                </AnimatePresence>

                <div className="flex gap-3">
                  <button type="button" onClick={() => setIsClearModalOpen(false)} className="flex-1 py-3 text-sm font-bold text-foreground bg-muted/50 rounded-xl hover:bg-muted/70 transition-colors">Cancelar</button>
                  <button type="submit" disabled={isClearing} className="flex-1 py-3 text-sm font-bold text-white bg-rose-600 rounded-xl hover:bg-rose-700 transition-colors shadow-sm shadow-rose-600/20 disabled:opacity-70">
                    {isClearing ? "Verificando..." : "Confirmar e Zerar"}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
