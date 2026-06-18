"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Search, Pencil, Trash2, CheckCircle2, AlertTriangle, XCircle, Eye, EyeOff, X, Building2, User, Mail, Phone, Lock } from "lucide-react";
import { getTenants, createTenant, updateTenant, deleteTenant } from "@/app/actions";
import { cn } from "@/lib/utils";

interface Tenant {
  id: string;
  name: string;
  ownerName: string;
  email: string;
  phone?: string;
  status: string;
  plan: string;
  createdAt: string;
  lastLoginAt?: string;
  _count?: { orders: number; products: number };
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  ACTIVE:    { label: "Ativa",     color: "text-zinc-300 border-zinc-500/30 bg-zinc-500/10", icon: CheckCircle2 },
  SUSPENDED: { label: "Suspensa",  color: "text-zinc-400 border-zinc-600/30 bg-zinc-600/10",   icon: AlertTriangle },
  INACTIVE:  { label: "Inativa",   color: "text-zinc-500 border-zinc-700 bg-zinc-800/30",          icon: XCircle },
};

interface FormData {
  name: string; ownerName: string; email: string; password: string; phone: string; status: string; plan: string;
}
const EMPTY_FORM: FormData = { name: "", ownerName: "", email: "", password: "", phone: "", status: "ACTIVE", plan: "BASIC" };

export default function AccountsView() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<Tenant | null>(null);

  const loadTenants = useCallback(async () => {
    setLoading(true);
    const res = await getTenants();
    if (res.success) setTenants(res.data);
    setLoading(false);
  }, []);

  useEffect(() => { loadTenants(); }, [loadTenants]);

  const openCreate = () => { setEditingTenant(null); setForm(EMPTY_FORM); setFormError(""); setShowModal(true); };
  const openEdit = (t: Tenant) => { setEditingTenant(t); setForm({ name: t.name, ownerName: t.ownerName, email: t.email, password: "", phone: t.phone ?? "", status: t.status, plan: t.plan }); setFormError(""); setShowModal(true); };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      if (editingTenant) {
        const updates: any = { name: form.name, ownerName: form.ownerName, email: form.email, phone: form.phone, status: form.status, plan: form.plan };
        if (form.password.trim()) updates.password = form.password;
        const res = await updateTenant(editingTenant.id, updates);
        if (!res.success) { setFormError(res.error); setSaving(false); return; }
      } else {
        const res = await createTenant({ name: form.name, ownerName: form.ownerName, email: form.email, password: form.password, phone: form.phone });
        if (!res.success) { setFormError(res.error); setSaving(false); return; }
      }
      setShowModal(false);
      loadTenants();
    } catch (e) {
      setFormError("Erro inesperado. Tente novamente.");
    }
    setSaving(false);
  };

  const handleDelete = async (t: Tenant) => {
    await deleteTenant(t.id);
    setConfirmDelete(null);
    loadTenants();
  };

  const handleStatusToggle = async (t: Tenant) => {
    const next = t.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    await updateTenant(t.id, { status: next });
    loadTenants();
  };

  const filtered = tenants.filter(t =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.email.toLowerCase().includes(search.toLowerCase()) ||
    t.ownerName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight">Gerenciamento de Contas</h1>
          <p className="text-sm text-zinc-500 mt-0.5">{tenants.length} estabelecimento(s) cadastrado(s)</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 bg-zinc-100 text-zinc-950 px-4 py-2 rounded-md font-semibold text-sm hover:bg-white transition-colors active:scale-95">
          <Plus size={16} strokeWidth={1.5} />
          Nova Conta
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-600" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por nome, e-mail ou responsável..."
          className="w-full bg-[#0c0c0e] border border-zinc-800 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white outline-none focus:border-zinc-500 transition-colors placeholder:text-zinc-600" />
      </div>

      {/* Table */}
      <div className="bg-[#0c0c0e] border border-zinc-800 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 flex justify-center">
            <div className="w-6 h-6 border-2 border-zinc-700 border-t-zinc-400 rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 size={32} className="text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500 font-medium text-sm">Nenhuma conta encontrada.</p>
            <button onClick={openCreate} className="mt-4 text-zinc-400 hover:text-zinc-300 text-sm font-bold transition-colors">Criar primeira conta →</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-zinc-800">
                  {["Estabelecimento", "Responsável", "E-mail", "Status", "Pedidos", "Ações"].map(h => (
                    <th key={h} className="text-left px-5 py-3 text-[11px] font-bold text-zinc-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {filtered.map(t => {
                  const s = STATUS_CONFIG[t.status] ?? STATUS_CONFIG.INACTIVE;
                  const SIcon = s.icon;
                  return (
                    <tr key={t.id} className="hover:bg-zinc-800/30 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div>
                            <p className="font-semibold text-white text-[13px]">{t.name}</p>
                            <p className="text-[11px] text-zinc-600">{t.plan}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-[13px] text-zinc-300 whitespace-nowrap">{t.ownerName}</td>
                      <td className="px-5 py-3.5 text-[13px] text-zinc-400 whitespace-nowrap">{t.email}</td>
                      <td className="px-5 py-3.5">
                        <span className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap border", s.color)}>
                          <SIcon size={11} strokeWidth={2} />
                          {s.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-[13px] text-zinc-400">{t._count?.orders ?? 0}</td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1">
                          <button onClick={() => openEdit(t)} title="Editar" className="p-1.5 text-zinc-600 hover:text-zinc-300 hover:bg-zinc-800 rounded-lg transition-all">
                            <Pencil size={13} />
                          </button>
                          <button onClick={() => handleStatusToggle(t)} title={t.status === 'ACTIVE' ? 'Suspender' : 'Ativar'}
                            className={cn("p-1.5 rounded-lg transition-all", t.status === 'ACTIVE' ? "text-zinc-600 hover:text-zinc-400 hover:bg-zinc-500/10" : "text-zinc-600 hover:text-zinc-300 hover:bg-zinc-500/10")}>
                            {t.status === 'ACTIVE' ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
                          </button>
                          <button onClick={() => setConfirmDelete(t)} title="Excluir" className="p-1.5 text-zinc-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <AnimatePresence>
        {showModal && (
          <>
            <motion.div key="modal-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 z-50 backdrop-blur-sm" onClick={() => setShowModal(false)} />
            <motion.div key="modal" initial={{ opacity: 0, scale: 0.98, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98, y: 10 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[95%] max-w-md bg-[#0c0c0e] border border-zinc-800 rounded-lg shadow-2xl z-50 p-6 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-semibold text-white text-[15px]">{editingTenant ? "Editar Conta" : "Nova Conta"}</h2>
                <button onClick={() => setShowModal(false)} className="text-zinc-500 hover:text-white transition-colors"><X size={18} /></button>
              </div>
              <form onSubmit={handleSave} className="space-y-4">
                {[
                  { label: "Nome do Estabelecimento", key: "name", type: "text", icon: Building2, placeholder: "Ex: Restaurante do João" },
                  { label: "Nome do Responsável", key: "ownerName", type: "text", icon: User, placeholder: "Ex: João Silva" },
                  { label: "E-mail de Acesso", key: "email", type: "email", icon: Mail, placeholder: "joao@restaurante.com" },
                  { label: "Telefone", key: "phone", type: "tel", icon: Phone, placeholder: "(92) 99999-9999", required: false },
                ].map(field => {
                  const Icon = field.icon;
                  return (
                    <div key={field.key}>
                      <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5 block">{field.label}</label>
                      <div className="relative">
                        <Icon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" />
                        <input type={field.type} value={(form as any)[field.key]} onChange={e => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                          placeholder={field.placeholder} required={field.required !== false}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-md pl-9 pr-4 py-2 text-sm text-white outline-none focus:border-zinc-500 transition-colors placeholder:text-zinc-600" />
                      </div>
                    </div>
                  );
                })}
                <div>
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5 block">
                    {editingTenant ? "Nova Senha (deixe em branco para manter)" : "Senha de Acesso"}
                  </label>
                  <div className="relative">
                    <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" />
                    <input type={showPassword ? "text" : "password"} value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                      placeholder="Mínimo 6 caracteres" required={!editingTenant}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-md pl-9 pr-10 py-2 text-sm text-white outline-none focus:border-zinc-500 transition-colors placeholder:text-zinc-600" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-400">
                      {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
                {editingTenant && (
                  <div>
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5 block">Status da Conta</label>
                    <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2 text-sm text-white outline-none focus:border-zinc-500 transition-colors">
                      <option value="ACTIVE">Ativa</option>
                      <option value="SUSPENDED">Suspensa</option>
                      <option value="INACTIVE">Inativa</option>
                    </select>
                  </div>
                )}
                {formError && <p className="text-red-400 text-xs font-bold text-center bg-red-500/10 p-2 rounded-lg border border-red-500/20">{formError}</p>}
                <button type="submit" disabled={saving}
                  className="w-full bg-zinc-100 text-zinc-950 py-2.5 rounded-md text-sm font-semibold hover:bg-white transition-colors active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 mt-4">
                  {saving ? <div className="w-4 h-4 border-2 border-zinc-950/30 border-t-zinc-950 rounded-full animate-spin" /> : null}
                  {saving ? "Salvando..." : editingTenant ? "Salvar Alterações" : "Criar Conta"}
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Confirm Delete */}
      <AnimatePresence>
        {confirmDelete && (
          <>
            <motion.div key="del-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 z-50" onClick={() => setConfirmDelete(null)} />
            <motion.div key="del-modal" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-sm bg-zinc-900 border border-zinc-700 rounded-2xl shadow-2xl z-50 p-6">
              <div className="text-center">
                <div className="w-12 h-12 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Trash2 size={20} className="text-red-400" />
                </div>
                <h3 className="font-black text-white text-[16px] mb-1">Excluir Conta</h3>
                <p className="text-zinc-400 text-sm mb-1">Tem certeza que deseja excluir</p>
                <p className="text-white font-bold text-sm mb-4">"{confirmDelete.name}"?</p>
                <p className="text-red-400 text-xs mb-5 bg-red-500/10 p-2 rounded-lg border border-red-500/20">
                  ⚠️ Todos os dados desta conta serão perdidos permanentemente.
                </p>
                <div className="flex gap-3">
                  <button onClick={() => setConfirmDelete(null)} className="flex-1 py-2.5 bg-zinc-800 border border-zinc-700 text-white rounded-xl text-sm font-bold hover:bg-zinc-700 transition-colors">Cancelar</button>
                  <button onClick={() => handleDelete(confirmDelete)} className="flex-1 py-2.5 bg-red-600 text-white rounded-xl text-sm font-bold hover:bg-red-700 transition-colors">Excluir</button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
