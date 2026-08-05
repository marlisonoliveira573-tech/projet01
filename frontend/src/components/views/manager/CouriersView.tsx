"use client";

import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Search, Map as MapIcon, Users, Copy, CheckCircle2,
  Trash2, Edit, Bike, Car, X, Phone, MapPin, Clock,
  ToggleLeft, ToggleRight, Loader2, RefreshCw, Signal,
  User, Package, Activity, Eye, Crosshair, Navigation,
  Gauge, Wifi, WifiOff, ChevronLeft, ChevronRight, Tag
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useSession } from "@/contexts/SessionContext";
import { useSettings } from "@/contexts/SettingsContext";
import { getCouriers, saveCourier, deleteCourier, updateCourierStatus, verifyLogin } from "@/app/actions";
import { useCouriers, Courier } from "@/contexts/CouriersContext";
import dynamic from "next/dynamic";
import { getLocalIp } from "@/app/actions";

const CouriersMap = dynamic(() => import("./CouriersMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-zinc-950 rounded-xl">
      <div className="text-center">
        <Loader2 className="animate-spin mx-auto mb-2 text-muted-foreground" size={28} />
        <p className="text-xs text-muted-foreground">Carregando mapa...</p>
      </div>
    </div>
  )
});

// ─── HELPERS ────────────────────────────────────────────
const vehicleConfig: Record<string, { label: string; Icon: any; color: string }> = {
  MOTO:  { label: 'Moto',      Icon: Bike,    color: 'text-foreground' },
  BIKE:  { label: 'Bicicleta', Icon: Bike,    color: 'text-foreground' },
  CARRO: { label: 'Carro',     Icon: Car,     color: 'text-foreground' },
};

const statusConfig: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  AVAILABLE:  { label: 'Disponível', color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/30', dot: 'bg-blue-500' },
  DELIVERING: { label: 'Em Entrega', color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/30', dot: 'bg-orange-500' },
  OFFLINE:    { label: 'Offline',    color: 'text-zinc-500', bg: 'bg-zinc-500/10 border-zinc-500/30', dot: 'bg-zinc-600' },
};

const fmtDate = (d: string) => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const fmtTime = (ts: number | string | null | undefined) => {
  if (!ts) return '—';
  const d = new Date(typeof ts === 'string' ? ts : ts);
  const now = Date.now();
  const diffMs = now - d.getTime();
  if (diffMs < 60000) return 'Agora';
  if (diffMs < 3600000) return `${Math.floor(diffMs / 60000)}min atrás`;
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
};

// ─── COMPONENT ──────────────────────────────────────────
export default function CouriersView({ tenantId }: { tenantId: string }) {
  const { user } = useSession();
  const { settings } = useSettings();
  const { couriers, loadingCouriers: loading, refreshCouriers, updateCourierLocalState, socketConnected } = useCouriers();

  const storeLocation: [number, number] = [
    settings?.storeLat || -3.1190,
    settings?.storeLng || -60.0217
  ];
  const [mapCenter, setMapCenter] = useState<[number, number]>(storeLocation);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedCourierId, setSelectedCourierId] = useState<string | null>(null);
  const [panelCollapsed, setPanelCollapsed] = useState(false);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCourier, setEditingCourier] = useState<Courier | null>(null);
  const [formData, setFormData] = useState({ name: '', phone: '', vehicle: 'MOTO', licensePlate: '', login: '', password: '' });
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Courier | null>(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  useEffect(() => {
    if (settings?.storeLat && settings?.storeLng) {
      setMapCenter([settings.storeLat, settings.storeLng]);
    }
  }, [settings?.storeLat, settings?.storeLng]);

  // ─── STATS ──────────────────────────────────────────────
  const totalCouriers = couriers.length;
  const onlineCouriers = couriers.filter(c => c.status === 'AVAILABLE').length;
  const deliveringCouriers = couriers.filter(c => c.status === 'DELIVERING').length;
  const offlineCouriers = couriers.filter(c => c.status === 'OFFLINE').length;

  // ─── FILTERED LIST ──────────────────────────────────────
  const filtered = useMemo(() => {
    let list = couriers;
    if (statusFilter !== 'ALL') {
      list = list.filter(c => c.status === statusFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(c =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (c.licensePlate && c.licensePlate.toLowerCase().includes(q))
      );
    }
    return list;
  }, [couriers, statusFilter, searchQuery]);

  const selectedCourier = useMemo(() => couriers.find(c => c.id === selectedCourierId), [couriers, selectedCourierId]);

  // ─── MODAL ──────────────────────────────────────────────
  const openNewModal = () => {
    setEditingCourier(null);
    setFormData({ name: '', phone: '', vehicle: 'MOTO', licensePlate: '', login: '', password: '' });
    setIsModalOpen(true);
  };
  const openEditModal = (c: Courier) => {
    setEditingCourier(c);
    setFormData({ 
      name: c.name, 
      phone: c.phone, 
      vehicle: c.vehicle, 
      licensePlate: c.licensePlate || '',
      login: c.login || '',
      password: '' // Keep password empty unless changing it
    });
    setIsModalOpen(true);
  };
  const closeModal = () => { setIsModalOpen(false); setEditingCourier(null); setErrorMsg(null); };

  // ─── ACTIONS ────────────────────────────────────────────
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const res = await saveCourier({
      ...formData,
      tenantId,
      id: editingCourier?.id
    });
    if (res.success) {
      await refreshCouriers();
      closeModal();
    } else {
      setErrorMsg("Erro ao salvar: " + res.error);
    }
    setIsSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget || !user?.email) return;
    
    setIsDeleting(true);
    setDeleteError("");
    
    // Verify password first
    const loginRes = await verifyLogin(user.email, deletePassword);
    if (!loginRes.success || !loginRes.data) {
      setDeleteError("Senha incorreta.");
      setIsDeleting(false);
      return;
    }

    const res = await deleteCourier(deleteTarget.id);
    if (res.success) refreshCouriers();
    
    setIsDeleting(false);
    setDeleteTarget(null);
    setDeletePassword("");
  };

  const handleToggleActive = async (c: Courier) => {
    const res = await updateCourierStatus(c.id, !c.active);
    if (res.success) {
      updateCourierLocalState(c.id, { active: !c.active, status: !c.active ? 'AVAILABLE' : 'OFFLINE' });
    }
  };

  const copyLink = async (token: string) => {
    let baseUrl = window.location.origin;
    if (window.location.hostname === 'localhost') {
      try {
        const localIp = await getLocalIp();
        baseUrl = `http://${localIp}:${window.location.port || 3002}`;
      } catch {}
    }
    const link = `${baseUrl}/courier`;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(link);
      } else {
        const ta = document.createElement("textarea");
        ta.value = link;
        ta.style.cssText = "position:fixed;left:-9999px";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
    } catch {}
    setCopiedToken('general');
    setTimeout(() => setCopiedToken(null), 2500);
  };

  const centerOnStore = () => setMapCenter([...storeLocation] as [number, number]);
  const centerOnCourier = (c: Courier) => {
    if (c.lat && c.lng) {
      setSelectedCourierId(c.id);
    }
  };
  const centerOnAll = () => {
    const online = couriers.filter(c => c.lat && c.lng && c.status !== 'OFFLINE');
    if (online.length === 0) { centerOnStore(); return; }
    const avgLat = online.reduce((s, c) => s + (c.lat || 0), 0) / online.length;
    const avgLng = online.reduce((s, c) => s + (c.lng || 0), 0) / online.length;
    setMapCenter([avgLat, avgLng]);
  };

  // ─── RENDER ─────────────────────────────────────────────
  return (
    <div className="flex h-full overflow-hidden font-sans relative">

      {/* ─── MAP (FULL SCREEN) ────────────────────────────── */}
      <div className="flex-1 relative">
        <CouriersMap
          mapCenter={mapCenter}
          couriers={couriers.filter(c => c.active)}
          selectedCourierId={selectedCourierId}
          onSelectCourier={setSelectedCourierId}
          storeLocation={storeLocation}
        />

        {/* ─── MAP CONTROLS (floating) ─────────────────────── */}
        <div className="absolute top-4 left-4 z-[500] flex flex-col gap-2">
          {/* Connection Status */}
          <div className={cn(
            "flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border shadow-lg backdrop-blur-md",
            socketConnected 
              ? "bg-blue-500/10 border-blue-500/30 text-blue-400"
              : "bg-rose-500/10 border-rose-500/30 text-rose-400"
          )}>
            {socketConnected ? <Wifi size={14} /> : <WifiOff size={14} />}
            {socketConnected ? 'Tempo Real Ativo' : 'Sem Conexão'}
          </div>
        </div>

        {/* Centralization Buttons */}
        <div className="absolute top-4 right-4 z-[500] flex flex-col gap-2">
          <button onClick={centerOnStore} className="p-2.5 rounded-xl bg-background/90 backdrop-blur-md border border-border/40 shadow-lg hover:bg-background text-muted-foreground hover:text-foreground transition-all" title="Centralizar Empresa">
            <MapPin size={18} />
          </button>
          <button onClick={centerOnAll} className="p-2.5 rounded-xl bg-background/90 backdrop-blur-md border border-border/40 shadow-lg hover:bg-background text-muted-foreground hover:text-foreground transition-all" title="Ver Todos">
            <Users size={18} />
          </button>
          <button onClick={() => refreshCouriers(true)} className="p-2.5 rounded-xl bg-background/90 backdrop-blur-md border border-border/40 shadow-lg hover:bg-background text-muted-foreground hover:text-foreground transition-all" title="Atualizar">
            <RefreshCw size={18} />
          </button>
        </div>

        {/* Bottom stats bar */}
        <div className="absolute bottom-4 left-4 z-[500] flex items-center gap-3 bg-background/90 backdrop-blur-md border border-border/40 shadow-xl rounded-xl px-4 py-2.5 text-xs font-bold">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            <span>{onlineCouriers} disponível</span>
          </div>
          <div className="w-px h-4 bg-border" />
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
            <span>{deliveringCouriers} em rota</span>
          </div>
          <div className="w-px h-4 bg-border" />
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-zinc-600" />
            <span>{offlineCouriers} offline</span>
          </div>
        </div>

        {/* Toggle panel button */}
        <button
          onClick={() => setPanelCollapsed(!panelCollapsed)}
          className="absolute top-1/2 -translate-y-1/2 right-0 z-[500] p-1.5 bg-background/90 backdrop-blur-md border border-border/40 border-r-0 rounded-l-lg shadow-lg text-muted-foreground hover:text-foreground transition-all"
          style={{ right: panelCollapsed ? 0 : 380 }}
        >
          {panelCollapsed ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
        </button>
      </div>

      {/* ─── SIDE PANEL ───────────────────────────────────── */}
      <AnimatePresence>
        {!panelCollapsed && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 380, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="h-full bg-card border-l border-border/40 flex flex-col overflow-hidden shrink-0"
          >
            {/* Panel Header */}
            <div className="p-4 border-b border-border/40 shrink-0">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="font-bold text-base tracking-tight">Entregadores</h2>
                  <p className="text-[11px] text-muted-foreground">{totalCouriers} cadastrado{totalCouriers !== 1 ? 's' : ''}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => copyLink('')} className="bg-muted hover:bg-muted/80 text-foreground border border-border/60 px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all active:scale-[0.97]">
                    {copiedToken === 'general' ? <CheckCircle2 size={14} className="text-emerald-500" /> : <Copy size={14} />}
                    <span>{copiedToken === 'general' ? 'Copiado!' : 'Link'}</span>
                  </button>
                  <button onClick={openNewModal} className="bg-primary hover:bg-primary/90 text-primary-foreground px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all active:scale-[0.97] shadow-md">
                    <Plus size={14} strokeWidth={2.5} /> Novo
                  </button>
                </div>
              </div>

              {/* Search */}
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
                <input
                  type="text"
                  name="courier-search"
                  placeholder="Buscar nome, telefone ou placa..."
                  autoComplete="off"
                  spellCheck="false"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-muted/30 border border-border/50 rounded-lg focus:ring-2 focus:ring-primary/30 focus:border-primary/40 outline-none transition-all"
                />
              </div>

              {/* Status Filter */}
              <div className="flex gap-1.5">
                {[
                  { key: 'ALL', label: 'Todos', count: totalCouriers },
                  { key: 'AVAILABLE', label: 'Disponível', count: onlineCouriers },
                  { key: 'DELIVERING', label: 'Em Rota', count: deliveringCouriers },
                  { key: 'OFFLINE', label: 'Offline', count: offlineCouriers },
                ].map(f => (
                  <button
                    key={f.key}
                    onClick={() => setStatusFilter(f.key)}
                    className={cn(
                      "flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all border",
                      statusFilter === f.key
                        ? "bg-primary/10 border-primary/30 text-primary"
                        : "bg-transparent border-border/30 text-muted-foreground hover:bg-muted/30"
                    )}
                  >
                    {f.label} ({f.count})
                  </button>
                ))}
              </div>
            </div>

            {/* Courier List */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {loading ? (
                <div className="flex items-center justify-center h-32">
                  <Loader2 className="animate-spin text-muted-foreground" size={24} />
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-32 text-center">
                  <Users size={28} className="text-muted-foreground/30 mb-2" />
                  <p className="text-xs text-muted-foreground">{searchQuery ? 'Nenhum resultado' : 'Nenhum entregador'}</p>
                </div>
              ) : filtered.map(courier => {
                const st = statusConfig[courier.status] || statusConfig.OFFLINE;
                const veh = vehicleConfig[courier.vehicle] || vehicleConfig.MOTO;
                const isSelected = selectedCourierId === courier.id;
                const speedKmh = courier.speed ? Math.round((courier.speed * 3.6)) : 0;

                return (
                  <motion.div
                    key={courier.id}
                    layout
                    onClick={() => centerOnCourier(courier)}
                    className={cn(
                      "p-4 rounded-2xl border cursor-pointer transition-all hover:border-primary/30 group bg-card",
                      isSelected ? "border-primary/50 shadow-[0_0_15px_rgba(0,104,255,0.1)]" : "border-border/30",
                      !courier.active && "opacity-60"
                    )}
                  >
                    {/* Header Row */}
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          {courier.photoUrl ? (
                            <img src={courier.photoUrl} alt={courier.name} className="w-10 h-10 rounded-full object-cover border-2 border-zinc-800" />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-blue-500/10 border-2 border-blue-500/20 flex items-center justify-center">
                              <span className="font-black text-blue-500">{courier.name.charAt(0).toUpperCase()}</span>
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-sm text-foreground flex items-center gap-2">
                            {courier.name}
                            {courier.login && <span className="text-[10px] font-mono font-medium text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded-md">@{courier.login}</span>}
                          </p>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                            <span className="flex items-center gap-1"><Phone size={12} /> {courier.phone}</span>
                            {courier.licensePlate && <span className="flex items-center gap-1"><Tag size={12} /> {courier.licensePlate}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0">
                        <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border", st.bg, st.color)}>
                          <span className={cn("w-1.5 h-1.5 rounded-full", st.dot, courier.status !== 'OFFLINE' && 'animate-pulse')} />
                          {st.label}
                        </span>
                      </div>
                    </div>

                    {/* Time row */}
                    {courier.status !== 'OFFLINE' && courier.lastUpdate && (
                      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mb-4 bg-muted/20 px-2 py-1 rounded-md w-fit">
                        <Clock size={12} className="text-zinc-500" />
                        Atualizado {fmtTime(courier.lastUpdate)}
                      </div>
                    )}

                    {/* Actions Footer */}
                    <div className={cn(
                      "grid grid-cols-3 gap-2 pt-3 border-t border-border/40 transition-all",
                      isSelected ? "opacity-100" : "opacity-40 group-hover:opacity-100"
                    )}>
                      <button onClick={(e) => { e.stopPropagation(); openEditModal(courier); }} className="flex items-center justify-center gap-2 py-2 rounded-lg bg-muted/30 hover:bg-primary/10 hover:text-primary text-muted-foreground transition-all text-xs font-semibold" title="Editar">
                        <Edit size={14} /> Editar
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); handleToggleActive(courier); }} className="flex items-center justify-center gap-2 py-2 rounded-lg bg-muted/30 hover:bg-muted transition-all text-xs font-semibold" title={courier.active ? 'Desativar' : 'Ativar'}>
                        <div className={cn("w-8 h-4 rounded-full relative transition-colors duration-300 shrink-0", courier.active ? "bg-blue-600" : "bg-zinc-700")}>
                          <div className={cn("w-3 h-3 bg-white rounded-full absolute top-0.5 transition-all duration-300 shadow-sm", courier.active ? "left-[18px]" : "left-[2px]")} />
                        </div>
                        <span className={courier.active ? "text-blue-500" : "text-zinc-500"}>{courier.active ? 'Ativo' : 'Inativo'}</span>
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); setDeleteTarget(courier); }} className="flex items-center justify-center gap-2 py-2 rounded-lg bg-rose-500/5 hover:bg-rose-500/15 text-rose-500/70 hover:text-rose-500 transition-all text-xs font-semibold" title="Excluir">
                        <Trash2 size={14} /> Excluir
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── MODAL: CADASTRO/EDIÇÃO ─────────────────────── */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[600] flex items-center justify-center p-4"
            onClick={closeModal}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="bg-card w-full max-w-lg rounded-2xl shadow-2xl border border-border/40 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-border/40 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-lg">{editingCourier ? 'Editar Entregador' : 'Novo Entregador'}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {editingCourier ? 'Atualize os dados do entregador' : 'Cadastre um novo membro da frota'}
                  </p>
                </div>
                <button onClick={closeModal} className="p-2 hover:bg-muted rounded-full transition-colors"><X size={18} /></button>
              </div>
              {errorMsg && <p className="text-xs text-rose-500 font-medium px-6 py-2 bg-rose-500/10">{errorMsg}</p>}
              <div className="px-6 pb-6 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 140px)' }}>
                <form onSubmit={handleSave} className="space-y-5 pt-4">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground mb-1.5 block flex items-center gap-1.5"><User size={12}/> Nome Completo</label>
                    <input required type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                      className="w-full p-3 rounded-lg bg-muted/30 border border-border/60 focus:ring-2 focus:ring-primary/40 focus:border-primary/40 outline-none transition-all text-sm"
                      placeholder="Ex: João da Silva" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground mb-1.5 block flex items-center gap-1.5"><Phone size={12}/> Telefone / WhatsApp</label>
                    <input required type="text" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full p-3 rounded-lg bg-muted/30 border border-border/60 focus:ring-2 focus:ring-primary/40 focus:border-primary/40 outline-none transition-all text-sm"
                      placeholder="(00) 90000-0000" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground mb-1.5 block flex items-center gap-1.5"><Navigation size={12}/> Placa do Veículo</label>
                    <input type="text" value={formData.licensePlate} onChange={e => setFormData({ ...formData, licensePlate: e.target.value.toUpperCase() })}
                      className="w-full p-3 rounded-lg bg-muted/30 border border-border/60 focus:ring-2 focus:ring-primary/40 focus:border-primary/40 outline-none transition-all text-sm"
                      placeholder="ABC-1234 (opcional)" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground mb-1.5 block flex items-center gap-1.5"><User size={12}/> Usuário (Login)</label>
                      <input type="text" value={formData.login} onChange={e => setFormData({ ...formData, login: e.target.value })}
                        autoComplete="off"
                        className="w-full p-3 rounded-lg bg-muted/30 border border-border/60 focus:ring-2 focus:ring-primary/40 focus:border-primary/40 outline-none transition-all text-sm"
                        placeholder="Ex: joao.entregas" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground mb-1.5 block flex items-center gap-1.5"><Navigation size={12}/> Senha de Acesso</label>
                      <input type="password" value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })}
                        autoComplete="new-password"
                        className="w-full p-3 rounded-lg bg-muted/30 border border-border/60 focus:ring-2 focus:ring-primary/40 focus:border-primary/40 outline-none transition-all text-sm"
                        placeholder={editingCourier ? "Senha atual mantida" : "Senha de acesso"} />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground mb-2 block flex items-center gap-1.5"><Bike size={12}/> Tipo de Veículo</label>
                    <div className="grid grid-cols-3 gap-3">
                      {Object.entries(vehicleConfig).map(([key, v]) => (
                        <button key={key} type="button" onClick={() => setFormData({ ...formData, vehicle: key })}
                          className={cn("flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all text-sm font-medium",
                            formData.vehicle === key ? "border-primary bg-primary/5 text-foreground shadow-sm" : "border-border/40 text-muted-foreground hover:border-border hover:bg-muted/20"
                          )}>
                          <v.Icon size={22} className={formData.vehicle === key ? 'text-primary' : v.color} />
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-3 pt-3">
                    <button type="button" onClick={closeModal} className="flex-1 py-3 rounded-lg font-semibold text-muted-foreground hover:bg-muted/50 transition-colors border border-border/40 text-sm">Cancelar</button>
                    <button type="submit" disabled={isSaving}
                      className="flex-1 py-3 rounded-lg font-bold bg-primary text-primary-foreground hover:bg-primary/90 transition-all active:scale-[0.98] shadow-md shadow-primary/20 text-sm flex items-center justify-center gap-2">
                      {isSaving ? <><Loader2 size={16} className="animate-spin" /> Salvando...</> : editingCourier ? 'Atualizar' : 'Cadastrar'}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── MODAL: DELETE CONFIRM ──────────────────────── */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[600] flex items-center justify-center p-4"
            onClick={() => {
              if (!isDeleting) {
                setDeleteTarget(null);
                setDeletePassword("");
                setDeleteError("");
              }
            }}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }}
              className="bg-card w-full max-w-sm rounded-2xl shadow-2xl border border-border/40 p-6 text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto w-14 h-14 bg-rose-500/10 rounded-full flex items-center justify-center mb-4">
                <Trash2 size={24} className="text-rose-500" />
              </div>
              <h3 className="font-bold text-lg mb-1">Excluir Entregador</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Tem certeza que deseja excluir <strong>{deleteTarget.name}</strong>? Esta ação não pode ser desfeita.
              </p>
              
              <div className="mb-6 text-left">
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Confirme sua senha de gerente</label>
                <input 
                  type="password"
                  name="manager-delete-password"
                  autoComplete="new-password"
                  placeholder="Sua senha..."
                  value={deletePassword}
                  onChange={(e) => {
                    setDeletePassword(e.target.value);
                    if (deleteError) setDeleteError("");
                  }}
                  className={cn(
                    "w-full bg-background border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary transition-all",
                    deleteError ? "border-rose-500 focus:border-rose-500" : "border-border/50"
                  )}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && deletePassword) handleDelete();
                  }}
                />
                {deleteError && <p className="text-xs text-rose-500 font-medium mt-1.5">{deleteError}</p>}
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => {
                    setDeleteTarget(null);
                    setDeletePassword("");
                    setDeleteError("");
                  }}
                  disabled={isDeleting}
                  className="flex-1 py-2.5 rounded-lg font-semibold text-muted-foreground hover:bg-muted/50 transition-colors border border-border/40 text-sm disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleDelete}
                  disabled={!deletePassword || isDeleting}
                  className="flex-1 py-2.5 rounded-lg font-bold bg-rose-500 text-white hover:bg-rose-600 transition-all text-sm disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isDeleting ? <Loader2 size={16} className="animate-spin" /> : 'Excluir'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
