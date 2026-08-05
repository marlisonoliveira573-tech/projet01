"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Plus, Search, Filter, Tag, Trash2, Edit, CheckCircle2, 
  XCircle, Calendar, Users, Percent, DollarSign, X, Check, Loader2, AlertCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getCoupons, createCoupon, deleteCoupon, toggleCouponActive } from "@/app/actions";
import { useSession } from "@/contexts/SessionContext";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export default function CouponsView() {
  const { user } = useSession();
  const [coupons, setCoupons] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Form states
  const [code, setCode] = useState("");
  const [type, setType] = useState("PERCENTAGE");
  const [discount, setDiscount] = useState("");
  const [minOrderValue, setMinOrderValue] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [usageLimit, setUsageLimit] = useState("");

  useEffect(() => {
    if (user?.tenantId) {
      loadCoupons();
    }
  }, [user]);

  const loadCoupons = async () => {
    setLoading(true);
    try {
      const res = await getCoupons(user!.tenantId);
      if (res && res.success) {
        setCoupons(res.data);
      } else {
        console.error("Failed to load coupons", res?.error);
      }
    } catch (e) {
      console.error("Server Action Error (getCoupons):", e);
    }
    setLoading(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !discount) return;
    
    setSubmitting(true);
    setError("");

    const data = {
      code,
      type,
      discount: parseFloat(discount),
      minOrderValue: minOrderValue ? parseFloat(minOrderValue) : null,
      expiresAt: expiresAt || null,
      usageLimit: usageLimit ? parseInt(usageLimit) : null,
      active: true
    };

    const res = await createCoupon(user!.tenantId, data);
    
    if (res.success) {
      setIsModalOpen(false);
      resetForm();
      loadCoupons();
    } else {
      setError(res.error || "Erro ao criar cupom");
    }
    setSubmitting(false);
  };

  const handleDelete = (id: string) => {
    setDeleteConfirmId(id);
  };

  const confirmDelete = async () => {
    if (deleteConfirmId) {
      const res = await deleteCoupon(user!.tenantId, deleteConfirmId);
      if (res.success) {
        setCoupons(coupons.filter(c => c.id !== deleteConfirmId));
      }
      setDeleteConfirmId(null);
    }
  };

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    const res = await toggleCouponActive(user!.tenantId, id, !currentStatus);
    if (res.success) {
      setCoupons(coupons.map(c => c.id === id ? { ...c, active: !currentStatus } : c));
    }
  };

  const resetForm = () => {
    setCode("");
    setType("PERCENTAGE");
    setDiscount("");
    setMinOrderValue("");
    setExpiresAt("");
    setUsageLimit("");
    setError("");
  };

  const filteredCoupons = coupons.filter(c => {
    const matchesSearch = c.code.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "ALL" ? true : statusFilter === "ACTIVE" ? c.active : !c.active;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="w-full h-full pb-2 flex flex-col overflow-hidden">
      {/* ─── HEADER ─── */}
      <header className="shrink-0 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black text-foreground tracking-tight">Cupons de Desconto</h1>
            <p className="text-muted-foreground font-medium mt-1 text-[15px]">
              Crie códigos promocionais para seus clientes.
            </p>
          </div>
          <button 
            onClick={() => { resetForm(); setIsModalOpen(true); }}
            className="bg-primary hover:bg-primary/90 text-primary-foreground px-5 py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-sm active:scale-95 whitespace-nowrap"
          >
            <Plus size={18} strokeWidth={2.5} />
            Novo Cupom
          </button>
        </div>
      </header>

      {/* ─── FILTROS ─── */}
      <div className="bg-card border border-border/50 rounded-2xl p-3 flex flex-col md:flex-row items-center gap-3 mb-6 shadow-sm">
        <div className="relative flex-1 w-full">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input 
            type="text" 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código (Ex: BEMVINDO10)..." 
            className="w-full pl-9 pr-4 py-2.5 bg-background border border-border/60 rounded-xl text-sm font-medium focus:border-primary outline-none transition-colors"
          />
        </div>
        
        <div className="relative min-w-[200px] w-full md:w-auto">
          <select 
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-4 py-2.5 bg-background border border-border/60 rounded-xl text-sm font-medium focus:border-primary appearance-none outline-none transition-colors cursor-pointer"
          >
            <option value="ALL">Todos os status</option>
            <option value="ACTIVE">Apenas Ativos</option>
            <option value="INACTIVE">Apenas Inativos</option>
          </select>
        </div>

        <button className="bg-muted hover:bg-muted/80 text-foreground p-2.5 rounded-xl transition-colors shrink-0 flex items-center justify-center border border-border/50">
           <Filter size={18} />
        </button>
      </div>

      {/* ─── TABELA DE CUPONS ─── */}
      <div className="flex-1 overflow-hidden bg-card border border-border/50 rounded-2xl flex flex-col shadow-sm">
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border/50 bg-muted/20">
                <th className="px-6 py-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Código</th>
                <th className="px-6 py-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Desconto</th>
                <th className="px-6 py-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Valor Mínimo</th>
                <th className="px-6 py-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Vigência</th>
                <th className="px-6 py-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Usos</th>
                <th className="px-6 py-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <div className="flex justify-center"><Loader2 className="animate-spin text-primary" size={24} /></div>
                  </td>
                </tr>
              ) : filteredCoupons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-20 px-4">
                    <div className="flex flex-col items-center justify-center opacity-60">
                      <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
                        <Tag size={24} className="text-muted-foreground" />
                      </div>
                      <h3 className="text-[16px] font-bold text-foreground mb-1">Nenhum cupom cadastrado</h3>
                      <p className="text-[13px] font-medium text-muted-foreground">Clique em "Novo Cupom" para começar.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredCoupons.map((coupon) => (
                  <tr key={coupon.id} className="hover:bg-muted/30 transition-colors group">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="font-extrabold text-[14px] text-foreground tracking-tight bg-muted/50 inline-block px-2 py-1 rounded-md border border-border/50">{coupon.code}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap font-bold text-[13px] text-foreground">
                      {coupon.type === 'PERCENTAGE' ? (
                        <span className="flex items-center gap-1"><Percent size={12} className="text-primary"/> {coupon.discount}%</span>
                      ) : (
                        <span className="flex items-center gap-1 text-blue-500"><DollarSign size={12}/> R$ {coupon.discount.toFixed(2)}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap font-medium text-[13px] text-muted-foreground">
                      {coupon.minOrderValue ? `R$ ${coupon.minOrderValue.toFixed(2)}` : 'Nenhum'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-[13px] text-muted-foreground">
                      {coupon.expiresAt ? new Date(coupon.expiresAt).toLocaleDateString('pt-BR') : 'Sem validade'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
                        <Users size={14} className="text-muted-foreground/60"/>
                        {coupon.usedCount} {coupon.usageLimit ? `/ ${coupon.usageLimit}` : 'usos'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <button 
                        onClick={() => handleToggleActive(coupon.id, coupon.active)}
                        className={cn(
                          "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-colors flex items-center gap-1.5",
                          coupon.active ? "bg-blue-500/10 border-blue-500/20 text-blue-500 hover:bg-blue-500/20" : "bg-rose-500/10 border-rose-500/20 text-rose-500 hover:bg-rose-500/20"
                        )}
                      >
                        {coupon.active ? <CheckCircle2 size={12}/> : <XCircle size={12}/>}
                        {coupon.active ? 'Ativo' : 'Inativo'}
                      </button>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <button onClick={() => handleDelete(coupon.id)} className="p-2 text-rose-500/60 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors" title="Excluir">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─── MODAL DE NOVO CUPOM ─── */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="bg-card w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-border/50 flex flex-col"
            >
              <div className="px-6 py-4 border-b border-border/50 flex justify-between items-center bg-muted/10">
                <h3 className="font-extrabold text-[16px] text-foreground flex items-center gap-2">
                  <Tag size={16} className="text-primary"/> Novo Cupom
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground transition-colors p-1">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreate} className="p-6 space-y-4">
                
                {error && (
                  <div className="bg-rose-500/10 border border-rose-500/20 text-rose-500 text-[12px] font-bold p-3 rounded-lg flex items-center gap-2">
                    <AlertCircle size={14} /> {error}
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block">Código do Cupom</label>
                  <input 
                    type="text" 
                    required 
                    value={code} 
                    onChange={e => setCode(e.target.value.toUpperCase())}
                    placeholder="Ex: PROMO20" 
                    className="w-full bg-background border border-border/60 rounded-xl px-4 py-2.5 text-[14px] font-extrabold focus:border-primary outline-none transition-colors uppercase"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block">Tipo</label>
                    <div className="flex bg-background border border-border/60 rounded-xl overflow-hidden p-1">
                      <button type="button" onClick={() => setType('PERCENTAGE')} className={cn("flex-1 py-1.5 text-[12px] font-bold rounded-lg transition-colors", type === 'PERCENTAGE' ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}>%</button>
                      <button type="button" onClick={() => setType('FIXED')} className={cn("flex-1 py-1.5 text-[12px] font-bold rounded-lg transition-colors", type === 'FIXED' ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}>R$</button>
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block">Desconto</label>
                    <input 
                      type="number" 
                      required 
                      min="0"
                      step="0.01"
                      value={discount} 
                      onChange={e => setDiscount(e.target.value)}
                      placeholder={type === 'PERCENTAGE' ? "Ex: 10" : "Ex: 15.00"} 
                      className="w-full bg-background border border-border/60 rounded-xl px-4 py-2.5 text-[14px] font-bold focus:border-primary outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block">Valor Mínimo (Opcional)</label>
                  <input 
                    type="number" 
                    min="0"
                    step="0.01"
                    value={minOrderValue} 
                    onChange={e => setMinOrderValue(e.target.value)}
                    placeholder="Ex: 50.00" 
                    className="w-full bg-background border border-border/60 rounded-xl px-4 py-2.5 text-[14px] font-medium focus:border-primary outline-none transition-colors"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block flex items-center gap-1"><Calendar size={12}/> Validade</label>
                    <input 
                      type="date" 
                      value={expiresAt} 
                      onChange={e => setExpiresAt(e.target.value)}
                      className="w-full bg-background border border-border/60 rounded-xl px-4 py-2.5 text-[13px] font-medium focus:border-primary outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block flex items-center gap-1"><Users size={12}/> Limite Usos</label>
                    <input 
                      type="number" 
                      min="1"
                      value={usageLimit} 
                      onChange={e => setUsageLimit(e.target.value)}
                      placeholder="Ilimitado" 
                      className="w-full bg-background border border-border/60 rounded-xl px-4 py-2.5 text-[13px] font-medium focus:border-primary outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="pt-4 flex justify-end gap-3 border-t border-border/50 mt-2">
                  <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 rounded-xl font-bold text-[13px] text-muted-foreground hover:bg-muted transition-colors">
                    Cancelar
                  </button>
                  <button type="submit" disabled={submitting} className="px-5 py-2.5 rounded-xl font-bold text-[13px] bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm disabled:opacity-50 flex items-center gap-2">
                    {submitting ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                    Criar Cupom
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={!!deleteConfirmId}
        title="Excluir Cupom"
        message="Tem certeza que deseja excluir este cupom? Esta ação não pode ser desfeita."
        onConfirm={confirmDelete}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}
