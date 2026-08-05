import { useState, useEffect } from "react";
import { Plus, Trash, Save, X, Search } from "lucide-react";
import { useSession } from "@/contexts/SessionContext";
import { getEmployeePayments, upsertEmployeePayment, deleteEmployeePayment, getEmployees } from "@/app/employee-actions";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export default function PaymentsList() {
  const { user } = useSession();
  const [payments, setPayments] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<string | null>(null);

  // Form State
  const [userId, setUserId] = useState("");
  const [type, setType] = useState("SALARY");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("PAID");

  const fetchData = async () => {
    if (!user?.tenantId) return;
    setLoading(true);
    const [resPayments, resEmps] = await Promise.all([
      getEmployeePayments(user.tenantId, user.id),
      getEmployees(user.tenantId, user.id)
    ]);
    if (resPayments.success && resPayments.data) setPayments(resPayments.data);
    if (resEmps.success && resEmps.data) setEmployees(resEmps.data);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [user?.tenantId]);

  const handleDelete = async () => {
    if (!paymentToDelete) return;
    const res = await deleteEmployeePayment(paymentToDelete, user!.tenantId, user!.id);
    if (res.success) {
      setPayments(payments.filter(p => p.id !== paymentToDelete));
    } else {
      alert("Erro: " + res.error);
    }
    setPaymentToDelete(null);
  };

  const handleCreate = () => {
    setUserId("");
    setType("SALARY");
    setAmount("");
    setDate(new Date().toISOString().split('T')[0]);
    setNotes("");
    setStatus("PAID");
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!userId || !amount || !date) return alert("Preencha colaborador, valor e data.");
    const res = await upsertEmployeePayment(user!.tenantId, user!.id, null, {
      userId,
      type,
      amount,
      date,
      notes,
      status,
      createdBy: user?.name
    });
    if (res.success) {
      setShowModal(false);
      fetchData();
    } else {
      alert("Erro ao salvar: " + res.error);
    }
  };

  const getTypeName = (t: string) => {
    switch (t) {
      case 'SALARY': return 'Salário';
      case 'ADVANCE': return 'Adiantamento / Vale';
      case 'DISCOUNT': return 'Desconto';
      case 'BONUS': return 'Bônus / Comissão';
      default: return t;
    }
  };

  const getTypeColor = (t: string) => {
    if (t === 'DISCOUNT') return 'text-rose-500 bg-rose-500/10';
    if (t === 'ADVANCE') return 'text-orange-500 bg-orange-500/10';
    if (t === 'BONUS') return 'text-emerald-500 bg-emerald-500/10';
    return 'text-blue-500 bg-blue-500/10';
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">Pagamentos e Vales</h2>
          <p className="text-zinc-400 text-sm">Registre vales, adiantamentos e pagamentos de salários.</p>
        </div>
        {(user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN' || user?.permissions?.includes('VIEW_PAYMENTS')) && (
          <button 
            onClick={handleCreate}
            className="flex items-center gap-2 px-4 py-3 rounded-xl bg-zinc-800 border border-white/10 hover:bg-zinc-700 transition-colors text-white text-sm font-bold shadow-lg w-fit"
          >
            <Plus size={16} />
            Novo Lançamento
          </button>
        )}
      </div>

      <div className="bg-zinc-900/50 rounded-2xl border border-white/5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 text-xs uppercase text-zinc-500 font-bold bg-zinc-950/50">
                <th className="p-4 pl-6">Data</th>
                <th className="p-4">Colaborador</th>
                <th className="p-4">Tipo</th>
                <th className="p-4">Valor</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right pr-6">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr><td colSpan={6} className="p-8 text-center text-zinc-500 text-sm">Carregando...</td></tr>
              ) : payments.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-zinc-500 text-sm">Nenhum registro encontrado.</td></tr>
              ) : payments.map((p) => (
                <tr key={p.id} className="hover:bg-white/[0.02] transition-colors group">
                  <td className="p-4 pl-6 text-sm">
                    {new Date(p.date).toLocaleDateString()}
                  </td>
                  <td className="p-4 font-semibold text-sm">
                    {p.user?.name || 'Desconhecido'}
                  </td>
                  <td className="p-4">
                    <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${getTypeColor(p.type)}`}>
                      {getTypeName(p.type)}
                    </span>
                  </td>
                  <td className="p-4 font-mono font-medium text-sm">
                    {p.type === 'DISCOUNT' || p.type === 'ADVANCE' ? '-' : '+'} R$ {p.amount.toFixed(2)}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${p.status === 'PAID' ? 'bg-blue-500' : 'bg-amber-500'}`}></div>
                      <span className="text-sm text-zinc-300">
                         {p.status === 'PAID' ? 'Pago' : 'Pendente'}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <button onClick={() => setPaymentToDelete(p.id)} className="text-rose-500 hover:text-rose-400 p-2 hover:bg-rose-500/10 rounded-lg transition-colors">
                      <Trash size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl w-full max-w-lg flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <div>
                <h3 className="text-xl font-bold">Novo Lançamento</h3>
                <p className="text-sm text-zinc-400">Registre um adiantamento ou pagamento.</p>
              </div>
              <button onClick={() => setShowModal(false)} className="p-2 hover:bg-zinc-900 rounded-xl transition-colors"><X size={20} /></button>
            </div>
            
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Colaborador</label>
                <select value={userId} onChange={e => setUserId(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 outline-none appearance-none">
                  <option value="">Selecione o colaborador</option>
                  {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs uppercase text-zinc-500 font-bold">Tipo</label>
                  <select value={type} onChange={e => setType(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 outline-none appearance-none">
                    <option value="SALARY">Salário</option>
                    <option value="ADVANCE">Adiantamento (Vale)</option>
                    <option value="BONUS">Bônus / Comissão</option>
                    <option value="DISCOUNT">Desconto</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs uppercase text-zinc-500 font-bold">Valor (R$)</label>
                  <input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 outline-none" placeholder="0.00" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs uppercase text-zinc-500 font-bold">Data</label>
                  <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 outline-none [color-scheme:dark]" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs uppercase text-zinc-500 font-bold">Status</label>
                  <select value={status} onChange={e => setStatus(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 outline-none appearance-none">
                    <option value="PAID">Pago / Concluído</option>
                    <option value="PENDING">Pendente</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs uppercase text-zinc-500 font-bold">Observações (Opcional)</label>
                <textarea value={notes} onChange={e => setNotes(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 outline-none resize-none h-24" placeholder="Ex: Referente a adiantamento solicitado dia 10..."></textarea>
              </div>
            </div>

            <div className="p-6 border-t border-white/10 flex justify-end gap-3 bg-zinc-950 rounded-b-2xl">
              <button onClick={() => setShowModal(false)} className="px-6 py-3 font-bold text-sm rounded-xl hover:bg-zinc-900 transition-colors">Cancelar</button>
              <button onClick={handleSave} className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-500/20 transition-colors">
                <Save size={16} /> Registrar
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal 
        isOpen={!!paymentToDelete}
        title="Excluir Pagamento"
        message="Tem certeza que deseja excluir este registro de pagamento? Esta ação não pode ser desfeita."
        onConfirm={handleDelete}
        onCancel={() => setPaymentToDelete(null)}
      />
    </div>
  );
}
