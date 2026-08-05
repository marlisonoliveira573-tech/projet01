"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Warehouse, Plus, Search, Package, TrendingDown, AlertTriangle,
  CheckCircle2, Edit, Trash2, X, ArrowDownCircle, ArrowUpCircle, RefreshCw,
  History, BarChart3, Save, Boxes, DollarSign,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useSession } from "@/contexts/SessionContext";
import {
  getStockItems, upsertStockItem, deleteStockItem,
  getStockMovements, createStockMovement
} from "@/app/actions";

// ─── TYPES ───────────────────────────────────────────────────────────────────
type StockItem = {
  id: string; name: string; category: string; unit: string;
  currentQty: number; minQty: number; costPrice: number; active: boolean;
};
type StockMovement = {
  id: string; stockItemId: string; type: string; qty: number;
  qtyBefore: number; qtyAfter: number; reason: string; createdBy: string;
  createdAt: string; stockItem?: { name: string; unit: string };
};
type SubTab = 'overview' | 'move' | 'history';

const CATEGORIES = ["Ingredientes", "Bebidas", "Embalagens", "Limpeza", "Descartáveis", "Outros"];
const UNITS = ["un", "kg", "g", "L", "ml", "cx", "pç", "fardo", "dz"];

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const getStockStatus = (item: StockItem) => {
  if (item.currentQty <= 0) return 'critico';
  if (item.minQty > 0 && item.currentQty <= item.minQty) return 'baixo';
  return 'ok';
};

const statusConfig = {
  ok:      { label: 'Normal',  color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
  baixo:   { label: 'Baixo',   color: 'text-amber-500',   bg: 'bg-amber-500/10' },
  critico: { label: 'Crítico', color: 'text-rose-500',    bg: 'bg-rose-500/10' },
};

const typeConfig = {
  ENTRADA: { label: 'Entrada', color: 'text-emerald-500', bg: 'bg-emerald-500/10', Icon: ArrowDownCircle, sign: '+' },
  SAIDA:   { label: 'Saída',   color: 'text-rose-500',    bg: 'bg-rose-500/10',    Icon: ArrowUpCircle,   sign: '-' },
  AJUSTE:  { label: 'Ajuste',  color: 'text-blue-500',    bg: 'bg-blue-500/10',    Icon: RefreshCw,       sign: '=' },
};

const fmt    = (n: number) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const fmtQty = (n: number, unit: string) => `${fmt(n)} ${unit}`;
const fmtDate = (d: string) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export default function StockView() {
  const { user } = useSession();
  const tenantId = user?.tenantId;
  const [subTab, setSubTab]       = useState<SubTab>('overview');
  const [items, setItems]         = useState<StockItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading]     = useState(true);
  
  const [search, setSearch]       = useState('');
  const [catFilter, setCatFilter] = useState('Todos');
  const [movTypeFilter, setMovTypeFilter] = useState('Todos');
  const [movItemFilter, setMovItemFilter] = useState('');
  
  const [toast, setToast]         = useState<{ msg: string; err: boolean } | null>(null);
  
  const [showForm, setShowForm]   = useState(false);
  const [editingItem, setEditingItem] = useState<StockItem | null>(null);
  const [form, setForm]           = useState({ name: '', category: 'Ingredientes', unit: 'un', minQty: '', costPrice: '' });
  
  const [moveForm, setMoveForm]   = useState({ stockItemId: '', type: 'ENTRADA' as 'ENTRADA'|'SAIDA'|'AJUSTE', qty: '', reason: '' });
  const [isSavingMove, setIsSavingMove] = useState(false);
  const [isSavingItem, setIsSavingItem] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const showToast = (msg: string, err = false) => {
    setToast({ msg, err }); setTimeout(() => setToast(null), 3500);
  };

  const loadData = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    try {
      const [iRes, mRes] = await Promise.all([getStockItems(tenantId), getStockMovements(tenantId)]);
      if (iRes.success) setItems(iRes.data);
      if (mRes.success) setMovements(mRes.data);
    } catch (e) {
      console.error("Failed to load stock data", e);
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => { loadData(); }, [loadData]);

  // KPIs
  const kpis = useMemo(() => ({
    total:    items.length,
    low:      items.filter(i => getStockStatus(i) === 'baixo').length,
    critical: items.filter(i => getStockStatus(i) === 'critico').length,
    value:    items.reduce((s, i) => s + i.currentQty * i.costPrice, 0),
  }), [items]);

  const openForm = (item?: StockItem) => {
    if (item) { 
      setEditingItem(item); 
      setForm({ name: item.name, category: item.category, unit: item.unit, minQty: String(item.minQty), costPrice: String(item.costPrice) }); 
    } else { 
      setEditingItem(null); 
      setForm({ name: '', category: 'Ingredientes', unit: 'un', minQty: '', costPrice: '' }); 
    }
    setShowForm(true);
  };

  const handleSaveItem = async () => {
    if (!form.name.trim()) return showToast('Informe o nome do item.', true);
    if (!tenantId) return;
    setIsSavingItem(true);
    const payload = { 
      ...(editingItem ? { id: editingItem.id } : {}), 
      name: form.name.trim(), 
      category: form.category, 
      unit: form.unit, 
      minQty: parseFloat(form.minQty) || 0, 
      costPrice: parseFloat(form.costPrice) || 0 
    };
    const res = await upsertStockItem(tenantId, payload);
    if (res.success) { 
      showToast(editingItem ? 'Item atualizado!' : 'Item cadastrado!'); 
      setShowForm(false); 
      loadData(); 
    } else {
      showToast('Erro ao salvar o item.', true);
    }
    setIsSavingItem(false);
  };

  const handleDelete = async (id: string) => {
    if (!tenantId) return;
    const res = await deleteStockItem(tenantId, id);
    if (res.success) { showToast('Item removido com sucesso.'); loadData(); }
    else showToast('Erro ao remover o item.', true);
    setDeleteConfirm(null);
  };

  const handleSaveMove = async () => {
    if (!moveForm.stockItemId) return showToast('Selecione um item.', true);
    const qty = parseFloat(moveForm.qty);
    if (!qty || qty <= 0) return showToast('Informe uma quantidade válida.', true);
    if (!tenantId) return;
    setIsSavingMove(true);
    const res = await createStockMovement(tenantId, { stockItemId: moveForm.stockItemId, type: moveForm.type, qty, reason: moveForm.reason });
    if (res.success) { 
      showToast(`${typeConfig[moveForm.type].label} registrada com sucesso!`); 
      setMoveForm({ stockItemId: '', type: 'ENTRADA', qty: '', reason: '' }); 
      loadData(); 
    } else {
      showToast('Erro ao registrar movimentação.', true);
    }
    setIsSavingMove(false);
  };

  const filteredItems = useMemo(() => items.filter(i => {
    const s = i.name.toLowerCase().includes(search.toLowerCase());
    const c = catFilter === 'Todos' || i.category === catFilter;
    return s && c;
  }), [items, search, catFilter]);

  const filteredMovements = useMemo(() => movements.filter(m => {
    const t = movTypeFilter === 'Todos' || m.type === movTypeFilter;
    const i = !movItemFilter || m.stockItemId === movItemFilter;
    return t && i;
  }), [movements, movTypeFilter, movItemFilter]);

  const subTabs = [
    { id: 'overview' as SubTab, label: 'Visão Geral',  Icon: Boxes },
    { id: 'move'     as SubTab, label: 'Movimentar',   Icon: RefreshCw },
    { id: 'history'  as SubTab, label: 'Histórico',    Icon: History },
  ];

  const kpiCards = [
    { label: 'Total de Itens',  value: kpis.total,              Icon: Package },
    { label: 'Estoque Baixo',   value: kpis.low,                Icon: AlertTriangle },
    { label: 'Itens Críticos',  value: kpis.critical,           Icon: TrendingDown },
    { label: 'Valor em Estoque',value: `R$ ${fmt(kpis.value)}`, Icon: DollarSign },
  ];

  return (
    <div className="w-full h-full flex flex-col overflow-hidden max-w-[1600px] mx-auto">
      
      <div className="flex items-center justify-between mb-6 shrink-0">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">Estoque</h1>
          <p className="text-sm text-muted-foreground mt-1">Gerencie itens e acompanhe movimentações de forma clara.</p>
        </div>
        {subTab === 'overview' && (
          <button
            onClick={() => openForm()}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 md:px-5 md:py-2.5 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus size={16} /> <span className="hidden md:inline">Novo Item</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 shrink-0 mb-6">
        {kpiCards.map((k) => (
          <div key={k.label} className="glass-card rounded-xl p-4 md:p-5 flex items-start gap-4">
            <div className="p-2 md:p-3 bg-muted rounded-lg shrink-0">
              <k.Icon size={20} className="text-foreground" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-1">{k.label}</p>
              <h3 className="text-xl md:text-2xl font-bold text-foreground tracking-tight">{k.value}</h3>
            </div>
          </div>
        ))}
      </div>

      <div className="shrink-0 mb-4 border-b border-border">
        <div className="flex gap-6">
          {subTabs.map(t => (
            <button
              key={t.id} onClick={() => setSubTab(t.id)}
              className={cn(
                'flex items-center gap-2 py-3 text-sm font-medium transition-colors border-b-2 -mb-px',
                subTab === t.id
                  ? 'border-foreground text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <t.Icon size={16} /> {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-h-0 pb-10">
        <AnimatePresence mode="wait">
          
          {/* OVERVIEW */}
          {subTab === 'overview' && (
            <motion.div key="overview" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="flex flex-col h-full">
              <div className="flex flex-col sm:flex-row gap-3 mb-4 shrink-0">
                <div className="relative flex-1">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text" placeholder="Buscar por nome..." value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="w-full bg-card border border-border rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/50"
                  />
                </div>
                <select
                  value={catFilter} onChange={e => setCatFilter(e.target.value)}
                  className="bg-card border border-border rounded-lg px-4 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                >
                  <option value="Todos">Categorias (Todas)</option>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="glass-card rounded-xl overflow-hidden flex-1 flex flex-col">
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border sticky top-0 z-10">
                      <tr>
                        <th className="px-6 py-4 font-semibold">Item</th>
                        <th className="px-6 py-4 font-semibold text-right">Saldo Atual</th>
                        <th className="px-6 py-4 font-semibold text-right">Mínimo</th>
                        <th className="px-6 py-4 font-semibold text-right">Custo Unit.</th>
                        <th className="px-6 py-4 font-semibold text-right">Valor Total</th>
                        <th className="px-6 py-4 font-semibold text-center">Status</th>
                        <th className="px-6 py-4 font-semibold text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {loading ? (
                        <tr>
                          <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">Carregando itens...</td>
                        </tr>
                      ) : filteredItems.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">Nenhum item encontrado.</td>
                        </tr>
                      ) : (
                        filteredItems.map((item) => {
                          const status = getStockStatus(item);
                          const sc = statusConfig[status];
                          return (
                            <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                              <td className="px-6 py-3">
                                <div className="font-medium text-foreground">{item.name}</div>
                                <div className="text-xs text-muted-foreground">{item.category}</div>
                              </td>
                              <td className="px-6 py-3 text-right font-medium">{fmtQty(item.currentQty, item.unit)}</td>
                              <td className="px-6 py-3 text-right text-muted-foreground">{fmtQty(item.minQty, item.unit)}</td>
                              <td className="px-6 py-3 text-right text-muted-foreground">R$ {fmt(item.costPrice)}</td>
                              <td className="px-6 py-3 text-right font-medium">R$ {fmt(item.currentQty * item.costPrice)}</td>
                              <td className="px-6 py-3 text-center">
                                <span className={cn('inline-flex items-center px-2 py-1 rounded text-xs font-medium', sc.bg, sc.color)}>
                                  {sc.label}
                                </span>
                              </td>
                              <td className="px-6 py-3 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <button onClick={() => openForm(item)} className="p-1.5 text-muted-foreground hover:text-foreground rounded hover:bg-muted transition-colors">
                                    <Edit size={16} />
                                  </button>
                                  <button onClick={() => setDeleteConfirm(item.id)} className="p-1.5 text-muted-foreground hover:text-rose-500 rounded hover:bg-rose-500/10 transition-colors">
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {/* MOVE */}
          {subTab === 'move' && (
            <motion.div key="move" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="h-full">
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-2">
                
                {/* LADO ESQUERDO: FORMULÁRIO */}
                <div className="lg:col-span-3 glass-card rounded-xl p-6 md:p-8">
                  <h2 className="text-lg font-semibold text-foreground mb-6">Registrar Movimentação</h2>
                  
                  <div className="mb-6">
                    <label className="text-sm font-medium text-foreground mb-3 block">Tipo de Movimento</label>
                    <div className="grid grid-cols-3 gap-3">
                      {(['ENTRADA', 'SAIDA', 'AJUSTE'] as const).map(t => {
                        const tc = typeConfig[t];
                        const active = moveForm.type === t;
                        return (
                          <button
                            key={t} onClick={() => setMoveForm(f => ({ ...f, type: t }))}
                            className={cn(
                              'flex items-center justify-center gap-2 py-3 rounded-lg border text-sm font-medium transition-all',
                              active ? cn(tc.bg, tc.color, 'border-current shadow-sm') : 'bg-transparent border-border text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                            )}
                          >
                            <tc.Icon size={18} /> {tc.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-5">
                    <div>
                      <label className="text-sm font-medium text-foreground mb-2 block">Item do Estoque</label>
                      <select
                        value={moveForm.stockItemId} onChange={e => setMoveForm(f => ({ ...f, stockItemId: e.target.value }))}
                        className="w-full bg-card border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                      >
                        <option value="">Selecione um item da lista...</option>
                        {items.map(i => (
                          <option key={i.id} value={i.id}>{i.name}</option>
                        ))}
                      </select>
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="text-sm font-medium text-foreground mb-2 block">
                          {moveForm.type === 'AJUSTE' ? 'Novo Saldo (Absoluto)' : 'Quantidade'}
                        </label>
                        <input
                          type="number" step="0.01" min="0" placeholder="0.00"
                          value={moveForm.qty} onChange={e => setMoveForm(f => ({ ...f, qty: e.target.value }))}
                          className="w-full bg-card border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                        />
                      </div>
                      <div>
                        <label className="text-sm font-medium text-foreground mb-2 block">Motivo / Obs.</label>
                        <input
                          type="text" placeholder="Ex: Recebimento fornecedor X"
                          value={moveForm.reason} onChange={e => setMoveForm(f => ({ ...f, reason: e.target.value }))}
                          className="w-full bg-card border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-8 flex justify-end">
                    <button
                      onClick={handleSaveMove} disabled={isSavingMove}
                      className="bg-primary text-primary-foreground px-8 py-2.5 rounded-lg font-medium text-sm hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center gap-2"
                    >
                      {isSavingMove ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
                      Confirmar Movimentação
                    </button>
                  </div>
                </div>

                {/* LADO DIREITO: RESUMO DO ITEM */}
                <div className="lg:col-span-2 glass-card rounded-xl p-6 md:p-8 flex flex-col bg-muted/10 border-dashed">
                  <h2 className="text-lg font-semibold text-foreground mb-6">Resumo e Simulação</h2>
                  
                  {!moveForm.stockItemId ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground opacity-60">
                      <Package size={48} className="mb-4 opacity-40" />
                      <p className="text-sm text-center">Selecione um item ao lado<br/>para visualizar os detalhes.</p>
                    </div>
                  ) : (() => {
                    const item = items.find(i => i.id === moveForm.stockItemId);
                    if (!item) return null;
                    const qty = parseFloat(moveForm.qty) || 0;
                    let after = item.currentQty;
                    if (moveForm.type === 'ENTRADA') after = item.currentQty + qty;
                    else if (moveForm.type === 'SAIDA') after = Math.max(0, item.currentQty - qty);
                    else if (moveForm.qty !== '') after = qty;
                    
                    const tc = typeConfig[moveForm.type];
                    const status = getStockStatus(item);
                    const sc = statusConfig[status];

                    return (
                      <div className="flex flex-col h-full space-y-6">
                        {/* Status Atual */}
                        <div className="p-5 bg-card border border-border rounded-lg">
                          <div className="flex items-start justify-between mb-4">
                            <div>
                              <h3 className="font-semibold text-base">{item.name}</h3>
                              <p className="text-xs text-muted-foreground">{item.category}</p>
                            </div>
                            <span className={cn('px-2 py-1 rounded text-xs font-medium', sc.bg, sc.color)}>
                              {sc.label}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="text-muted-foreground text-xs block mb-1">Saldo Atual</span>
                              <strong className="text-lg">{fmtQty(item.currentQty, item.unit)}</strong>
                            </div>
                            <div>
                              <span className="text-muted-foreground text-xs block mb-1">Custo Total</span>
                              <strong className="text-lg text-foreground/80">R$ {fmt(item.currentQty * item.costPrice)}</strong>
                            </div>
                          </div>
                        </div>

                        {/* Simulação do Novo Saldo */}
                        {moveForm.qty !== '' && (
                          <div className="p-5 bg-primary/5 border border-primary/20 rounded-lg flex flex-col gap-3">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-primary/70 mb-2">Simulação após Movimento</h4>
                            <div className="flex items-center justify-between">
                              <span className="text-sm text-muted-foreground">Saldo Anterior</span>
                              <span className="text-sm font-medium">{fmtQty(item.currentQty, item.unit)}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-sm text-muted-foreground">Variação ({tc.label})</span>
                              <span className={cn("text-sm font-bold", tc.color)}>{tc.sign} {fmtQty(qty, item.unit)}</span>
                            </div>
                            <div className="h-px bg-border my-1" />
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-bold text-foreground">Novo Saldo Previsto</span>
                              <span className="text-lg font-bold text-primary">{fmtQty(after, item.unit)}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

              </div>
            </motion.div>
          )}

          {/* HISTORY */}
          {subTab === 'history' && (
            <motion.div key="history" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="flex flex-col h-full">
              <div className="flex flex-col sm:flex-row gap-3 mb-4 shrink-0">
                <select
                  value={movItemFilter} onChange={e => setMovItemFilter(e.target.value)}
                  className="bg-card border border-border rounded-lg px-4 py-2 text-sm text-foreground focus:outline-none flex-1"
                >
                  <option value="">Filtrar por item (Todos)</option>
                  {items.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
                <select
                  value={movTypeFilter} onChange={e => setMovTypeFilter(e.target.value)}
                  className="bg-card border border-border rounded-lg px-4 py-2 text-sm text-foreground focus:outline-none"
                >
                  <option value="Todos">Tipos de Movimento (Todos)</option>
                  <option value="ENTRADA">Entrada</option>
                  <option value="SAIDA">Saída</option>
                  <option value="AJUSTE">Ajuste</option>
                </select>
              </div>

              <div className="glass-card rounded-xl overflow-hidden flex-1 flex flex-col">
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border sticky top-0 z-10">
                      <tr>
                        <th className="px-6 py-4 font-semibold">Data/Hora</th>
                        <th className="px-6 py-4 font-semibold">Item</th>
                        <th className="px-6 py-4 font-semibold">Tipo</th>
                        <th className="px-6 py-4 font-semibold text-right">Variação</th>
                        <th className="px-6 py-4 font-semibold text-right">Saldo Anterior</th>
                        <th className="px-6 py-4 font-semibold text-right">Saldo Novo</th>
                        <th className="px-6 py-4 font-semibold">Motivo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {loading ? (
                        <tr>
                          <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">Carregando histórico...</td>
                        </tr>
                      ) : filteredMovements.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">Nenhuma movimentação registrada.</td>
                        </tr>
                      ) : (
                        filteredMovements.map((m) => {
                          const tc = typeConfig[m.type as keyof typeof typeConfig] || typeConfig.AJUSTE;
                          return (
                            <tr key={m.id} className="hover:bg-muted/30 transition-colors">
                              <td className="px-6 py-3 whitespace-nowrap text-muted-foreground">{fmtDate(m.createdAt)}</td>
                              <td className="px-6 py-3 font-medium">{m.stockItem?.name || '—'}</td>
                              <td className="px-6 py-3">
                                <span className={cn('inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium', tc.bg, tc.color)}>
                                  <tc.Icon size={12} /> {tc.label}
                                </span>
                              </td>
                              <td className={cn("px-6 py-3 text-right font-medium whitespace-nowrap", tc.color)}>
                                {tc.sign} {fmt(m.qty)} {m.stockItem?.unit}
                              </td>
                              <td className="px-6 py-3 text-right text-muted-foreground whitespace-nowrap">{fmt(m.qtyBefore)}</td>
                              <td className="px-6 py-3 text-right font-medium text-foreground whitespace-nowrap">{fmt(m.qtyAfter)}</td>
                              <td className="px-6 py-3 text-muted-foreground max-w-[200px] truncate" title={m.reason}>
                                {m.reason || '-'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* FORM DRAWER */}
      <AnimatePresence>
        {showForm && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowForm(false)} className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40" />
            <motion.div
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
              transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
              className="fixed inset-y-0 right-0 w-full max-w-md bg-card border-l border-border z-50 flex flex-col shadow-2xl"
            >
              <div className="flex items-center justify-between p-6 border-b border-border">
                <h2 className="font-semibold text-lg text-foreground">{editingItem ? 'Editar Item' : 'Novo Item'}</h2>
                <button onClick={() => setShowForm(false)} className="p-2 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                <div>
                  <label className="text-sm font-medium text-foreground mb-2 block">Nome do Item <span className="text-rose-500">*</span></label>
                  <input type="text" placeholder="Ex: Farinha de Trigo" value={form.name}
                    onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-card border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-foreground mb-2 block">Categoria</label>
                    <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                      className="w-full bg-card border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50">
                      {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground mb-2 block">Unidade</label>
                    <select value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
                      className="w-full bg-card border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50">
                      {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-foreground mb-2 block">Estoque Mín. (Alerta)</label>
                    <input type="number" step="0.01" min="0" placeholder="0" value={form.minQty}
                      onChange={e => setForm(f => ({ ...f, minQty: e.target.value }))}
                      className="w-full bg-card border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground mb-2 block">Custo Unt. (R$)</label>
                    <input type="number" step="0.01" min="0" placeholder="0.00" value={form.costPrice}
                      onChange={e => setForm(f => ({ ...f, costPrice: e.target.value }))}
                      className="w-full bg-card border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                    />
                  </div>
                </div>
              </div>

              <div className="p-6 border-t border-border bg-muted/20">
                <button onClick={handleSaveItem} disabled={isSavingItem}
                  className="w-full bg-primary text-primary-foreground py-2.5 rounded-lg font-medium text-sm hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSavingItem ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
                  {isSavingItem ? 'Salvando...' : 'Salvar Item'}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* DELETE CONFIRM */}
      <AnimatePresence>
        {deleteConfirm && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setDeleteConfirm(null)}>
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-card border border-border rounded-xl p-6 max-w-sm w-full shadow-xl"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-rose-500/10 rounded-lg text-rose-500">
                    <AlertTriangle size={24} />
                  </div>
                  <h3 className="font-semibold text-foreground text-lg">Excluir Item?</h3>
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  Esta ação é irreversível. O item e todo seu histórico de movimentações serão apagados permanentemente.
                </p>
                <div className="flex gap-3 justify-end">
                  <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 bg-muted text-foreground rounded-lg text-sm font-medium hover:bg-muted/80 transition-colors">
                    Cancelar
                  </button>
                  <button onClick={() => handleDelete(deleteConfirm)} className="px-4 py-2 bg-rose-500 text-white rounded-lg text-sm font-medium hover:bg-rose-600 transition-colors">
                    Sim, Excluir
                  </button>
                </div>
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* TOAST */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className={cn(
              'fixed bottom-6 right-6 z-[300] px-4 py-3 rounded-lg shadow-lg font-medium text-sm flex items-center gap-2 border',
              toast.err ? 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/50 dark:border-rose-900/50 dark:text-rose-400' 
                        : 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/50 dark:border-blue-900/50 dark:text-blue-400'
            )}
          >
            {toast.err ? <X size={16} /> : <CheckCircle2 size={16} />}
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
