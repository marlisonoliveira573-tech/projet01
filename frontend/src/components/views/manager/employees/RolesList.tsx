import { useState, useEffect } from "react";
import { Plus, Edit, Trash, Shield, Save, X } from "lucide-react";
import { useSession } from "@/contexts/SessionContext";
import { getRoles, upsertRole, deleteRole } from "@/app/employee-actions";
import { PERMISSIONS, PERMISSIONS_MAP } from "@/lib/permissions";

export default function RolesList() {
  const { user } = useSession();
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingRole, setEditingRole] = useState<any>(null);

  // Form State
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [suggestedSalary, setSuggestedSalary] = useState("");
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);

  const fetchRoles = async () => {
    if (!user?.tenantId) return;
    setLoading(true);
    const res = await getRoles(user.tenantId, user.id);
    if (res.success && res.data) {
      setRoles(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRoles();
  }, [user?.tenantId]);

  const handleDelete = async (id: string) => {
    if (confirm("Tem certeza que deseja excluir este cargo? Todos os usuários com este cargo perderão as permissões associadas.")) {
      const res = await deleteRole(id, user!.tenantId, user!.id);
      if (res.success) {
        setRoles(roles.filter(r => r.id !== id));
      } else {
        alert("Erro ao excluir: " + res.error);
      }
    }
  };

  const handleEdit = (role: any) => {
    setEditingRole(role);
    setName(role.name);
    setDescription(role.description || "");
    setSuggestedSalary(role.suggestedSalary ? role.suggestedSalary.toString() : "");
    try {
      setSelectedPerms(JSON.parse(role.permissions));
    } catch {
      setSelectedPerms([]);
    }
    setShowModal(true);
  };

  const handleCreate = () => {
    setEditingRole(null);
    setName("");
    setDescription("");
    setSuggestedSalary("");
    setSelectedPerms([]);
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!name) return alert("Nome é obrigatório.");
    const res = await upsertRole(user!.tenantId, user!.id, editingRole?.id || null, {
      name,
      description,
      suggestedSalary: suggestedSalary ? parseFloat(suggestedSalary) : undefined,
      permissions: selectedPerms
    });
    if (res.success) {
      setShowModal(false);
      fetchRoles();
    } else {
      alert("Erro ao salvar cargo: " + res.error);
    }
  };

  const togglePermission = (perm: string) => {
    if (selectedPerms.includes(perm)) {
      setSelectedPerms(selectedPerms.filter(p => p !== perm));
    } else {
      setSelectedPerms([...selectedPerms, perm]);
    }
  };

  const allPerms = Object.keys(PERMISSIONS);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">Cargos e Permissões</h2>
          <p className="text-zinc-400 text-sm">Gerencie os cargos e acessos disponíveis no sistema.</p>
        </div>
        {(user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN' || user?.permissions?.includes('MANAGE_ROLES')) && (
          <button 
            onClick={handleCreate}
            className="flex items-center gap-2 px-4 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 transition-colors text-white text-sm font-bold shadow-lg shadow-blue-500/20 w-fit"
          >
            <Plus size={16} />
            Novo Cargo
          </button>
        )}
      </div>

      {/* Tabela de Cargos */}
      <div className="bg-zinc-900/50 rounded-2xl border border-white/5 overflow-hidden mt-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 text-xs uppercase text-zinc-500 font-bold bg-zinc-950/50">
                <th className="p-4 pl-6">Cargo</th>
                <th className="p-4">Permissões</th>
                <th className="p-4">Base Salarial</th>
                <th className="p-4 text-right pr-6">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-zinc-500 text-sm">Carregando cargos...</td>
                </tr>
              ) : roles.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-zinc-500 text-sm">Nenhum cargo customizado cadastrado.</td>
                </tr>
              ) : (
                roles.map(role => {
                  let permsCount = 0;
                  try { permsCount = JSON.parse(role.permissions).length; } catch {}
                  return (
                    <tr key={role.id} className="hover:bg-white/[0.02] transition-colors group">
                      <td className="p-4 pl-6">
                        <div>
                          <p className="font-semibold text-sm">{role.name}</p>
                          <p className="text-xs text-zinc-500 line-clamp-1">{role.description || "Sem descrição"}</p>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-md bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs font-medium">
                          {permsCount} liberadas
                        </span>
                      </td>
                      <td className="p-4 text-sm text-zinc-300">
                        {role.suggestedSalary ? `R$ ${role.suggestedSalary.toFixed(2)}` : 'N/A'}
                      </td>
                      <td className="p-4 pr-6 text-right">
                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          {(user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN' || user?.permissions?.includes('MANAGE_ROLES')) && (
                            <>
                              <button onClick={() => handleEdit(role)} className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors" title="Editar">
                                <Edit size={16} />
                              </button>
                              <button onClick={() => handleDelete(role.id)} className="p-2 text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors" title="Excluir">
                                <Trash size={16} />
                              </button>
                            </>
                          )}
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

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl w-full max-w-3xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <div>
                <h3 className="text-xl font-bold">{editingRole ? 'Editar Cargo' : 'Novo Cargo'}</h3>
                <p className="text-sm text-zinc-400">Configure os acessos deste perfil.</p>
              </div>
              <button onClick={() => setShowModal(false)} className="p-2 hover:bg-zinc-900 rounded-xl transition-colors"><X size={20} /></button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs uppercase text-zinc-500 font-bold">Nome do Cargo</label>
                  <input type="text" value={name} onChange={e => setName(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none" placeholder="Ex: Gerente de Salão" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs uppercase text-zinc-500 font-bold">Salário Base Sugerido (Opcional)</label>
                  <input type="number" step="0.01" value={suggestedSalary} onChange={e => setSuggestedSalary(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none" placeholder="0.00" />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-xs uppercase text-zinc-500 font-bold">Descrição</label>
                  <input type="text" value={description} onChange={e => setDescription(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-blue-500 outline-none" placeholder="Breve descrição da função..." />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-bold">Permissões de Acesso</h4>
                  <button onClick={() => setSelectedPerms(selectedPerms.length === allPerms.length ? [] : allPerms)} className="text-xs text-blue-500 font-bold hover:underline">
                    {selectedPerms.length === allPerms.length ? 'Desmarcar Tudo' : 'Marcar Tudo'}
                  </button>
                </div>
                
                <div className="space-y-6 max-h-96 overflow-y-auto pr-2 custom-scrollbar">
                  {Object.entries(
                    allPerms.reduce((acc, perm) => {
                      const category = PERMISSIONS_MAP[perm as keyof typeof PERMISSIONS]?.category || 'Outros';
                      if (!acc[category]) acc[category] = [];
                      acc[category].push(perm);
                      return acc;
                    }, {} as Record<string, string[]>)
                  ).map(([category, categoryPerms]) => (
                    <div key={category} className="space-y-3">
                      <h5 className="text-xs font-bold uppercase text-zinc-500 border-b border-white/5 pb-2">{category}</h5>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {categoryPerms.map(perm => (
                          <label key={perm} className="flex items-center gap-3 p-3 rounded-xl border border-white/5 hover:border-white/10 hover:bg-white/[0.02] cursor-pointer transition-colors">
                            <input 
                              type="checkbox" 
                              checked={selectedPerms.includes(perm)}
                              onChange={() => togglePermission(perm)}
                              className="w-4 h-4 accent-blue-600 rounded"
                            />
                            <span className="text-sm font-medium text-zinc-300 truncate">
                              {PERMISSIONS_MAP[perm as keyof typeof PERMISSIONS]?.label || perm}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-white/10 flex justify-end gap-3 bg-zinc-950 rounded-b-2xl">
              <button onClick={() => setShowModal(false)} className="px-6 py-3 font-bold text-sm rounded-xl hover:bg-zinc-900 transition-colors">Cancelar</button>
              <button onClick={handleSave} className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-blue-500/20 transition-colors">
                <Save size={16} /> Salvar Cargo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
