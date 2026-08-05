import { useState, useEffect } from "react";
import { Plus, Search, Filter, Edit, ShieldOff, Eye, RefreshCw, Trash } from "lucide-react";
import EmployeeForm from "./EmployeeForm";
import { useSession } from "@/contexts/SessionContext";
import { getEmployees, deleteEmployee } from "@/app/employee-actions";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export default function EmployeesList() {
  const { user } = useSession();
  const [showForm, setShowForm] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [employeeToDelete, setEmployeeToDelete] = useState<string | null>(null);

  const fetchEmployees = async () => {
    if (!user?.tenantId) return;
    setLoading(true);
    const res = await getEmployees(user.tenantId, user.id);
    if (res.success && res.data) {
      setEmployees(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchEmployees();
  }, [user?.tenantId]);

  const handleDelete = async () => {
    if (!employeeToDelete) return;
    const res = await deleteEmployee(employeeToDelete, user!.tenantId, user!.id);
    if (res.success) {
      setEmployees(employees.filter(e => e.id !== employeeToDelete));
    } else {
      alert("Erro ao excluir: " + res.error); // We'll keep alert for now unless a toast is available, but the main issue was confirm
    }
    setEmployeeToDelete(null);
  };

  const handleEdit = (employee: any) => {
    setEditingEmployee(employee);
    setShowForm(true);
  };

  if (showForm) {
    return <EmployeeForm 
      onBack={() => { setShowForm(false); setEditingEmployee(null); fetchEmployees(); }} 
      initialData={editingEmployee}
    />;
  }

  const filteredEmployees = employees.filter(e => {
    // Donos/Gerentes master veem tudo sem restrições
    if (user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN') {
      return e.name?.toLowerCase().includes(search.toLowerCase()) || 
             e.email?.toLowerCase().includes(search.toLowerCase());
    }

    // Para colaboradores comuns:
    // 1. Esconde o próprio usuário
    if (e.email === user?.email) return false;
    
    // 2. Esconde os donos/gerentes master
    if (e.role === 'MANAGER' || e.role === 'SUPER_ADMIN') return false;

    // Filtro de pesquisa para colaboradores
    return e.name?.toLowerCase().includes(search.toLowerCase()) || 
           e.email?.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex bg-zinc-900/50 border border-white/5 rounded-xl px-4 py-3 flex-1 max-w-md items-center gap-2">
          <Search size={16} className="text-zinc-500" />
          <input 
            type="text" 
            placeholder="Pesquisar colaborador..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent border-none outline-none text-sm w-full placeholder:text-zinc-600"
          />
        </div>
        
        <div className="flex items-center gap-3">
          <button onClick={fetchEmployees} className="flex items-center gap-2 px-4 py-3 rounded-xl bg-zinc-900 border border-white/10 hover:bg-zinc-800 transition-colors text-sm font-medium">
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Atualizar
          </button>
          
          {(user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN' || user?.permissions?.includes('CREATE_EMPLOYEE')) && (
            <button 
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 transition-colors text-white text-sm font-bold shadow-lg shadow-blue-500/20"
            >
              <Plus size={16} />
              Novo Colaborador
            </button>
          )}
        </div>
      </div>

      {/* Tabela */}
      <div className="bg-zinc-900/50 rounded-2xl border border-white/5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 text-xs uppercase text-zinc-500 font-bold bg-zinc-950/50">
                <th className="p-4 pl-6">Colaborador</th>
                <th className="p-4">Cargo</th>
                <th className="p-4">Contato</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right pr-6">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-zinc-500 text-sm">Carregando...</td>
                </tr>
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-zinc-500 text-sm">Nenhum colaborador encontrado.</td>
                </tr>
              ) : (
                filteredEmployees.map((e) => (
                  <tr key={e.id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="p-4 pl-6">
                      <div className="flex items-center gap-3">
                        <div>
                          <p className="font-semibold text-sm">{e.name}</p>
                          <p className="text-xs text-zinc-500">Admissão: {e.admissionDate ? new Date(e.admissionDate).toLocaleDateString() : 'N/A'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="px-2.5 py-1 rounded-md bg-zinc-800 text-xs font-medium text-zinc-300">
                        {e.roleRef?.name || (e.role === 'MANAGER' ? 'Dono/Gerente' : e.role)}
                      </span>
                    </td>
                    <td className="p-4 text-sm text-zinc-400">
                      <p>{e.phone || 'Sem celular'}</p>
                      <p className="text-xs">{e.email}</p>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${e.employeeStatus === 'ACTIVE' ? 'bg-emerald-500' : 'bg-rose-500'}`}></div>
                        <span className="text-sm text-zinc-300">
                           {e.employeeStatus === 'ACTIVE' ? 'Ativo' : 'Inativo'}
                        </span>
                      </div>
                    </td>
                    <td className="p-4 pr-6 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        {(user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN' || user?.permissions?.includes('EDIT_EMPLOYEE')) && (
                          <button onClick={() => handleEdit(e)} className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition-colors" title="Editar">
                            <Edit size={16} />
                          </button>
                        )}
                        {(user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN' || user?.permissions?.includes('DELETE_EMPLOYEE')) && e.role !== 'SUPER_ADMIN' && e.role !== 'MANAGER' && (
                          <button onClick={() => setEmployeeToDelete(e.id)} className="p-2 hover:bg-rose-500/20 rounded-lg text-rose-500 transition-colors" title="Deletar">
                            <Trash size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal 
        isOpen={!!employeeToDelete}
        title="Excluir Colaborador"
        message="Tem certeza que deseja excluir este colaborador? Esta ação não pode ser desfeita."
        onConfirm={handleDelete}
        onCancel={() => setEmployeeToDelete(null)}
      />
    </div>
  );
}
