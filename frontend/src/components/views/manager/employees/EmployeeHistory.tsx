import { useState, useEffect } from "react";
import { History as HistoryIcon, UserPlus, Edit, Shield, DollarSign } from "lucide-react";
import { useSession } from "@/contexts/SessionContext";
import { getEmployeeLogs } from "@/app/employee-actions";

export default function EmployeeHistory() {
  const { user } = useSession();
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchLogs() {
      if (!user?.tenantId) return;
      const res = await getEmployeeLogs(user.tenantId, user.id);
      if (res.success && res.data) {
        setLogs(res.data);
      }
      setLoading(false);
    }
    fetchLogs();
  }, [user?.tenantId]);

  const getActionIcon = (action: string) => {
    switch (action) {
      case 'CREATED': return <UserPlus size={16} className="text-emerald-500" />;
      case 'UPDATED': return <Edit size={16} className="text-blue-500" />;
      case 'PERMISSION_CHANGED': return <Shield size={16} className="text-purple-500" />;
      case 'PAYMENT': return <DollarSign size={16} className="text-amber-500" />;
      default: return <HistoryIcon size={16} className="text-zinc-500" />;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-xl font-bold">Histórico e Auditoria</h2>
        <p className="text-zinc-400 text-sm">Registro de todas as ações importantes do módulo de colaboradores.</p>
      </div>

      <div className="bg-zinc-900/50 rounded-2xl p-6 border border-white/5">
        <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-white/10 before:to-transparent">
          {loading ? (
            <p className="text-zinc-500 text-sm pl-12 md:pl-0 md:text-center">Carregando histórico...</p>
          ) : (
            (() => {
              const filteredLogs = logs.filter(log => {
                // Donos/Gerentes master veem tudo sem restrições
                if (user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN') return true;

                // Para colaboradores comuns:
                // 1. Esconde histórico do próprio usuário
                if (log.user?.email === user?.email) return false;
                
                // 2. Esconde histórico dos donos/gerentes master
                if (log.user?.role === 'MANAGER' || log.user?.role === 'SUPER_ADMIN') return false;
                
                return true;
              });

              if (filteredLogs.length === 0) {
                return <p className="text-zinc-500 text-sm pl-12 md:pl-0 md:text-center">Nenhum registro encontrado.</p>;
              }

              return filteredLogs.map((log) => (
                <div key={log.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                {/* Icon */}
                <div className="flex items-center justify-center w-10 h-10 rounded-full border border-white/10 bg-zinc-950 text-zinc-500 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2">
                  {getActionIcon(log.action)}
                </div>
                {/* Card */}
                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-xl border border-white/5 bg-zinc-950/50 shadow-sm transition-all hover:bg-zinc-900">
                  <div className="flex items-center justify-between space-x-2 mb-1">
                    <div className="font-bold text-sm text-zinc-200">{log.user?.name}</div>
                    <time className="text-xs font-medium text-zinc-500">{new Date(log.createdAt).toLocaleString()}</time>
                  </div>
                  <div className="text-sm text-zinc-400">
                    {log.description}
                  </div>
                </div>
              </div>
            ));
            })()
          )}
        </div>
      </div>
    </div>
  );
}
