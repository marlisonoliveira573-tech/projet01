"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Megaphone, Plus, Search, Filter, Play, Pause, X, Check, Image as ImageIcon, Link as LinkIcon, 
  Users, Clock, Zap, AlertTriangle, RefreshCw, Smartphone, Trash, RotateCcw, ChevronRight, MessageSquare, Info, AlertCircle, XCircle, CheckCircle2, MoreVertical
} from "lucide-react";
import { getCampaigns, createCampaign, updateCampaignStatus, getCampaignDetails, deleteCampaign, retryCampaignFailures } from "@/app/actions";
import { cn } from "@/lib/utils";
import toast, { Toaster } from "react-hot-toast";
import * as XLSX from "xlsx";

export default function CampaignsView({ tenantId }: { tenantId: string }) {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [campaignToDelete, setCampaignToDelete] = useState<string | null>(null);

  // Detalhes da Campanha (Drawer)
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [selectedCampaign, setSelectedCampaign] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsTab, setDetailsTab] = useState<'RESUMO' | 'DESTINATARIOS'>('RESUMO');
  const [recipientFilter, setRecipientFilter] = useState<'ALL' | 'SENT' | 'FAILED' | 'PENDING'>('ALL');
  const [recipientSearch, setRecipientSearch] = useState('');

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    messageTemplate: "",
    imageUrl: "",
    linkUrl: "",
    intervalSeconds: 30,
    targetFilter: "ACTIVE" as any,
  });

  const [externalRecipients, setExternalRecipients] = useState<{name?: string, phone: string}[]>([]);
  const [listStats, setListStats] = useState<{valid: number, invalid: number, duplicate: number} | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [imageFileName, setImageFileName] = useState<string | null>(null);

  const fetchCampaigns = async () => {
    const res = await getCampaigns(tenantId);
    if (res.success) {
      setCampaigns(res.campaigns ?? []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchCampaigns();
    const interval = setInterval(fetchCampaigns, 5000);
    return () => clearInterval(interval);
  }, [tenantId]);

  const handleCreate = async () => {
    if (!formData.name || !formData.messageTemplate) {
      toast.error("Preencha os campos obrigatórios (Nome e Mensagem)");
      return;
    }
    if (formData.targetFilter === 'EXTERNAL' && externalRecipients.length === 0) {
      toast.error("Você selecionou Lista Externa, mas não carregou um arquivo válido.");
      return;
    }

    if (formData.intervalSeconds !== 30) {
      const isConfirmed = window.confirm(
        `Aviso Anti-Ban: O intervalo padrão e seguro é de 30s. Você definiu para ${formData.intervalSeconds}s.\n\nIsso pode aumentar o risco de bloqueio do seu número por SPAM.\n\nDeseja continuar com esse intervalo?`
      );
      if (!isConfirmed) return;
    }

    setIsSubmitting(true);
    const res = await createCampaign(tenantId, { ...formData, externalRecipients });
    setIsSubmitting(false);

    if (res.success) {
      toast.success("Campanha iniciada com sucesso!");
      setIsCreating(false);
      setFormData({
        name: "",
        description: "",
        messageTemplate: "",
        imageUrl: "",
        linkUrl: "",
        intervalSeconds: 30,
        targetFilter: "ACTIVE",
      });
      setExternalRecipients([]);
      setListStats(null);
      setFileName(null);
      setImageFileName(null);
      fetchCampaigns();
    } else {
      toast.error(res.error || "Erro ao criar campanha");
    }
  };

  const toggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'PAUSED' || currentStatus === 'DRAFT' ? 'RUNNING' : 'PAUSED';
    const res = await updateCampaignStatus(id, tenantId, newStatus);
    if (res.success) {
      toast.success(`Campanha ${newStatus === 'RUNNING' ? 'iniciada' : 'pausada'}`);
      fetchCampaigns();
      if (selectedCampaignId === id) fetchDetails(id);
    }
  };

  const handleOpenDetails = (id: string) => {
    setSelectedCampaignId(id);
    fetchDetails(id);
  };

  const fetchDetails = async (id: string) => {
    setLoadingDetails(true);
    const res = await getCampaignDetails(id, tenantId);
    if (res.success) {
      setSelectedCampaign(res.campaign);
    }
    setLoadingDetails(false);
  };

  useEffect(() => {
    if (selectedCampaignId) {
      fetchDetails(selectedCampaignId);
    }
  }, [selectedCampaignId]);

  const handleDelete = (id: string) => {
    setCampaignToDelete(id);
  };

  const confirmDelete = async () => {
    if (!campaignToDelete) return;
    const res = await deleteCampaign(campaignToDelete, tenantId);
    if (res.success) {
      toast.success("Campanha excluída com sucesso");
      if (selectedCampaignId === campaignToDelete) setSelectedCampaignId(null);
      fetchCampaigns();
    }
    setCampaignToDelete(null);
  };

  const handleRetryFailures = async (id: string) => {
    const res = await retryCampaignFailures(id, tenantId);
    if (res.success) {
      toast.success(`${res.count} contatos reenviados para a fila!`);
      fetchCampaigns();
      fetchDetails(id);
    } else {
      toast.error(res.error || "Erro ao reenviar");
    }
  };

  const filteredCampaigns = campaigns.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("A imagem deve ter no máximo 5MB.");
      return;
    }

    setImageFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setFormData(prev => ({ ...prev, imageUrl: base64 }));
    };
    reader.readAsDataURL(file);
  };

  const handleListUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const json: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        let valid = 0;
        let invalid = 0;
        let duplicate = 0;
        const phoneSet = new Set<string>();
        const parsedRecipients: {name?: string, phone: string}[] = [];

        // Skip header row if it contains non-numeric phone
        const rows = json.length > 0 && typeof json[0][1] === 'string' && !/\d/.test(json[0][1]) ? json.slice(1) : json;

        for (const row of rows) {
          if (!row || row.length === 0) continue;
          
          let name = row[0]?.toString().trim();
          const phoneRaw = row[1]?.toString() || row[0]?.toString(); 
          
          if (!phoneRaw) {
            invalid++;
            continue;
          }

          const phone = phoneRaw.replace(/\D/g, '');
          if (phone.length < 10 || phone.length > 13) {
            invalid++;
            continue;
          }

          // Se a pessoa colocou nome e telefone na mesma coluna por acidente
          if (row.length === 1 && /\d/.test(row[0])) {
             name = undefined;
          }

          if (phoneSet.has(phone)) {
            duplicate++;
            continue;
          }

          phoneSet.add(phone);
          valid++;
          parsedRecipients.push({ name, phone });
        }

        setExternalRecipients(parsedRecipients);
        setListStats({ valid, invalid, duplicate });
        
        if (valid === 0) {
          toast.error("Nenhum número válido encontrado. Certifique-se de usar colunas com Nome e Telefone (com DDD).");
        } else {
          toast.success(`${valid} contatos importados com sucesso!`);
        }

      } catch (err) {
        toast.error("Erro ao ler o arquivo. Use um CSV ou Excel (.xlsx) válido.");
        console.error(err);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  if (isCreating) {
    return (
      <div className="flex flex-col h-full overflow-hidden bg-background rounded-xl animate-in fade-in slide-in-from-bottom-4 duration-300">
        <Toaster position="bottom-right" toastOptions={{ success: { style: { background: '#0068ff', color: '#fff' }, iconTheme: { primary: '#fff', secondary: '#0068ff' } } }} />
        <div className="px-6 py-5 border-b border-border/50 flex items-center justify-between shrink-0 bg-card/50 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Megaphone className="text-primary size-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Nova Campanha</h2>
              <p className="text-sm text-muted-foreground">Crie e programe um novo disparo em massa.</p>
            </div>
          </div>
          <button 
            onClick={() => setIsCreating(false)} 
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium hover:bg-muted transition-colors text-foreground border border-border/50"
          >
            <X size={16} /> Cancelar
          </button>
        </div>

        <div className="p-8 flex-1 flex flex-col gap-6 w-full overflow-hidden">
          <div className="grid grid-cols-2 gap-6 shrink-0">
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <label className="text-sm font-semibold text-foreground/80">Nome da Campanha</label>
              <input 
                className="w-full bg-muted/30 border border-transparent rounded-xl px-4 py-3 text-sm focus:bg-card focus:border-primary/50 focus:ring-2 focus:ring-primary/20 outline-none placeholder:text-muted-foreground/50 transition-all"
                placeholder="Ex: Promoção Fim de Semana"
                value={formData.name}
                onChange={e => setFormData({...formData, name: e.target.value})}
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <label className="text-sm font-semibold text-foreground/80">Público-Alvo</label>
              <div className="relative">
                <select 
                  className="w-full bg-muted/30 border border-transparent rounded-xl pl-4 pr-10 py-3 text-sm focus:bg-card focus:border-primary/50 focus:ring-2 focus:ring-primary/20 outline-none appearance-none transition-all cursor-pointer"
                  value={formData.targetFilter}
                  onChange={e => setFormData({...formData, targetFilter: e.target.value as any})}
                >
                  <option value="ACTIVE">Clientes Ativos (Últimos 30 dias)</option>
                  <option value="INACTIVE">Clientes Inativos (+30 dias sem pedir)</option>
                  <option value="ALL">Todos os Clientes</option>
                  <option value="EXTERNAL">Lista Externa (Upload de Arquivo)</option>
                </select>
                <Filter className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground size-4 pointer-events-none" />
              </div>
            </div>
          </div>

          {formData.targetFilter === 'EXTERNAL' && (
            <div className="bg-muted/30 border border-transparent p-5 rounded-2xl shrink-0">
              <label className="text-sm font-semibold text-foreground/80 mb-3 flex items-center gap-2">
                <Users size={16} className="text-primary"/> Importar Lista de Contatos
              </label>
              
              <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
                <label className="relative flex-1 border-2 border-dashed border-muted-foreground/30 rounded-xl p-6 text-center hover:bg-muted/50 hover:border-primary/50 transition-all cursor-pointer group">
                  <input type="file" accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, text/plain" className="hidden" onChange={handleListUpload} />
                  <div className="flex flex-col items-center gap-2">
                    <div className="bg-primary/10 p-3 rounded-full text-primary group-hover:scale-110 transition-transform">
                      <Plus size={20} />
                    </div>
                    <div>
                      <p className="font-semibold text-sm">Clique para enviar ou arraste (CSV, Excel)</p>
                      <p className="text-xs text-muted-foreground mt-1">{fileName || "Coluna A: Nome, Coluna B: Telefone (com DDD)"}</p>
                    </div>
                  </div>
                </label>

                {listStats && (
                  <div className="w-full sm:w-64 bg-background border border-border/50 rounded-xl p-4 text-xs space-y-2 shrink-0">
                    <div className="flex justify-between items-center text-blue-500 font-semibold">
                      <span>Validos:</span>
                      <span className="text-sm">{listStats.valid}</span>
                    </div>
                    <div className="flex justify-between items-center text-amber-500">
                      <span>Duplicados:</span>
                      <span>{listStats.duplicate}</span>
                    </div>
                    <div className="flex justify-between items-center text-rose-500">
                      <span>Inválidos (Sem DDD):</span>
                      <span>{listStats.invalid}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex-1 flex flex-col space-y-2 min-h-0">
            <div className="flex items-center justify-between shrink-0">
              <label className="text-sm font-semibold text-foreground/80">Mensagem</label>
              <span className="text-[11px] font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded-md">Use {'{nome}'} para personalizar</span>
            </div>
            <textarea 
              className="flex-1 w-full bg-muted/30 border border-transparent rounded-xl px-4 py-4 text-sm focus:bg-card focus:border-primary/50 focus:ring-2 focus:ring-primary/20 outline-none resize-none placeholder:text-muted-foreground/50 transition-all leading-relaxed"
              placeholder={`Ex: Olá {nome}!\nTudo bem? Passando para avisar que hoje temos frete grátis no nosso app. Faça seu pedido!`}
              value={formData.messageTemplate}
              onChange={e => setFormData({...formData, messageTemplate: e.target.value})}
            />
          </div>

          <div className="grid grid-cols-2 gap-6 shrink-0">
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <label className="text-sm font-semibold text-foreground/80 flex items-center gap-2">
                <div className="bg-primary/10 p-1 rounded-md"><ImageIcon size={14} className="text-primary"/></div> 
                Imagem da Campanha (Opcional)
              </label>
              <div className="flex items-center gap-2 h-[42px]">
                <label className="bg-muted/50 border border-transparent hover:bg-muted text-foreground text-sm px-4 py-2 rounded-xl cursor-pointer transition-colors flex items-center gap-2">
                  <ImageIcon size={16} className="text-muted-foreground" /> 
                  <span className="truncate max-w-[150px]">{imageFileName || "Procurar no PC..."}</span>
                  <input type="file" accept="image/png, image/jpeg, image/jpg" className="hidden" onChange={handleImageUpload} />
                </label>
                {imageFileName && (
                  <button onClick={(e) => { e.preventDefault(); setImageFileName(null); setFormData(p => ({...p, imageUrl: ''})); }} className="text-rose-500 hover:bg-rose-500/10 p-1.5 rounded-lg transition-colors">
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <label className="text-sm font-semibold text-foreground/80 flex items-center gap-2">
                <div className="bg-primary/10 p-1 rounded-md"><LinkIcon size={14} className="text-primary"/></div> 
                Link Extra (Opcional)
              </label>
              <input 
                className="w-full bg-muted/30 border border-transparent rounded-xl px-4 py-2.5 text-sm focus:bg-card focus:border-primary/50 focus:ring-2 focus:ring-primary/20 outline-none placeholder:text-muted-foreground/50 transition-all"
                placeholder="https://seuapp.com"
                value={formData.linkUrl}
                onChange={e => setFormData({...formData, linkUrl: e.target.value})}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-6 shrink-0 mt-2">
            <div className="bg-muted/30 border border-transparent p-5 rounded-2xl flex-1">
              <div className="flex items-center gap-4">
                <Clock size={18} className="text-primary shrink-0"/>
                <input 
                  type="range" 
                  min="10" max="120" step="1"
                  className="flex-1 accent-primary h-2 bg-muted rounded-lg appearance-none cursor-pointer"
                  value={formData.intervalSeconds}
                  onChange={e => setFormData({...formData, intervalSeconds: Number(e.target.value)})}
                />
                <div className="bg-primary text-primary-foreground font-bold w-14 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-md text-sm">
                  {formData.intervalSeconds}s
                </div>
              </div>
            </div>

            <div className="shrink-0">
              <button 
                onClick={handleCreate}
                disabled={isSubmitting}
                className="bg-primary text-primary-foreground px-8 py-4 rounded-2xl font-bold hover:bg-primary/90 transition-all active:scale-95 flex items-center justify-center gap-3 shadow-xl shadow-primary/20 disabled:opacity-70 disabled:cursor-not-allowed text-base w-full h-full"
              >
                {isSubmitting ? (
                  <><RefreshCw className="animate-spin" size={20} /> Iniciando...</>
                ) : (
                  <><Play fill="currentColor" size={20} /> Iniciar Campanha</>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden bg-background rounded-xl">
      <Toaster position="bottom-right" toastOptions={{ success: { style: { background: '#0068ff', color: '#fff' }, iconTheme: { primary: '#fff', secondary: '#0068ff' } } }} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 shrink-0 border-b border-border/50 bg-card/50 backdrop-blur-sm">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
              <Megaphone className="text-primary" size={20} />
            </div>
            Campanhas
          </h1>
          <p className="text-muted-foreground text-sm mt-1 max-w-xl">
            Gerencie disparos em massa no WhatsApp de forma inteligente e protegida contra bloqueios.
          </p>
        </div>
        
        <button 
          onClick={() => setIsCreating(true)}
          className="flex items-center justify-center gap-2 bg-primary text-primary-foreground px-5 py-2.5 rounded-xl font-medium hover:bg-primary/90 transition-all shadow-sm active:scale-95 whitespace-nowrap"
        >
          <Plus size={18} />
          <span>Nova Campanha</span>
        </button>
      </div>

      {/* Toolbar */}
      <div className="px-6 py-4 shrink-0 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4" />
          <input 
            type="text" 
            placeholder="Buscar campanhas..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-card border border-border/50 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
          />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto px-6 pb-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-40 gap-3">
            <RefreshCw className="animate-spin text-primary size-8" />
            <p className="text-sm text-muted-foreground font-medium">Carregando campanhas...</p>
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed border-border/50 rounded-2xl bg-card/20">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <Megaphone className="text-primary size-8 opacity-80" />
            </div>
            <h3 className="text-lg font-semibold mb-1 text-foreground">Nenhuma campanha encontrada</h3>
            <p className="text-muted-foreground text-sm text-center max-w-sm mb-6">
              Você ainda não criou nenhuma campanha de WhatsApp. Comece a engajar seus clientes agora!
            </p>
            <button 
              onClick={() => setIsCreating(true)}
              className="text-sm font-medium text-primary hover:text-primary/80 transition-colors"
            >
              Criar primeira campanha
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredCampaigns.map(campaign => {
              const progress = campaign.totalRecipients > 0 
                ? Math.round(((campaign.sentCount + campaign.failedCount) / campaign.totalRecipients) * 100) 
                : 0;
              
              return (
                <div 
                  key={campaign.id} 
                  onClick={() => handleOpenDetails(campaign.id)}
                  className="bg-card border border-border/50 rounded-xl p-4 hover:border-primary/40 transition-colors cursor-pointer group flex flex-col md:flex-row md:items-center gap-4 shadow-sm"
                >
                  <div className="flex-1 flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-foreground text-base truncate">{campaign.name}</h3>
                      <div className={cn(
                        "px-2 py-0.5 rounded-md text-[10px] font-bold border flex items-center gap-1 uppercase tracking-wider shrink-0",
                        campaign.status === 'RUNNING' && "bg-blue-500/10 text-blue-500 border-blue-500/20",
                        campaign.status === 'PAUSED' && "bg-amber-500/10 text-amber-500 border-amber-500/20",
                        campaign.status === 'COMPLETED' && "bg-blue-500/10 text-blue-500 border-blue-500/20",
                        campaign.status === 'PENDING' && "bg-zinc-500/10 text-zinc-500 border-zinc-500/20",
                      )}>
                        {campaign.status === 'RUNNING' && <div className="w-1 h-1 rounded-full bg-blue-500 animate-pulse" />}
                        {campaign.status === 'COMPLETED' ? 'CONCLUÍDO' : campaign.status === 'RUNNING' ? 'RODANDO' : campaign.status === 'PAUSED' ? 'PAUSADA' : campaign.status === 'PENDING' ? 'AGUARDANDO' : campaign.status}
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground mt-1">
                      <span className="flex items-center gap-1.5"><Users size={14}/> {campaign.totalRecipients} contatos</span>
                      <span className="flex items-center gap-1.5"><Clock size={14}/> {new Date(campaign.createdAt).toLocaleDateString('pt-BR')}</span>
                    </div>
                  </div>

                  <div className="flex-1 max-w-sm w-full">
                    <div className="flex justify-between text-[11px] font-medium mb-1.5">
                      <span className="text-muted-foreground">{progress}%</span>
                      <div className="flex gap-3">
                        <span className="text-blue-500">{campaign.sentCount} enviados</span>
                        {campaign.failedCount > 0 && <span className="text-rose-500">{campaign.failedCount} falhas</span>}
                      </div>
                    </div>
                    <div className="h-1.5 w-full bg-zinc-800/50 rounded-full overflow-hidden">
                      <div 
                        className={cn("h-full transition-all duration-500", "bg-blue-500")}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2 pl-2">
                    <button 
                      onClick={(e) => { e.stopPropagation(); toggleStatus(campaign.id, campaign.status); }}
                      className={cn(
                        "p-2 rounded-lg transition-colors",
                        (campaign.status === 'RUNNING' || campaign.status === 'PAUSED') ? "hover:bg-muted text-muted-foreground" : "opacity-0 pointer-events-none"
                      )}
                    >
                      {campaign.status === 'RUNNING' ? <Pause size={18} /> : <Play size={18} />}
                    </button>
                    <div className="p-2 text-muted-foreground opacity-50 group-hover:opacity-100 transition-opacity">
                      <ChevronRight size={18} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Drawer Overlay */}
      <AnimatePresence>
        {selectedCampaignId && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedCampaignId(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
            />
            <motion.div 
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 bottom-0 w-full md:w-[600px] bg-background border-l border-border/50 z-50 flex flex-col shadow-2xl"
            >
              {loadingDetails || !selectedCampaign ? (
                <div className="flex-1 flex items-center justify-center">
                  <RefreshCw className="animate-spin text-primary size-8" />
                </div>
              ) : (
                <>
                  <div className="px-6 py-5 border-b border-border/50 flex items-center justify-between bg-card/30">
                    <div>
                      <h2 className="text-xl font-bold truncate pr-4">{selectedCampaign.name}</h2>
                      <p className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                        <Clock size={12}/> Criada em {new Date(selectedCampaign.createdAt).toLocaleString('pt-BR')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleDelete(selectedCampaign.id)} className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors" title="Excluir">
                        <Trash size={18} />
                      </button>
                      <button onClick={() => setSelectedCampaignId(null)} className="p-2 text-muted-foreground hover:bg-muted rounded-lg transition-colors">
                        <X size={20} />
                      </button>
                    </div>
                  </div>

                  {/* Tabs */}
                  <div className="flex border-b border-border/50 px-6">
                    <button 
                      onClick={() => setDetailsTab('RESUMO')}
                      className={cn("px-4 py-3 text-sm font-semibold border-b-2 transition-colors", detailsTab === 'RESUMO' ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}
                    >
                      Resumo & Mensagem
                    </button>
                    <button 
                      onClick={() => setDetailsTab('DESTINATARIOS')}
                      className={cn("px-4 py-3 text-sm font-semibold border-b-2 transition-colors", detailsTab === 'DESTINATARIOS' ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}
                    >
                      Destinatários ({selectedCampaign.totalRecipients})
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-6">
                    {detailsTab === 'RESUMO' ? (
                      <div className="space-y-6">
                        {/* Stats Cartões */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div className="bg-card border border-border/50 p-4 rounded-xl flex flex-col gap-1">
                            <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Total</span>
                            <span className="text-2xl font-bold">{selectedCampaign.totalRecipients}</span>
                          </div>
                          <div className="bg-blue-500/5 border border-blue-500/20 p-4 rounded-xl flex flex-col gap-1">
                            <span className="text-xs text-blue-500 font-medium uppercase tracking-wider">Enviados</span>
                            <span className="text-2xl font-bold text-blue-500">{selectedCampaign.sentCount}</span>
                          </div>
                          <div className="bg-rose-500/5 border border-rose-500/20 p-4 rounded-xl flex flex-col gap-1">
                            <span className="text-xs text-rose-500 font-medium uppercase tracking-wider">Falhas</span>
                            <span className="text-2xl font-bold text-rose-500">{selectedCampaign.failedCount}</span>
                          </div>
                          <div className="bg-blue-500/5 border border-blue-500/20 p-4 rounded-xl flex flex-col gap-1">
                            <span className="text-xs text-blue-500 font-medium uppercase tracking-wider">Restantes</span>
                            <span className="text-2xl font-bold text-blue-500">
                              {Math.max(0, selectedCampaign.totalRecipients - selectedCampaign.sentCount - selectedCampaign.failedCount)}
                            </span>
                          </div>
                        </div>

                        {/* Ações */}
                        <div className="flex flex-wrap gap-3">
                          {(selectedCampaign.status === 'RUNNING' || selectedCampaign.status === 'PAUSED') && (
                            <button 
                              onClick={() => toggleStatus(selectedCampaign.id, selectedCampaign.status)}
                              className="flex items-center gap-2 px-4 py-2 bg-card border border-border rounded-xl text-sm font-medium hover:bg-muted transition-colors"
                            >
                              {selectedCampaign.status === 'RUNNING' ? <><Pause size={16}/> Pausar Envio</> : <><Play size={16}/> Retomar Envio</>}
                            </button>
                          )}
                          {selectedCampaign.failedCount > 0 && (
                            <button 
                              onClick={() => handleRetryFailures(selectedCampaign.id)}
                              className="flex items-center gap-2 px-4 py-2 bg-rose-500 text-white rounded-xl text-sm font-medium hover:bg-rose-600 transition-colors shadow-sm"
                            >
                              <RotateCcw size={16}/> Reenviar Falhas
                            </button>
                          )}
                        </div>

                        {/* Mensagem Preview */}
                        <div>
                          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2 text-foreground/80">
                            <MessageSquare size={16}/> Mensagem Enviada
                          </h3>
                          <div className="bg-[#111b21] rounded-2xl rounded-tl-none p-4 text-sm text-[#e9edef] whitespace-pre-wrap leading-relaxed shadow-sm max-w-sm border border-white/5 relative">
                            {selectedCampaign.messageTemplate}
                            <div className="text-[10px] text-[#8696a0] text-right mt-2 flex items-center justify-end gap-1">
                              {new Date(selectedCampaign.createdAt).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'})}
                              <CheckCircle2 size={12} className="text-[#53bdeb]"/>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col h-full gap-4">
                        <div className="flex flex-col sm:flex-row gap-3">
                          <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4" />
                            <input 
                              type="text" 
                              placeholder="Buscar por nome ou número..." 
                              value={recipientSearch}
                              onChange={e => setRecipientSearch(e.target.value)}
                              className="w-full bg-card border border-border/50 rounded-xl pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                            />
                          </div>
                          <select 
                            value={recipientFilter}
                            onChange={e => setRecipientFilter(e.target.value as any)}
                            className="bg-card border border-border/50 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 shrink-0"
                          >
                            <option value="ALL">Todos os status</option>
                            <option value="SENT">Entregues</option>
                            <option value="FAILED">Falhas</option>
                            <option value="PENDING">Pendentes / Enviando</option>
                          </select>
                        </div>

                        <div className="flex-1 overflow-auto bg-card border border-border/50 rounded-xl">
                          <table className="w-full text-left border-collapse">
                            <thead className="bg-muted/50 sticky top-0 z-10 backdrop-blur-md">
                              <tr>
                                <th className="p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Contato</th>
                                <th className="p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/30">
                              {selectedCampaign.recipients
                                .filter((r: any) => recipientFilter === 'ALL' || r.status === recipientFilter)
                                .filter((r: any) => (r.name || '').toLowerCase().includes(recipientSearch.toLowerCase()) || r.phone.includes(recipientSearch))
                                .map((recipient: any) => (
                                <tr key={recipient.id} className="hover:bg-muted/30 transition-colors">
                                  <td className="p-3">
                                    <div className="font-medium text-sm text-foreground">{recipient.name || 'Desconhecido'}</div>
                                    <div className="text-xs text-muted-foreground">{recipient.phone}</div>
                                  </td>
                                  <td className="p-3">
                                    {recipient.status === 'SENT' && <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-500 bg-blue-500/10 px-2 py-1 rounded-md"><CheckCircle2 size={12}/> Entregue</span>}
                                    {recipient.status === 'FAILED' && <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-500 bg-rose-500/10 px-2 py-1 rounded-md"><XCircle size={12}/> Falhou</span>}
                                    {recipient.status === 'PENDING' && <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-500 bg-amber-500/10 px-2 py-1 rounded-md"><Clock size={12}/> Aguardando</span>}
                                  </td>
                                </tr>
                              ))}
                              {selectedCampaign.recipients.length === 0 && (
                                <tr>
                                  <td colSpan={2} className="p-8 text-center text-muted-foreground text-sm">Nenhum contato encontrado.</td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {campaignToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setCampaignToDelete(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-background border border-border/50 rounded-xl shadow-2xl p-6 max-w-md w-full m-4 z-10"
            >
              <div className="flex items-center gap-3 mb-4 text-rose-500">
                <div className="p-3 bg-rose-500/10 rounded-full">
                  <AlertTriangle size={24} />
                </div>
                <h3 className="text-lg font-semibold text-foreground">Excluir Campanha</h3>
              </div>
              
              <p className="text-muted-foreground mb-6">
                Tem certeza que deseja excluir esta campanha e todo o seu histórico? 
                Esta ação não pode ser desfeita.
              </p>

              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setCampaignToDelete(null)}
                  className="px-4 py-2 rounded-lg font-medium bg-muted text-foreground hover:bg-muted/80 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmDelete}
                  className="px-4 py-2 rounded-lg font-medium bg-rose-500 text-white hover:bg-rose-600 transition-colors flex items-center gap-2"
                >
                  <Trash size={18} />
                  Excluir
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
