"use client";

import { useState, useEffect } from "react";
import { getLeads } from "@/app/actions";
import { Mail, Clock, CheckCircle2, XCircle } from "lucide-react";
import toast from "react-hot-toast";

export default function LeadsView() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLeads();
  }, []);

  const fetchLeads = async () => {
    setLoading(true);
    const res = await getLeads();
    if (res.success) {
      setLeads(res.data);
    } else {
      toast.error("Erro ao carregar leads.");
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Leads Capturados</h2>
          <p className="text-sm text-zinc-400 mt-1">
            E-mails registrados pela Landing Page aguardando contato.
          </p>
        </div>
        <button onClick={fetchLeads} className="px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm font-medium text-white hover:bg-zinc-800 transition-colors">
          Atualizar Lista
        </button>
      </div>

      <div className="bg-zinc-950 border border-zinc-800/60 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-zinc-900/50 border-b border-zinc-800/60 text-xs uppercase tracking-wider text-zinc-400 font-semibold">
                <th className="px-6 py-4">Data / Hora</th>
                <th className="px-6 py-4">Lead</th>
                <th className="px-6 py-4">Estabelecimento</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-zinc-500">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="w-6 h-6 border-2 border-zinc-500 border-t-transparent rounded-full animate-spin" />
                      Carregando leads...
                    </div>
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-zinc-500 font-medium">
                    Nenhum lead registrado ainda.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-zinc-900/30 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-sm text-zinc-400">
                        <Clock size={14} />
                        {new Date(lead.createdAt).toLocaleString('pt-BR')}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-zinc-200">{lead.name || '-'}</span>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-zinc-400">{lead.email}</span>
                          {lead.phone && <span className="text-xs text-zinc-500 border border-zinc-800 px-1.5 py-0.5 rounded">{lead.phone}</span>}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-300 font-medium">
                      {lead.storeName || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                        Novo Cadastro
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right space-x-2">
                      {lead.phone && (
                        <a 
                          href={`https://wa.me/55${lead.phone.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-bold px-3 py-1.5 bg-green-600 text-white hover:bg-green-700 rounded-md transition-colors"
                        >
                          Chamar
                        </a>
                      )}
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(lead.email);
                          toast.success("E-mail copiado!");
                        }}
                        className="text-xs font-bold px-3 py-1.5 bg-blue-600 text-white hover:bg-blue-700 rounded-md transition-colors"
                      >
                        Copiar E-mail
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
