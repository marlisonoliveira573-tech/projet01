"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Search, Users, DollarSign, ShoppingBag, ArrowRight,
  MapPin, Clock, FileText, CheckCircle2, ChevronRight, X, Heart, MessageCircle, AlertCircle, Filter, Calendar, Store, Check, ChevronDown
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useOrders, Order, OrderOrigin, OrderStatus } from "@/contexts/OrdersContext";
import { useSession } from "@/contexts/SessionContext";
import { getCustomers, saveCustomerNoteById, deleteCustomer, deleteAllCustomers, verifyLogin } from "@/app/actions";

interface CustomerAgg {
  id: string; // phone or name if phone is missing
  name: string;
  phone: string;
  addresses: Set<string>;
  firstOrderDate: number;
  lastOrderDate: number;
  totalOrders: number;
  totalSpent: number;
  orders: Order[];
  notes: string;
  origins: Set<string>;
}

export default function CRMView({ navigateTo }: { navigateTo?: (page: any, params?: any) => void }) {
  const { orders } = useOrders();
  const { user } = useSession();
  const [dbCustomers, setDbCustomers] = useState<any[]>([]);
  

  
  // States para Filtros
  const [search, setSearch] = useState("");
  const [dateStart, setDateStart] = useState("");
  const [dateEnd, setDateEnd] = useState("");
  const [qtyFilter, setQtyFilter] = useState("ALL");
  const [spentFilter, setSpentFilter] = useState("ALL");
  const [originFilter, setOriginFilter] = useState<string[]>([]);
  const [originDropdownOpen, setOriginDropdownOpen] = useState(false);
  const originDropdownRef = useRef<HTMLDivElement>(null);
  const [sortBy, setSortBy] = useState("RECENT"); // RECENT, REVENUE, FREQUENCY

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (originDropdownRef.current && !originDropdownRef.current.contains(e.target as Node)) {
        setOriginDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // States para o Perfil do Cliente
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerAgg | null>(null);
  const [noteInput, setNoteInput] = useState("");
  const [isSavingNote, setIsSavingNote] = useState(false);

  // Custom Toast State
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastIsError, setToastIsError] = useState(false);
  const showToast = (msg: string, isError: boolean = false) => {
    setToastMessage(msg);
    setToastIsError(isError);
    setTimeout(() => { setToastMessage(null); setToastIsError(false); }, 3500);
  };

  // Modal Confirm State
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [confirmActionType, setConfirmActionType] = useState<"ALL" | "SINGLE">("ALL");
  const [confirmTargetId, setConfirmTargetId] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmAgreed, setConfirmAgreed] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (user?.tenantId) {
      getCustomers(user.tenantId).then(res => {
        if (res.success && res.data) {
          setDbCustomers(res.data);
        }
      });
    }
  }, [user?.tenantId]);

  // Aggregation
  const customers = useMemo(() => {
    const map = new Map<string, CustomerAgg>();

    // Primeiro inicializa com os clientes do BD
    dbCustomers.forEach((c: any) => {
      let addrs: string[] = [];
      try { addrs = JSON.parse(c.addresses || "[]"); } catch (e) {}
      
      map.set(c.id, {
        id: c.id,
        name: c.name || 'Cliente sem nome',
        phone: c.phone || '',
        addresses: new Set(addrs),
        firstOrderDate: new Date(c.createdAt).getTime(),
        lastOrderDate: new Date(c.updatedAt).getTime(),
        totalOrders: c.totalOrders || 0,
        totalSpent: c.totalSpent || 0,
        orders: [],
        notes: c.notes || "",
        origins: new Set()
      });
    });

    // Depois atrela os pedidos existentes aos clientes
    orders.forEach(o => {
      const phoneId = o.phone || o.customerName || 'Desconhecido';
      // Procura pelo ID do banco (dbCustomers tem c.phone igual ao phoneId gerado no createOrder)
      let customerId = phoneId;
      const matchingDbCustomer = dbCustomers.find(c => c.phone === phoneId);
      if (matchingDbCustomer) {
        customerId = matchingDbCustomer.id;
      }
      
      if (!map.has(customerId)) {
        return; // Ignora pedidos de clientes que foram excluídos ou não estão no banco
      }

      const c = map.get(customerId)!;

      c.orders.push(o);

      if (o.status !== 'CANCELLED') {
        let syntheticOrigin = o.origin;
        if (o.attendantName === 'Cardápio Digital') {
          if (o.origin === 'SALON') syntheticOrigin = 'APP_SALON' as OrderOrigin;
          else if (o.origin === 'TAKEAWAY') syntheticOrigin = 'APP_TAKEAWAY' as OrderOrigin;
        } else if (o.tableNumber && o.origin === 'TAKEAWAY') {
          syntheticOrigin = 'TABLE_TAKEAWAY' as OrderOrigin;
        }
        c.origins.add(syntheticOrigin);
      }
      
      if (o.address) c.addresses.add(o.address);
      // Não atualizamos first/last order date com base em pedidos antigos
      // pois o banco já tem as datas corretas.
    });

    return Array.from(map.values()).map(c => {
      c.orders.sort((a, b) => b.timestamp - a.timestamp);
      return c;
    });
  }, [orders, dbCustomers]);

  const filteredCustomers = useMemo(() => {
    return customers.filter(c => {
      // 1. Search
      if (search) {
        const q = search.toLowerCase();
        if (!c.name.toLowerCase().includes(q) && !c.phone.includes(q)) return false;
      }
      // 2. Date
      if (dateStart && c.lastOrderDate < new Date(dateStart + "T00:00:00").getTime()) return false;
      if (dateEnd && c.lastOrderDate > new Date(dateEnd + "T23:59:59").getTime()) return false;
      
      // 3. Qty
      if (qtyFilter === "1" && c.totalOrders !== 1) return false;
      if (qtyFilter === "2-5" && (c.totalOrders < 2 || c.totalOrders > 5)) return false;
      if (qtyFilter === "5+" && c.totalOrders <= 5) return false;
      
      // 4. Spent
      if (spentFilter === "100" && c.totalSpent > 100) return false;
      if (spentFilter === "100-500" && (c.totalSpent <= 100 || c.totalSpent > 500)) return false;
      if (spentFilter === "500+" && c.totalSpent <= 500) return false;

      // 5. Origin
      if (originFilter.length > 0) {
        if (!originFilter.some(val => c.origins.has(val as OrderOrigin))) return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === "RECENT") return b.lastOrderDate - a.lastOrderDate;
      if (sortBy === "REVENUE") return b.totalSpent - a.totalSpent;
      if (sortBy === "FREQUENCY") return b.totalOrders - a.totalOrders;
      return 0;
    });
  }, [customers, search, dateStart, dateEnd, qtyFilter, spentFilter, originFilter, sortBy]);

  const globalStats = useMemo(() => {
    const totalCustomers = filteredCustomers.length;
    const totalRevenue = filteredCustomers.reduce((acc, c) => acc + c.totalSpent, 0);
    const totalOrders = filteredCustomers.reduce((acc, c) => acc + c.totalOrders, 0);
    return {
      totalCustomers,
      totalRevenue,
      ticketMedio: totalOrders > 0 ? totalRevenue / totalOrders : 0,
      freqMedia: totalCustomers > 0 ? totalOrders / totalCustomers : 0
    };
  }, [filteredCustomers]);

  const handleSaveNote = async () => {
    if (!selectedCustomer || !user?.tenantId) return;
    setIsSavingNote(true);
    
    if (!selectedCustomer.id) {
      showToast("ID do cliente inválido.", true);
      setIsSavingNote(false);
      return;
    }

    const res = await saveCustomerNoteById(user.tenantId, selectedCustomer.id, noteInput);
    if (res.success) {
      showToast("Observação salva com sucesso!");
      selectedCustomer.notes = noteInput;
      setDbCustomers(prev => prev.map(c => c.id === selectedCustomer.id ? { ...c, notes: noteInput } : c));
    } else {
      showToast(res.error || "Erro ao salvar observação.", true);
    }
    setIsSavingNote(false);
  };

  const openCustomer = (c: CustomerAgg) => {
    setSelectedCustomer(c);
    setNoteInput(c.notes);
  };

  const handleConfirmAction = async () => {
    if (!user?.email || !user?.tenantId || !confirmPassword || !confirmAgreed) return;
    setIsDeleting(true);

    const loginRes = await verifyLogin(user.email, confirmPassword);
    
    if (!loginRes.success) {
      showToast(loginRes.error || "Senha incorreta. Ação não autorizada.", true);
      setIsDeleting(false);
      return;
    }

    if (confirmActionType === "ALL") {
      const res = await deleteAllCustomers(user.tenantId);
      if (res.success) {
        showToast("Carteira de clientes zerada com sucesso!");
        setDbCustomers([]);
        setConfirmModalOpen(false);
      } else {
        showToast(res.error || "Erro ao zerar carteira.", true);
      }
    } else {
      const res = await deleteCustomer(user.tenantId, confirmTargetId);
      if (res.success) {
        showToast("Cliente excluído com sucesso!");
        setDbCustomers(prev => prev.filter(c => c.id !== confirmTargetId));
        setConfirmModalOpen(false);
        setSelectedCustomer(null);
      } else {
        showToast(res.error || "Erro ao excluir cliente.", true);
      }
    }
    setIsDeleting(false);
    setConfirmPassword("");
    setConfirmAgreed(false);
  };

  const statusColors: Record<string, string> = {
    PENDING: "bg-amber-500/10 text-amber-600 border-amber-500/20",
    PREPARING: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    READY: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
    OUT_FOR_DELIVERY: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
    COMPLETED: "bg-zinc-500/10 text-zinc-500 border-zinc-500/20",
    CANCELLED: "bg-rose-500/10 text-rose-500 border-rose-500/20",
  };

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

  return (
    <div className="w-full h-full pb-2 flex flex-col overflow-hidden bg-background">


      {/* ─── HEADER E STATS ─── */}
      <header className="shrink-0 mb-6">
        <h1 className="text-3xl font-black text-foreground tracking-tight mb-4">CRM de Clientes</h1>
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-card border border-border/50 rounded-2xl p-4 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
              <Users size={24} className="text-primary" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Total de Clientes</p>
              <h3 className="text-2xl font-black text-foreground">{globalStats.totalCustomers}</h3>
            </div>
          </div>
          
          <div className="bg-card border border-border/50 rounded-2xl p-4 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
              <DollarSign size={24} className="text-primary" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Faturamento (CRM)</p>
              <h3 className="text-2xl font-black text-foreground">R$ {globalStats.totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</h3>
            </div>
          </div>

          <div className="bg-card border border-border/50 rounded-2xl p-4 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
              <ShoppingBag size={24} className="text-primary" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Ticket Médio</p>
              <h3 className="text-2xl font-black text-foreground">R$ {globalStats.ticketMedio.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</h3>
            </div>
          </div>

          <div className="bg-card border border-border/50 rounded-2xl p-4 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
              <Heart size={24} className="text-primary" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Frequência Média</p>
              <h3 className="text-2xl font-black text-foreground">{globalStats.freqMedia.toFixed(1)} <span className="text-sm font-medium text-muted-foreground">pedidos/cliente</span></h3>
            </div>
          </div>
        </div>
      </header>

      {/* ─── BARRA DE PESQUISA E FILTROS ─── */}
      <div className="bg-card border border-border/50 rounded-2xl p-3 flex flex-col lg:flex-row items-center gap-3 mb-4 shadow-sm shrink-0 flex-wrap">
        <div className="relative flex-1 min-w-[250px] w-full">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input 
            type="text" 
            name="customer-search"
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou telefone..." 
            className="w-full pl-9 pr-4 py-2.5 bg-background border border-border/60 rounded-xl text-sm font-medium focus:border-primary outline-none transition-colors"
          />
        </div>
        
        <div className="flex items-center flex-wrap gap-2 w-full lg:w-auto">
          <input 
            type="date"
            value={dateStart}
            onChange={e => setDateStart(e.target.value)}
            className="px-3 py-2.5 bg-background border border-border/60 rounded-xl text-[13px] font-sans font-semibold focus:border-primary outline-none transition-colors w-[125px] shrink-0"
            title="Data Inicial"
          />
          <span className="text-muted-foreground text-sm font-semibold">-</span>
          <input 
            type="date"
            value={dateEnd}
            onChange={e => setDateEnd(e.target.value)}
            className="px-3 py-2.5 bg-background border border-border/60 rounded-xl text-[13px] font-sans font-semibold focus:border-primary outline-none transition-colors w-[125px] shrink-0"
            title="Data Final"
          />

          <div className="relative" ref={originDropdownRef}>
            <button 
              onClick={() => setOriginDropdownOpen(!originDropdownOpen)}
              className="px-3 py-2.5 bg-background border border-border/60 rounded-xl text-[13px] font-sans font-semibold focus:border-primary outline-none transition-colors flex items-center justify-between min-w-[170px] shrink-0"
            >
              <span className="truncate mr-2">
                {originFilter.length === 0 ? "Todas Origens" : `${originFilter.length} Selecionada${originFilter.length > 1 ? 's' : ''}`}
              </span>
              <ChevronDown size={14} className="text-muted-foreground shrink-0" />
            </button>
            <AnimatePresence>
              {originDropdownOpen && (
                <motion.div 
                  initial={{ opacity: 0, y: 5 }} 
                  animate={{ opacity: 1, y: 0 }} 
                  exit={{ opacity: 0, y: 5 }} 
                  className="absolute top-full left-0 mt-2 w-[240px] bg-card border border-border/60 rounded-xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] z-50 overflow-hidden flex flex-col"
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

          <select value={qtyFilter} onChange={e => setQtyFilter(e.target.value)} className="px-3 py-2.5 bg-background border border-border/60 rounded-xl text-[13px] font-sans font-semibold focus:border-primary outline-none transition-colors cursor-pointer shrink-0 appearance-none">
            <option value="ALL">Qtd. Pedidos</option>
            <option value="1">Apenas 1 pedido</option>
            <option value="2-5">2 a 5 pedidos</option>
            <option value="5+">Mais de 5</option>
          </select>

          <select value={spentFilter} onChange={e => setSpentFilter(e.target.value)} className="px-3 py-2.5 bg-background border border-border/60 rounded-xl text-[13px] font-sans font-semibold focus:border-primary outline-none transition-colors cursor-pointer shrink-0 appearance-none">
            <option value="ALL">Valor Gasto</option>
            <option value="100">Até R$ 100</option>
            <option value="100-500">R$ 100 a R$ 500</option>
            <option value="500+">Acima de R$ 500</option>
          </select>

          <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="px-3 py-2.5 bg-muted border border-border/60 rounded-xl text-[13px] font-sans font-bold focus:border-primary outline-none transition-colors cursor-pointer shrink-0 appearance-none">
            <option value="RECENT">Mais Recentes</option>
            <option value="REVENUE">Maior Faturamento</option>
            <option value="FREQUENCY">Mais Frequentes</option>
          </select>
          
          <button
            onClick={() => {
              setConfirmActionType("ALL");
              setConfirmPassword("");
              setConfirmAgreed(false);
              setConfirmModalOpen(true);
            }}
            className="px-4 py-2.5 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white border border-rose-500/20 rounded-xl text-[13px] font-sans font-bold flex items-center gap-2 transition-colors ml-auto"
          >
            Zerar Carteira
          </button>
          
          {(search || dateStart || dateEnd || qtyFilter !== 'ALL' || spentFilter !== 'ALL' || originFilter.length > 0) && (
            <button onClick={() => { setSearch(""); setDateStart(""); setDateEnd(""); setQtyFilter("ALL"); setSpentFilter("ALL"); setOriginFilter([]); }} className="p-2.5 hover:bg-rose-500/10 text-rose-500 rounded-xl transition-colors shrink-0">
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* ─── TABELA DE CLIENTES ─── */}
      <div className="flex-1 overflow-hidden bg-card border border-border/50 rounded-2xl flex flex-col shadow-sm">
        <div className="overflow-x-auto overflow-y-auto flex-1 scrollbar-hide">
          <table className="w-full text-left border-collapse relative table-fixed">
            <thead className="bg-muted/30 sticky top-0 z-10 backdrop-blur-md">
              <tr className="border-b border-border/50">
                <th className="w-[30%] px-6 py-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Cliente</th>
                <th className="w-[15%] px-6 py-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Último Pedido</th>
                <th className="w-[25%] px-6 py-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Origens</th>
                <th className="w-[10%] px-6 py-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider text-center">Qtd. Pedidos</th>
                <th className="w-[15%] px-6 py-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider text-right">LTV (Gasto)</th>
                <th className="w-[5%] px-6 py-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30">
                {filteredCustomers.length === 0 ? (
                  <tr key="empty">
                    <td colSpan={6} className="text-center py-20 px-4">
                      <div className="flex flex-col items-center justify-center opacity-60">
                        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
                          <Users size={24} className="text-muted-foreground" />
                        </div>
                        <h3 className="text-[16px] font-bold text-foreground mb-1">Nenhum cliente encontrado</h3>
                        <p className="text-[13px] font-medium text-muted-foreground">Tente alterar os filtros acima.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.slice(0, 50).map((c) => (
                    <tr 
                      key={c.id} 
                      className="hover:bg-muted/30 transition-colors group cursor-pointer"
                      onClick={() => openCustomer(c)}
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div>
                            <div className="font-extrabold text-[14px] text-foreground tracking-tight flex items-center gap-2">
                              {c.name}
                              {c.notes && <span title="Possui observações"><FileText size={12} className="text-primary" /></span>}
                            </div>
                            <div className="text-[12px] font-semibold text-muted-foreground">{c.phone || 'Sem contato'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-[13px] font-bold text-foreground">{new Date(c.lastOrderDate).toLocaleDateString('pt-BR')}</div>
                        <div className="text-[11px] font-medium text-muted-foreground">{new Date(c.lastOrderDate).toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit' })}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1">
                          {Array.from(c.origins).slice(0,2).map(orig => (
                            <span key={orig} className="bg-muted px-2 py-0.5 rounded-md text-[10px] font-bold text-muted-foreground uppercase">{originLabels[orig] || orig}</span>
                          ))}
                          {c.origins.size > 2 && <span className="bg-muted px-2 py-0.5 rounded-md text-[10px] font-bold text-muted-foreground uppercase">+{c.origins.size - 2}</span>}
                        </div>
                      </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          <span className="font-black text-[14px] text-white">
                            {c.totalOrders}
                          </span>
                        </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className="font-black text-[15px] text-blue-500">R$ {c.totalSpent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                        <div className="text-[11px] font-semibold text-muted-foreground mt-0.5">TM: R$ {(c.totalSpent / c.totalOrders).toFixed(2)}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <button className="p-2 text-muted-foreground hover:bg-primary hover:text-primary-foreground rounded-lg transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                          <ChevronRight size={18} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
            </tbody>
          </table>
        </div>
        
        {filteredCustomers.length > 50 && (
          <div className="p-3 text-center bg-muted/20 border-t border-border/50 shrink-0">
            <span className="text-xs font-medium text-muted-foreground">Mostrando os 50 principais resultados. Use a pesquisa ou filtros para refinar.</span>
          </div>
        )}
      </div>

      {/* ─── MODAL LATERAL DE PERFIL DO CLIENTE ─── */}
      <AnimatePresence>
        {selectedCustomer && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40" onClick={() => setSelectedCustomer(null)}
            />
            <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 h-full w-full max-w-[560px] bg-background border-l border-border/50 z-50 flex flex-col shadow-2xl"
            >
              {/* ── HEADER ── */}
              <header className="px-6 py-4 border-b border-border/50 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
                    <Users size={18} className="text-primary" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-foreground tracking-tight">Perfil do Cliente</h2>
                    <p className="text-[11px] font-semibold text-muted-foreground">Visão consolidada</p>
                  </div>
                </div>
                <button onClick={() => setSelectedCustomer(null)} className="p-2 hover:bg-muted rounded-lg transition-colors active:scale-95 border border-border/40">
                  <X size={16} />
                </button>
              </header>

              <div className="flex-1 overflow-y-auto scrollbar-hide">
                {/* ── IDENTIDADE DO CLIENTE ── */}
                <div className="px-6 pt-5 pb-4">
                  <div className="flex items-center gap-4 mb-5">
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-black text-foreground tracking-tight truncate">{selectedCustomer.name.replace(/\s*\(\d+\)\s*$/, '')}</h3>
                      <p className="text-[13px] font-semibold text-muted-foreground">{selectedCustomer.phone || 'Sem telefone registrado'}</p>
                    </div>
                  </div>

                  {/* KPIs em grid */}
                  <div className="grid grid-cols-4 gap-2">
                    <div className="bg-card border border-border/40 rounded-xl p-3 text-center">
                      <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mb-1">1º Pedido</p>
                      <p className="text-[13px] font-bold text-foreground">{new Date(selectedCustomer.firstOrderDate).toLocaleDateString('pt-BR')}</p>
                    </div>
                    <div className="bg-card border border-border/40 rounded-xl p-3 text-center">
                      <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Último</p>
                      <p className="text-[13px] font-bold text-foreground">{new Date(selectedCustomer.lastOrderDate).toLocaleDateString('pt-BR')}</p>
                    </div>
                    <div className="bg-card border border-border/40 rounded-xl p-3 text-center">
                      <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Pedidos</p>
                      <p className="text-[13px] font-black text-primary">{selectedCustomer.totalOrders}</p>
                    </div>
                    <div className="bg-card border border-border/40 rounded-xl p-3 text-center">
                      <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Faturado</p>
                      <p className="text-[13px] font-black text-primary">R$ {selectedCustomer.totalSpent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-border/40" />

                {/* ── OBSERVAÇÕES INTERNAS ── */}
                <div className="px-6 py-4">
                  <h4 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2.5 flex items-center gap-2">
                    <FileText size={13} className="text-muted-foreground/60"/> 
                    Observações Internas
                  </h4>
                  <div className="relative">
                    <textarea 
                      value={noteInput}
                      onChange={e => setNoteInput(e.target.value)}
                      placeholder="Preferências, restrições alimentares, problemas passados..."
                      rows={2}
                      className="w-full bg-card border border-border/40 rounded-lg px-3.5 py-2.5 text-[13px] font-medium focus:border-primary outline-none transition-colors resize-none"
                    />
                    {noteInput !== selectedCustomer.notes && (
                      <button 
                        onClick={handleSaveNote}
                        disabled={isSavingNote}
                        className="absolute bottom-2.5 right-2.5 bg-primary text-primary-foreground px-3 py-1 rounded-md text-[11px] font-bold disabled:opacity-50 transition-all hover:bg-primary/90"
                      >
                        {isSavingNote ? 'Salvando...' : 'Salvar'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="border-t border-border/40" />

                {/* ── ENDEREÇOS ── */}
                {selectedCustomer.addresses.size > 0 && (
                  <>
                    <div className="px-6 py-4">
                      <h4 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2.5 flex items-center gap-2">
                        <MapPin size={13} className="text-muted-foreground/60"/> 
                        Endereços ({selectedCustomer.addresses.size})
                      </h4>
                      <div className="space-y-1.5">
                        {Array.from(selectedCustomer.addresses).map((addr, i) => (
                          <div key={i} className="bg-card border border-border/30 rounded-lg px-3.5 py-2 text-[12px] font-medium text-muted-foreground flex items-center gap-2.5">
                            <div className="w-1.5 h-1.5 rounded-full bg-primary/60 shrink-0" />
                            {addr}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="border-t border-border/40" />
                  </>
                )}

                {/* ── HISTÓRICO DE PEDIDOS ── */}
                <div className="px-6 py-4">
                  <h4 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Clock size={13} className="text-muted-foreground/60"/> 
                    Histórico de Pedidos ({selectedCustomer.orders.length})
                  </h4>
                  
                  <div className="space-y-2.5">
                    {selectedCustomer.orders.map((o) => (
                      <div key={o.id} className="bg-card border border-border/40 rounded-xl overflow-hidden hover:border-border/80 transition-colors">
                        {/* Order header */}
                        <div className="flex items-center justify-between px-4 py-2.5 bg-muted/20 border-b border-border/30">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-background border border-border/40 flex items-center justify-center shrink-0">
                              {o.origin === 'DELIVERY_APP' || o.origin === 'DELIVERY_MANUAL' ? <MapPin size={12} className="text-primary"/> : 
                               o.origin === 'TAKEAWAY' ? <ShoppingBag size={12} className="text-amber-500" /> : 
                               <Store size={12} className="text-indigo-500" />}
                            </div>
                            <div>
                              <span className="text-[12px] font-black text-foreground">#{o.orderNumber}</span>
                              <span className="text-[10px] font-semibold text-muted-foreground ml-2">{originLabels[o.origin] || o.origin}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-semibold text-muted-foreground">
                              {new Date(o.createdAt || o.timestamp).toLocaleDateString('pt-BR')}
                            </span>
                            <span className={cn(
                              "px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider",
                              statusColors[o.status] || "bg-muted text-muted-foreground"
                            )}>
                              {o.status === 'PENDING' ? 'Novo' : o.status === 'PREPARING' ? 'Preparo' : o.status === 'READY' ? 'Pronto' : o.status === 'OUT_FOR_DELIVERY' ? 'Em Entrega' : o.status === 'COMPLETED' ? 'Finalizado' : o.status === 'CANCELLED' ? 'Cancelado' : o.status}
                            </span>
                          </div>
                        </div>

                        {/* Items */}
                        <div className="px-4 py-2.5 space-y-1">
                          {o.items.map((item, idx) => (
                            <div key={idx} className="flex justify-between text-[11px]">
                              <span className="font-medium text-foreground/80 truncate pr-3">{item.quantity}x {item.name}</span>
                              <span className="font-semibold text-muted-foreground shrink-0">R$ {item.price.toFixed(2)}</span>
                            </div>
                          ))}
                        </div>

                        {/* Footer */}
                        <div className="flex items-center justify-between px-4 py-2 border-t border-border/30 bg-muted/10">
                          <span className="text-[10px] font-bold text-muted-foreground uppercase">{o.paymentMethod === 'ONLINE_PAID' ? 'Pago Online' : o.paymentMethod || 'Dinheiro'}</span>
                          <span className="text-[13px] font-black text-primary">R$ {o.total.toFixed(2)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ─── MODAL DE CONFIRMAÇÃO DE DELEÇÃO ─── */}
      <AnimatePresence>
        {confirmModalOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => !isDeleting && setConfirmModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-card border border-rose-500/30 rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col"
            >
              <div className="p-6">
                <div className="w-16 h-16 rounded-full bg-rose-500/10 flex items-center justify-center mb-6 mx-auto">
                  <AlertCircle size={32} className="text-rose-500" />
                </div>
                <h3 className="text-xl font-black text-center text-foreground mb-4">
                  {confirmActionType === 'ALL' ? 'Zerar Carteira de Clientes' : 'Excluir Cliente'}
                </h3>
                
                <div className="bg-rose-500/5 border border-rose-500/20 rounded-xl p-4 mb-6">
                  <p className="text-sm font-semibold text-rose-500/90 text-center leading-relaxed">
                    <strong>AÇÃO ESTritamente IRREVERSÍVEL!</strong><br /><br />
                    {confirmActionType === 'ALL' 
                      ? 'Você está prestes a excluir todos os clientes cadastrados em sua base de dados. Esta ação resultará na perda total e permanente do histórico de compras, frequências, observações e dados de contato de todos os seus clientes. Por questões de segurança e privacidade, a plataforma GestorJet não mantém backups de dados excluídos intencionalmente pelo usuário.'
                      : 'Você está prestes a excluir permanentemente os dados deste cliente. Todo o seu histórico de compras, notas e registros de contato serão apagados de forma irreversível e não poderão ser recuperados de forma alguma.'}
                  </p>
                </div>

                <label className="flex items-start gap-3 p-3 bg-muted/20 border border-border/50 rounded-xl cursor-pointer mb-6 hover:bg-muted/30 transition-colors">
                  <input 
                    type="checkbox"
                    checked={confirmAgreed}
                    onChange={(e) => setConfirmAgreed(e.target.checked)}
                    className="mt-1 w-4 h-4 rounded text-rose-500 focus:ring-rose-500"
                  />
                  <span className="text-sm font-medium text-foreground">
                    Eu declaro estar ciente de que esta ação é permanente, irreversível e concordo expressamente em prosseguir com a exclusão definitiva destes dados.
                  </span>
                </label>

                <div className="space-y-2 mb-8">
                  <label className="text-sm font-bold text-foreground">Senha de Autorização</label>
                  {/* Campo oculto para enganar o autocomplete do navegador e evitar que ele preencha a barra de pesquisa */}
                  <input type="text" name="hidden-username" autoComplete="username" className="hidden" aria-hidden="true" tabIndex={-1} />
                  <input 
                    type="password"
                    name="confirm-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={!confirmAgreed}
                    placeholder="Digite sua senha..."
                    autoComplete="new-password"
                    className="w-full px-4 py-3 bg-background border border-border/60 rounded-xl text-sm font-medium focus:border-rose-500 outline-none transition-colors disabled:opacity-50"
                  />
                </div>

                <div className="flex gap-3">
                  <button 
                    onClick={() => setConfirmModalOpen(false)}
                    disabled={isDeleting}
                    className="flex-1 py-3 bg-muted text-foreground font-bold rounded-xl hover:bg-border/60 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleConfirmAction}
                    disabled={!confirmAgreed || !confirmPassword || isDeleting}
                    className="flex-1 py-3 bg-rose-500 text-white font-bold rounded-xl hover:bg-rose-600 transition-colors disabled:opacity-50 flex items-center justify-center"
                  >
                    {isDeleting ? "Processando..." : "Confirmar Exclusão"}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ─── TOAST ─── */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div initial={{ opacity: 0, y: 50, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className={cn("fixed bottom-6 right-6 z-50 px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 font-bold text-sm",
              toastIsError ? "bg-rose-500 text-white" : "bg-blue-600 text-white"
            )}
          >
            {toastIsError ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
