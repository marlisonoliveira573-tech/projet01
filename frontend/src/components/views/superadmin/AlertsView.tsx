"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Bell, Plus, Trash2, Info, AlertTriangle, ShieldAlert, Edit2 } from "lucide-react";
import { getSystemAlerts, createSystemAlert, deleteSystemAlert, updateSystemAlert } from "@/app/actions";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export default function AlertsView() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({ title: '', message: '', type: 'INFO' });
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  useEffect(() => {
    loadAlerts();
  }, []);

  const loadAlerts = async () => {
    const res = await getSystemAlerts();
    if (res.success) setAlerts(res.data);
    setLoading(false);
  };

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.message) return;
    
    if (editingId) {
      await updateSystemAlert(editingId, formData);
    } else {
      await createSystemAlert(formData);
    }
    
    setFormData({ title: '', message: '', type: 'INFO' });
    setEditingId(null);
    setShowForm(false);
    loadAlerts();
  };

  const handleEdit = (alert: any) => {
    setFormData({ title: alert.title, message: alert.message, type: alert.type });
    setEditingId(alert.id);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    setDeleteConfirm(id);
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    await deleteSystemAlert(deleteConfirm);
    setDeleteConfirm(null);
    loadAlerts();
  };

  const getIcon = (type: string) => {
    if(type === 'WARNING') return <AlertTriangle className="text-zinc-400" size={20} />;
    if(type === 'MAINTENANCE') return <ShieldAlert className="text-zinc-500" size={20} />;
    return <Info className="text-zinc-300" size={20} />;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-100">Comunicados Globais</h2>
          <p className="text-sm text-zinc-500">Gerencie os avisos que aparecem no painel de todos os restaurantes.</p>
        </div>
        <button 
          onClick={() => {
            if (showForm) {
              setShowForm(false);
              setEditingId(null);
              setFormData({ title: '', message: '', type: 'INFO' });
            } else {
              setShowForm(true);
            }
          }}
          className="flex items-center gap-2 px-4 py-2 bg-zinc-100 text-zinc-950 rounded-md text-sm font-semibold hover:bg-white transition-colors active:scale-95"
        >
          {showForm ? 'Cancelar' : <><Plus size={16} strokeWidth={1.5} /> Novo Aviso</>}
        </button>
      </div>

      {showForm && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="p-6 bg-[#0c0c0e] border border-zinc-800 rounded-lg">
          <form onSubmit={handleCreateOrUpdate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-400">Título do Aviso</label>
                <input 
                  type="text" 
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  placeholder="Ex: Nova funcionalidade!"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2 text-sm focus:border-zinc-500 focus:outline-none transition-colors"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-400">Tipo</label>
                <select 
                  value={formData.type}
                  onChange={(e) => setFormData({...formData, type: e.target.value})}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2 text-sm focus:border-zinc-500 focus:outline-none transition-colors"
                >
                  <option value="INFO">Informativo</option>
                  <option value="WARNING">Aviso</option>
                  <option value="MAINTENANCE">Manutenção</option>
                </select>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-400">Mensagem</label>
                <textarea 
                required
                value={formData.message}
                onChange={(e) => setFormData({...formData, message: e.target.value})}
                placeholder="Detalhes do aviso para os lojistas... (Você pode quebrar linhas, criar parágrafos e tópicos com '- ')"
                rows={5}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2 text-sm focus:border-zinc-500 focus:outline-none transition-colors resize-none font-mono whitespace-pre-wrap"
              />
            </div>
            <div className="flex justify-end">
              <button type="submit" className="px-5 py-2 bg-zinc-100 hover:bg-white text-zinc-950 rounded-md text-sm font-semibold transition-colors active:scale-95">
                {editingId ? 'Salvar Alterações' : 'Publicar Aviso'}
              </button>
            </div>
          </form>
        </motion.div>
      )}

      {loading ? (
        <div className="text-center py-10 text-zinc-500 text-sm">Carregando avisos...</div>
      ) : alerts.length === 0 ? (
        <div className="text-center py-12 bg-[#0c0c0e] border border-zinc-800 rounded-lg">
          <Bell className="mx-auto text-zinc-700 mb-3" size={32} strokeWidth={1.5} />
          <h3 className="text-zinc-300 font-medium">Nenhum aviso ativo</h3>
          <p className="text-sm text-zinc-500 mt-1">Os avisos criados aparecerão aqui e no painel dos gestores.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {alerts.map((alert) => (
            <div key={alert.id} className="flex items-start gap-4 p-5 bg-[#0c0c0e] border border-zinc-800 rounded-lg relative group">
              <div className="p-2 bg-zinc-950 rounded-md shrink-0 border border-zinc-800">
                {getIcon(alert.type)}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-semibold text-zinc-200">{alert.title}</h4>
                <p className="text-[13px] text-zinc-400 mt-1 whitespace-pre-wrap leading-relaxed">{alert.message}</p>
                <div className="text-[11px] text-zinc-600 mt-3 font-medium uppercase tracking-wider">
                  Publicado em: {new Date(alert.createdAt).toLocaleString('pt-BR')}
                </div>
              </div>
              <div className="opacity-0 group-hover:opacity-100 flex items-center gap-2 absolute top-4 right-4 transition-all">
                <button 
                  onClick={() => handleEdit(alert)}
                  className="p-1.5 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 rounded-md transition-all"
                  title="Editar"
                >
                  <Edit2 size={16} strokeWidth={1.5} />
                </button>
                <button 
                  onClick={() => handleDelete(alert.id)}
                  className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-all"
                  title="Excluir"
                >
                  <Trash2 size={16} strokeWidth={1.5} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      
      {deleteConfirm && (
        <ConfirmModal
          title="Excluir Alerta"
          isOpen={!!deleteConfirm}
          message="Deseja excluir este alerta? Ele sumirá do painel de todos os restaurantes vinculados. Esta ação não pode ser desfeita."
          onConfirm={confirmDelete}
          onCancel={() => setDeleteConfirm(null)}
          confirmText="Excluir"
        />
      )}
    </div>
  );
}
