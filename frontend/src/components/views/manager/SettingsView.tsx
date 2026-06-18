import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Store, MapPin, Printer, Clock, DollarSign, MessageCircle,
  Save, Truck, Plus, Trash2, Image as ImageIcon, Upload, X, CheckCircle2, XCircle, Shield, Smartphone, QrCode, ExternalLink
} from "lucide-react";
import { useSettings } from "@/contexts/SettingsContext";
import { useSession } from "@/contexts/SessionContext";
import { usePrinter } from "@/contexts/PrinterContext";
import { cn } from "@/lib/utils";
import { updateUserCredentials, getTenantConfig, updateTenantConfig, getSettings } from "@/app/actions";
import { useEffect } from "react";

type TabId = 'whatsapp' | 'printer' | 'schedule' | 'neighborhoods' | 'address' | 'financial' | 'link';

export default function SettingsView() {
  const { settings, updateSettings } = useSettings();
  const { user, updateSessionEmail } = useSession();
  const { isConnected, isSupported, printerName, connectPrinter, disconnectPrinter } = usePrinter();
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('whatsapp');
  
  const [formData, setFormData] = useState({ ...settings });

  // Account State
  const [accountEmail, setAccountEmail] = useState(user?.email || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSavingGeneral, setIsSavingGeneral] = useState(false);
  const [isSavingAccount, setIsSavingAccount] = useState(false);
  const [isSavingLink, setIsSavingLink] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  // Polling direto do microserviço para resposta ultra-rápida de QR e Status
  const [fastWhatsappStatus, setFastWhatsappStatus] = useState<{status: string, qr: string | null, number: string | null}>({
    status: settings.whatsapp?.whatsappStatus || 'DISCONNECTED',
    qr: settings.whatsapp?.whatsappQrCode || null,
    number: settings.whatsapp?.whatsappNumber || null
  });

  useEffect(() => {
    if (activeTab === 'whatsapp' && user?.tenantId) {
      const pollFastStatus = async () => {
        try {
          const res = await fetch(`http://localhost:3001/api/sessions/${user.tenantId}/status`, {
            headers: { 'Authorization': 'Bearer gestorjet_secret_key_2026' }
          });
          const data = await res.json();
          if (data.success) {
            setFastWhatsappStatus({ status: data.status, qr: data.qr, number: data.number });
            // Sincroniza com o state global silenciosamente se houver divergência grave
            if (data.status === 'CONNECTED' && settings.whatsapp?.whatsappStatus !== 'CONNECTED') {
              updateSettings({ whatsapp: { whatsappStatus: 'CONNECTED', whatsappNumber: data.number, whatsappQrCode: null } }, true);
            }
          }
        } catch (e) {}
      };
      
      pollFastStatus();
      const interval = setInterval(pollFastStatus, 1500); // Polling a cada 1.5s
      return () => clearInterval(interval);
    }
  }, [activeTab, user?.tenantId, settings.whatsapp?.whatsappStatus]);

  // Link State
  const [slug, setSlug] = useState("");
  const [customerLinkEnabled, setCustomerLinkEnabled] = useState(false);

  useEffect(() => {
    if (user?.tenantId) {
      getTenantConfig(user.tenantId).then(res => {
        if (res.success && res.data) {
          setSlug(res.data.slug || "");
          setCustomerLinkEnabled(res.data.customerLinkEnabled);
        }
      });
    }
  }, [user?.tenantId]);

  // Custom Toast State
  const [toastMessage, setToastMessage] = useState<{title: string, error: boolean} | null>(null);
  const showToast = (title: string, error: boolean = false) => {
    setToastMessage({title, error});
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (type === 'number' ? parseFloat(value) || 0 : value)
    }));
  };

  // Polling automático para atualizar o QR Code quando estiver CONNECTING
  useEffect(() => {
    if (settings.whatsapp?.whatsappStatus === 'CONNECTING') {
      const interval = setInterval(() => {
        getSettings(user?.tenantId || '').then((res) => {
          if (res.success && res.data?.whatsapp?.whatsappStatus === 'QR_READY') {
            updateSettings({ whatsapp: res.data.whatsapp }, true);
            clearInterval(interval);
          }
        });
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [settings.whatsapp?.whatsappStatus, user?.tenantId, updateSettings]);

  const compressImage = (file: File, maxSize: number): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          
          if (width > height && width > maxSize) {
            height *= maxSize / width;
            width = maxSize;
          } else if (height > maxSize) {
            width *= maxSize / height;
            height = maxSize;
          }
          
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/webp', 0.8));
        };
        if (e.target?.result) img.src = e.target.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && (file.type === "image/png" || file.type === "image/jpeg" || file.type === "image/webp")) {
      const compressed = await compressImage(file, 400);
      setFormData(prev => ({ ...prev, storeLogo: compressed }));
    } else if (file) {
      showToast("Por favor, selecione apenas imagens (PNG, JPG, WEBP).", true);
    }
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && (file.type === "image/png" || file.type === "image/jpeg" || file.type === "image/webp")) {
      const compressed = await compressImage(file, 800);
      setFormData(prev => ({ ...prev, storeBanner: compressed }));
    } else if (file) {
      showToast("Por favor, selecione apenas imagens (PNG, JPG, WEBP).", true);
    }
  };

  const handleAddNeighborhood = () => {
    setFormData(prev => ({
      ...prev,
      neighborhoods: [...prev.neighborhoods, { id: Math.random().toString(), name: "", fee: 0 }]
    }));
  };

  const handleRemoveNeighborhood = (id: string) => {
    setFormData(prev => ({
      ...prev,
      neighborhoods: prev.neighborhoods.filter(n => n.id !== id)
    }));
  };

  const handleNeighborhoodChange = (id: string, field: 'name' | 'fee', value: string | number) => {
    setFormData(prev => ({
      ...prev,
      neighborhoods: prev.neighborhoods.map(n => n.id === id ? { ...n, [field]: value } : n)
    }));
  };

  const handleScheduleChange = (dayIndex: number, field: 'isOpen' | 'openTime' | 'closeTime', value: boolean | string) => {
    setFormData(prev => {
      const exists = prev.schedule.some(d => d.dayOfWeek === dayIndex);
      if (!exists) {
        return {
          ...prev,
          schedule: [
            ...prev.schedule,
            { dayOfWeek: dayIndex, isOpen: false, openTime: '00:00', closeTime: '00:00', [field]: value }
          ]
        };
      }
      return {
        ...prev,
        schedule: prev.schedule.map(d => d.dayOfWeek === dayIndex ? { ...d, [field]: value } : d)
      };
    });
  };

  const handleManualOverrideChange = (override: boolean, status?: 'OPEN' | 'CLOSED') => {
    setFormData(prev => ({
      ...prev,
      manualOverride: override,
      manualStatus: status || prev.manualStatus
    }));
  };

  const handleSave = async () => {
    if (formData.bankAgency && !/^\d+/.test(formData.bankAgency)) {
      showToast("Agência bancária em formato inválido. Preencha apenas os números e dígito.", true);
      return;
    }
    if (formData.bankAccount && !/^\d+/.test(formData.bankAccount)) {
      showToast("Conta bancária em formato inválido. Preencha apenas os números e dígito.", true);
      return;
    }
    
    setIsSaving(true);
    try {
      await updateSettings(formData);
      showToast("Configurações salvas com sucesso!");
    } catch (e) {
      showToast("Erro ao salvar configurações. Tente novamente.", true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      showToast("A senha atual é obrigatória.", true);
      return;
    }
    if (newPassword && newPassword !== confirmPassword) {
      showToast("A nova senha e a confirmação não conferem.", true);
      return;
    }
    if (!user) return;

    setIsSavingAccount(true);
    const res = await updateUserCredentials(user.tenantId, user.email, currentPassword, accountEmail, newPassword);
    setIsSavingAccount(false);

    if (res.success) {
      showToast("Conta atualizada com sucesso!");
      updateSessionEmail(accountEmail);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } else {
      showToast(res.error || "Erro ao atualizar conta.", true);
    }
  };

  const handleSaveLink = async () => {
    if (!user?.tenantId) return;
    setIsSavingLink(true);
    const res = await updateTenantConfig(user.tenantId, slug, customerLinkEnabled);
    setIsSavingLink(false);
    if (res.success) {
      showToast("Link atualizado com sucesso!");
    } else {
      showToast(res.error || "Erro ao atualizar link.", true);
    }
  };

  const copyToClipboard = async (isLocal: boolean = false) => {
    const baseUrl = isLocal 
      ? `${window.location.origin}` 
      : 'https://pedidos.gestorjet.com.br';
    
    const url = `${baseUrl}/${slug}`;
    
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        // Fallback for insecure origins (like local IP addresses)
        const textArea = document.createElement("textarea");
        textArea.value = url;
        textArea.style.position = "fixed";
        textArea.style.left = "-999999px";
        textArea.style.top = "-999999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
          document.execCommand('copy');
        } catch (err) {
          showToast("Não foi possível copiar automaticamente. Selecione e copie manualmente: " + url, true);
          textArea.remove();
          return;
        }
        textArea.remove();
      }
      setLinkCopied(true);
      showToast("Link copiado para a área de transferência!");
      setTimeout(() => setLinkCopied(false), 3000);
    } catch (err) {
      showToast("Erro ao copiar o link.", true);
    }
  };

  const handleConnectUSB = async () => {
    try {
      const success = await connectPrinter();
      if (success) {
        showToast("Impressora conectada com sucesso!");
      }
    } catch (e: any) {
      showToast("Falha ao conectar impressora: " + (e.message || "Sem permissão ou cabo desconectado."), true);
      console.error(e);
    }
  };

  const tabs = [
    { id: 'whatsapp' as TabId, label: 'WHATSAPP', icon: MessageCircle },
    { id: 'printer' as TabId, label: 'IMPRESSORA', icon: Printer },
    { id: 'schedule' as TabId, label: 'HORÁRIOS', icon: Clock },
    { id: 'neighborhoods' as TabId, label: 'BAIRROS', icon: MapPin },
    { id: 'address' as TabId, label: 'ENDEREÇO', icon: Store },
    { id: 'financial' as TabId, label: 'FINANCEIRO E CONTA', icon: Shield },
    { id: 'link' as TabId, label: 'LINK E CARDÁPIO', icon: Store },
  ];

  return (
    <div className="flex flex-col h-full font-sans w-full bg-background overflow-hidden">
      
      {/* Cabeçalho e Tabs (Estáticos) */}
      <div className="px-2 pt-6 pb-4 shrink-0 flex flex-col gap-5 z-10">
        <h2 className="text-[22px] font-bold text-foreground">Configurações</h2>
        
        {/* Barra de Navegação (Tabs) Minimalista */}
        <div className="flex border-b border-border/40 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden w-full">
          <div className="flex gap-6 w-max">
            {tabs.map(tab => {
              const isActive = activeTab === tab.id;
              return (
                <button 
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "flex items-center gap-2 pb-3 pt-2 text-[13px] font-semibold transition-all border-b-2 relative whitespace-nowrap",
                    isActive 
                      ? "text-primary border-primary" 
                      : "text-muted-foreground border-transparent hover:text-foreground hover:border-border/60"
                  )}
                >
                  <tab.icon size={16} strokeWidth={isActive ? 2.5 : 2} />
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Área de Conteúdo (Scrollável Elegante) */}
      <div className="flex-1 flex flex-col pt-4 pb-2 min-h-0 px-2 sm:px-4">
        <div className="w-full flex-1 flex flex-col overflow-x-hidden overflow-y-auto scroll-smooth [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-border/30 hover:[&::-webkit-scrollbar-thumb]:bg-border/60 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent pr-2 pb-4">
          <AnimatePresence mode="wait">
            
            {activeTab === 'link' && (
              <motion.div key="link" initial={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} transition={{ duration: 0.2, ease: "easeOut" }} className="w-full max-w-[1600px] mx-auto transform-gpu">
                <h3 className="text-[15px] font-extrabold text-foreground uppercase tracking-wide mb-1">Link do Cardápio Digital</h3>
                <p className="text-muted-foreground text-sm mb-4">Personalize e gerencie o acesso exclusivo dos seus clientes.</p>
                
                <div className="border-t border-border/50 pt-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Coluna Esquerda: Configuração e Links */}
                  <div className="space-y-3">
                    <div className="bg-card border border-border/40 shadow-sm rounded-md p-4">
                      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-3 block">Identificador do Cardápio (URL)</label>
                      <div className="flex flex-col md:flex-row gap-3">
                        <div className="flex-1 flex bg-muted/10 border border-border/30 rounded-md overflow-hidden focus-within:border-primary focus-within:ring-1 focus-within:ring-primary transition-all">
                          <span className="bg-muted/50 text-muted-foreground px-4 py-2 text-sm font-medium border-r border-border/60 flex items-center hidden sm:flex">
                            pedidos.gestorjet.com.br/
                          </span>
                          <input 
                            type="text" 
                            value={slug} 
                            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-'))}
                            placeholder="nome-do-seu-restaurante" 
                            className="flex-1 px-4 py-2 text-sm font-bold text-foreground outline-none bg-transparent" 
                          />
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-3 leading-relaxed max-w-2xl">
                        Escolha o nome que aparecerá no link do seu cardápio. Evite espaços, acentos ou caracteres especiais.
                      </p>
                    </div>

                    <div className="space-y-2">
                      {/* Link Oficial */}
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-muted/10 border border-border/30 rounded-md gap-4 group">
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-bold text-primary uppercase tracking-wider mb-1">Link Oficial (Público)</p>
                          <a 
                            href={`https://pedidos.gestorjet.com.br/${slug}`} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-[13px] font-medium text-foreground break-all hover:text-primary hover:underline transition-colors flex items-center gap-1.5"
                          >
                            https://pedidos.gestorjet.com.br/{slug || '...'}
                            <ExternalLink size={12} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                          </a>
                        </div>
                        <button 
                          onClick={() => copyToClipboard(false)}
                          disabled={!slug}
                          className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md font-bold text-xs transition-all disabled:opacity-50 flex items-center gap-2 shrink-0"
                        >
                          <Save size={14} /> Copiar Oficial
                        </button>
                      </div>

                      {/* Link de Teste Local */}
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-background/50 border border-border/40 rounded-md gap-4 group">
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Link de Teste (Para seu celular na mesma rede)</p>
                          <a 
                            href={`${typeof window !== 'undefined' ? window.location.origin : ''}/${slug}`} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-[13px] font-medium text-muted-foreground break-all hover:text-foreground hover:underline transition-colors flex items-center gap-1.5"
                          >
                            {typeof window !== 'undefined' ? window.location.origin : ''}/{slug || '...'}
                            <ExternalLink size={12} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                          </a>
                        </div>
                        <button 
                          onClick={() => copyToClipboard(true)}
                          disabled={!slug}
                          className="bg-muted text-foreground hover:bg-muted/80 px-4 py-2 rounded-md font-bold text-xs transition-all disabled:opacity-50 flex items-center gap-2 shrink-0"
                        >
                          <Save size={14} /> Copiar p/ Teste
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Coluna Direita: Status e Salvar */}
                  <div className="space-y-2">
                    <div className="bg-card border border-border/40 shadow-sm rounded-md p-4">
                      <div className="flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                          <h4 className="text-[14px] font-bold text-foreground">Status do Cardápio Público</h4>
                          <label className="relative inline-flex items-center cursor-pointer shrink-0">
                            <input type="checkbox" className="sr-only peer" checked={customerLinkEnabled} onChange={(e) => setCustomerLinkEnabled(e.target.checked)} />
                            <div className="w-14 h-7 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-emerald-500"></div>
                          </label>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          Se desativado, os clientes que acessarem o seu link verão uma tela de "Restaurante Indisponível" e não poderão visualizar produtos ou fazer pedidos. Use isso caso precise pausar suas operações completamente.
                        </p>
                      </div>
                    </div>

                    <div className="pt-2">
                      <button onClick={handleSaveLink} disabled={isSavingLink} className="w-full bg-foreground text-background py-2 rounded-md text-sm font-bold uppercase tracking-wider hover:bg-foreground/90 transition-colors disabled:opacity-70 flex items-center justify-center gap-2">
                        <Save size={18} />
                        {isSavingLink ? "Salvando..." : "Salvar Configurações de Link"}
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'schedule' && (
              <motion.div key="schedule" initial={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} transition={{ duration: 0.2, ease: "easeOut" }} className="w-full max-w-[1600px] mx-auto transform-gpu">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="text-[15px] font-extrabold text-foreground uppercase tracking-wide mb-2">Horários de Funcionamento</h3>
                    <p className="text-muted-foreground text-sm">Configure os dias e horários de atendimento da sua loja.</p>
                  </div>
                  <button onClick={handleSave} disabled={isSaving} className="bg-foreground text-background px-8 py-2 rounded-md text-sm font-bold uppercase tracking-wider hover:bg-foreground/90 transition-colors disabled:opacity-70 flex items-center gap-2">
                    <Save size={18} />
                    {isSaving ? "Salvando..." : "Salvar Configurações"}
                  </button>
                </div>
                
                {/* Controle Manual */}
                <div className="bg-card border border-border/40 shadow-sm rounded-md p-5 mb-4">
                  <h4 className="text-[12px] font-bold text-foreground uppercase tracking-wider mb-4">Controle Manual (Sobrescrever Horário)</h4>
                  
                  <div className="flex items-center gap-4">
                    <button 
                      onClick={() => handleManualOverrideChange(false)}
                      className={cn("flex-1 py-2 rounded-md text-sm font-bold border transition-colors", !formData.manualOverride ? "bg-foreground text-background border-foreground" : "bg-card text-muted-foreground border-border hover:bg-muted/50")}
                    >
                      Automático (Seguir Horários)
                    </button>
                    <button 
                      onClick={() => handleManualOverrideChange(true, 'OPEN')}
                      className={cn("flex-1 py-2 rounded-md text-sm font-bold border transition-colors", formData.manualOverride && formData.manualStatus === 'OPEN' ? "bg-foreground text-background border-foreground" : "bg-card text-muted-foreground border-border hover:bg-muted/50")}
                    >
                      Forçar Aberto
                    </button>
                    <button 
                      onClick={() => handleManualOverrideChange(true, 'CLOSED')}
                      className={cn("flex-1 py-2 rounded-md text-sm font-bold border transition-colors", formData.manualOverride && formData.manualStatus === 'CLOSED' ? "bg-foreground text-background border-foreground" : "bg-card text-muted-foreground border-border hover:bg-muted/50")}
                    >
                      Forçar Fechado
                    </button>
                  </div>
                  {formData.manualOverride && (
                    <p className="text-xs text-muted-foreground mt-3 font-medium">O controle manual está ativo. Os horários programados abaixo serão ignorados.</p>
                  )}
                </div>

                <AnimatePresence initial={false}>
                  {!formData.manualOverride && (
                    <motion.div key="weekly-schedule-panel" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                      <div className="border-t border-border/50 pt-6">
                        <h4 className="text-[12px] font-bold text-muted-foreground uppercase tracking-wider mb-4">Programação Semanal</h4>
                        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
                        {['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'].map((dayName, idx) => {
                          const dayConfig = formData.schedule.find(s => s.dayOfWeek === idx) || { dayOfWeek: idx, isOpen: false, openTime: '00:00', closeTime: '00:00' };
                          return (
                            <div key={idx} className={cn("flex items-center gap-4 p-4 rounded-md border transition-colors", dayConfig.isOpen ? "bg-card border-border shadow-sm" : "bg-muted/30 border-border/40 opacity-70")}>
                              
                              <label className="flex items-center gap-3 cursor-pointer w-40 shrink-0">
                                <input 
                                  type="checkbox" 
                                  checked={dayConfig.isOpen} 
                                  onChange={(e) => handleScheduleChange(idx, 'isOpen', e.target.checked)} 
                                  className="w-5 h-5 rounded border-border text-primary focus:ring-primary" 
                                />
                                <span className={cn("font-bold text-sm", dayConfig.isOpen ? "text-foreground" : "text-muted-foreground line-through")}>{dayName}</span>
                              </label>

                              <div className="flex-1 flex items-center gap-3">
                                <input 
                                  type="time" 
                                  disabled={!dayConfig.isOpen}
                                  value={dayConfig.openTime}
                                  onChange={(e) => handleScheduleChange(idx, 'openTime', e.target.value)}
                                  className="flex-1 bg-muted/10 border border-border/30 rounded-md px-4 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none disabled:bg-muted/50 disabled:text-muted-foreground font-bold" 
                                />
                                <span className="text-muted-foreground font-bold text-xs uppercase">até</span>
                                <input 
                                  type="time" 
                                  disabled={!dayConfig.isOpen}
                                  value={dayConfig.closeTime}
                                  onChange={(e) => handleScheduleChange(idx, 'closeTime', e.target.value)}
                                  className="flex-1 bg-muted/10 border border-border/30 rounded-md px-4 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none disabled:bg-muted/50 disabled:text-muted-foreground font-bold" 
                                />
                              </div>
                            </div>
                          );
                        })}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}

            {activeTab === 'financial' && (
              <motion.div key="financial" initial={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} transition={{ duration: 0.2, ease: "easeOut" }} className="w-full max-w-[1600px] mx-auto transform-gpu grid grid-cols-1 xl:grid-cols-2 gap-4">
                
                {/* Bloco Financeiro */}
                <div className="flex flex-col">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="text-[15px] font-extrabold text-foreground uppercase tracking-wide flex items-center gap-2 mb-1">
                        <DollarSign size={18} className="text-emerald-500" />
                        Configuração Bancária
                      </h3>
                      <p className="text-muted-foreground text-xs">Dados para recebimentos de pagamentos</p>
                    </div>
                    <button onClick={handleSave} disabled={isSaving} className="bg-foreground text-background px-6 py-2.5 rounded-md text-[12px] font-bold uppercase tracking-wider hover:bg-foreground/90 transition-colors disabled:opacity-70 flex items-center gap-2">
                      <Save size={16} />
                      {isSaving ? "Salvando..." : "Salvar Banco"}
                    </button>
                  </div>
                  
                  <div className="border-t border-border/50 pt-4 flex-1 flex flex-col">
                    <div className="flex flex-col gap-4 flex-1">
                      <div className="bg-card border border-border/40 shadow-sm rounded-md p-4 space-y-2">
                        <h4 className="text-[12px] font-bold text-foreground uppercase tracking-wider">Dados da Conta</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                          <div>
                            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Banco</label>
                            <input type="text" name="bankName" value={formData.bankName} onChange={handleChange} placeholder="Nome do banco" className="w-full bg-muted/10 border border-border/30 rounded-md px-4 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-foreground font-medium" />
                          </div>
                          
                          <div>
                            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Agência</label>
                            <input type="text" name="bankAgency" value={formData.bankAgency} onChange={handleChange} placeholder="0000" className="w-full bg-muted/10 border border-border/30 rounded-md px-4 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-foreground font-medium" />
                          </div>
                          
                          <div>
                            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Conta</label>
                            <input type="text" name="bankAccount" value={formData.bankAccount} onChange={handleChange} placeholder="0000000-0" className="w-full bg-muted/10 border border-border/30 rounded-md px-4 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-foreground font-medium" />
                          </div>
                        </div>
                      </div>

                      <div className="bg-card border border-border/40 shadow-sm rounded-md p-4 space-y-2 flex-1">
                        <h4 className="text-[12px] font-bold text-foreground uppercase tracking-wider">Recebimentos via PIX</h4>
                        <div>
                          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Chave PIX principal</label>
                          <div className="flex gap-3 w-full max-w-lg">
                            <input type="text" name="pixKey" value={formData.pixKey} onChange={handleChange} placeholder="Sua chave PIX..." className="flex-1 bg-muted/10 border border-border/30 rounded-md px-4 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-foreground font-medium" />
                            <button onClick={() => setFormData(prev => ({...prev, pixKey: ''}))} className="bg-rose-500/10 text-rose-500 px-4 rounded-md hover:bg-rose-500/20 transition-colors flex items-center justify-center shrink-0">
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bloco Conta e Segurança */}
                <div className="flex flex-col">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="text-[15px] font-extrabold text-foreground uppercase tracking-wide flex items-center gap-2 mb-1">
                        <Shield size={18} className="text-primary" />
                        Conta e Segurança
                      </h3>
                      <p className="text-muted-foreground text-xs">Credenciais de acesso ao sistema.</p>
                    </div>
                    <button onClick={handleSaveAccount} disabled={isSavingAccount} className="bg-primary text-primary-foreground px-6 py-2.5 rounded-md text-[12px] font-bold uppercase tracking-wider hover:bg-primary/90 transition-colors disabled:opacity-70 flex items-center gap-2">
                      <Save size={16} />
                      {isSavingAccount ? "Salvando..." : "Salvar Conta"}
                    </button>
                  </div>

                  <form onSubmit={handleSaveAccount} className="border-t border-border/50 pt-4 flex-1">
                    <div className="flex flex-col gap-4">
                      <div className="bg-card border border-border/40 shadow-sm rounded-md p-4 space-y-2">
                        <h4 className="text-[12px] font-bold text-foreground uppercase tracking-wider">Dados Principais</h4>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                          <div>
                            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">E-mail de Login</label>
                            <input 
                              type="email" 
                              required
                              value={accountEmail} 
                              onChange={(e) => setAccountEmail(e.target.value)}
                              className="w-full bg-muted/10 border border-border/30 rounded-md px-4 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-medium text-foreground" 
                            />
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Senha Atual</label>
                            <input 
                              type="password" 
                              required
                              placeholder="Digite a senha atual"
                              value={currentPassword} 
                              onChange={(e) => setCurrentPassword(e.target.value)}
                              className="w-full bg-muted/10 border border-border/30 rounded-md px-4 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-medium text-foreground" 
                            />
                          </div>
                        </div>
                      </div>

                      <div className="bg-card border border-border/40 shadow-sm rounded-md p-4 space-y-2">
                        <h4 className="text-[12px] font-bold text-foreground uppercase tracking-wider">Alterar Senha (Opcional)</h4>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                          <div>
                            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Nova Senha</label>
                            <input 
                              type="password" 
                              placeholder="Deixe em branco"
                              value={newPassword} 
                              onChange={(e) => setNewPassword(e.target.value)}
                              className="w-full bg-muted/10 border border-border/30 rounded-md px-4 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-medium text-foreground" 
                            />
                          </div>

                          <AnimatePresence>
                            {newPassword && (
                              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.2 }}>
                                <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Confirmar Nova Senha</label>
                                <input 
                                  type="password" 
                                  required
                                  placeholder="Repita a senha"
                                  value={confirmPassword} 
                                  onChange={(e) => setConfirmPassword(e.target.value)}
                                  className={cn("w-full bg-background border rounded-md px-4 py-2.5 text-sm outline-none transition-all font-medium text-foreground", confirmPassword !== newPassword && confirmPassword ? "border-rose-500/50 focus:border-rose-500 focus:ring-1 focus:ring-rose-500" : "border-border/60 focus:border-primary focus:ring-1 focus:ring-primary")} 
                                />
                                {confirmPassword !== newPassword && confirmPassword && (
                                  <p className="text-[10px] text-rose-500 mt-1.5 font-bold uppercase tracking-wider">Senhas não coincidem</p>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    </div>
                  </form>
                </div>
              </motion.div>
            )}

            {activeTab === 'address' && (
              <motion.div key="address" initial={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} transition={{ duration: 0.2, ease: "easeOut" }} className="w-full max-w-[1600px] mx-auto transform-gpu">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="text-[15px] font-extrabold text-foreground uppercase tracking-wide mb-2">Dados da Unidade</h3>
                    <p className="text-muted-foreground text-sm">Informações de identificação do estabelecimento</p>
                  </div>
                  <button onClick={handleSave} disabled={isSaving} className="bg-foreground text-background px-8 py-2 rounded-md text-sm font-bold uppercase tracking-wider hover:bg-foreground/90 transition-colors disabled:opacity-70 flex items-center gap-2">
                    <Save size={18} />
                    {isSaving ? "Salvando..." : "Salvar Configurações"}
                  </button>
                </div>
                
                <div className="border-t border-border/50 pt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Coluna 1: Imagens */}
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row gap-5 p-5 bg-card border border-border/40 shadow-sm rounded-md">
                      <div className="w-20 h-20 rounded-md bg-card border border-border flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
                        {formData.storeLogo ? (
                          <img src={formData.storeLogo} alt="Logo" className="w-full h-full object-contain" />
                        ) : (
                          <ImageIcon className="text-muted-foreground/30" size={32} />
                        )}
                      </div>
                      <div className="flex-1">
                        <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Logomarca</label>
                        <label className="bg-card border border-border hover:border-primary cursor-pointer px-5 py-2.5 rounded-md text-sm font-bold text-foreground transition-colors flex items-center justify-center gap-2 max-w-[220px]">
                          <Upload size={16} /> Escolher Arquivo
                          <input type="file" accept="image/png, image/jpeg, image/webp" onChange={handleLogoUpload} className="hidden" />
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-5 p-5 bg-card border border-border/40 shadow-sm rounded-md">
                      <div className="w-32 h-20 rounded-md bg-card border border-border flex items-center justify-center shrink-0 overflow-hidden shadow-sm relative">
                        {formData.storeBanner ? (
                          <img src={formData.storeBanner} alt="Banner" className="w-full h-full object-cover" />
                        ) : (
                          <ImageIcon className="text-muted-foreground/30" size={32} />
                        )}
                      </div>
                      <div className="flex-1">
                        <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Banner Principal (Capa)</label>
                        <label className="bg-card border border-border hover:border-primary cursor-pointer px-5 py-2.5 rounded-md text-sm font-bold text-foreground transition-colors flex items-center justify-center gap-2 max-w-[220px]">
                          <Upload size={16} /> Escolher Imagem
                          <input type="file" accept="image/png, image/jpeg, image/webp" onChange={handleBannerUpload} className="hidden" />
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Coluna 2: Dados Texto */}
                  <div className="space-y-3">
                    <div className="bg-card border border-border/40 shadow-sm rounded-md p-4">
                      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-3 block">Nome da Unidade</label>
                      <input type="text" name="storeName" value={formData.storeName} onChange={handleChange} placeholder="Ex: GestorJet Burger" className="w-full bg-muted/10 border border-border/30 rounded-md px-4 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-foreground font-medium" />
                    </div>
                    <div className="bg-card border border-border/40 shadow-sm rounded-md p-4">
                      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-3 block">Endereço Completo</label>
                      <input type="text" name="storeAddress" value={formData.storeAddress} onChange={handleChange} placeholder="Av. Principal, 1000 - Centro" className="w-full bg-muted/10 border border-border/30 rounded-md px-4 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-foreground font-medium" />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'whatsapp' && (
              <motion.div key="whatsapp" initial={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} transition={{ duration: 0.2, ease: "easeOut" }} className="w-full max-w-[1600px] mx-auto transform-gpu">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-start gap-3">
                    <MessageCircle className="w-8 h-8 text-foreground shrink-0" />
                    <div>
                      <h3 className="text-[15px] font-extrabold text-foreground uppercase tracking-wide">Automação de WhatsApp</h3>
                    </div>
                  </div>
                  <button onClick={handleSave} disabled={isSaving} className="bg-foreground text-background px-8 py-2 rounded-md text-sm font-bold uppercase tracking-wider hover:bg-foreground/90 transition-colors disabled:opacity-70 flex items-center gap-2">
                    <Save size={18} />
                    {isSaving ? "Salvando..." : "Salvar Configurações"}
                  </button>
                </div>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 border-t border-border/50 pt-4">
                  {/* Container Principal do Conector - Design Sênior */}
                  <div className="bg-card border border-border/40 shadow-sm rounded-md p-4 flex flex-col gap-4">
                    {/* Ações e Status */}
                    <div className="flex flex-col flex-1">
                      <h4 className="text-[12px] font-bold text-foreground uppercase tracking-widest mb-4">Status da Integração</h4>
                      
                      <div className="flex items-center gap-3 mb-4">
                        {fastWhatsappStatus.status === 'CONNECTED' ? (
                          <><div className="w-2 h-2 rounded-full bg-emerald-500/80 shadow-[0_0_8px_rgba(16,185,129,0.3)]"></div> <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Ativo</span></>
                        ) : fastWhatsappStatus.status === 'CONNECTING' ? (
                          <><div className="w-2 h-2 rounded-full bg-amber-500/80 animate-pulse"></div> <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Processando...</span></>
                        ) : fastWhatsappStatus.status === 'QR_READY' ? (
                          <><div className="w-2 h-2 rounded-full bg-blue-500/80 animate-pulse"></div> <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Aguardando leitura</span></>
                        ) : (
                          <><div className="w-2 h-2 rounded-full bg-zinc-600/50"></div> <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Inativo</span></>
                        )}
                      </div>

                      <div className="flex-1">
                        {fastWhatsappStatus.status === 'CONNECTED' ? (
                          <div className="mb-4">
                            <p className="text-xs text-muted-foreground">O sistema está enviando mensagens pelo número:</p>
                            <p className="text-[15px] font-bold text-foreground mt-1 tracking-wide">{fastWhatsappStatus.number}</p>
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground leading-relaxed mb-4 max-w-[280px]">
                            Conecte seu aparelho celular para ativar o envio automático de mensagens.
                          </p>
                        )}
                      </div>

                      {fastWhatsappStatus.status === 'DISCONNECTED' || !fastWhatsappStatus.status ? (
                        <button 
                          onClick={() => {
                            setFastWhatsappStatus({ status: 'CONNECTING', qr: null, number: null });
                            showToast("Iniciando serviço do WhatsApp... Aguarde o QR Code.");
                            fetch(`http://localhost:3001/api/sessions/${user?.tenantId}/start`, { 
                              method: 'POST',
                              headers: { 'Authorization': 'Bearer gestorjet_secret_key_2026' }
                            }).catch(e => {
                              showToast("Falha ao comunicar com o servidor. Tente novamente.", true);
                              setFastWhatsappStatus({ status: 'DISCONNECTED', qr: null, number: null });
                            });
                            updateSettings({ whatsapp: { whatsappStatus: 'CONNECTING', whatsappNumber: null, whatsappQrCode: null } }, true);
                          }} 
                          className="w-full flex items-center justify-center gap-3 bg-foreground text-background py-2 rounded-md text-[12px] font-bold uppercase tracking-widest hover:bg-foreground/90 transition-colors shadow-md"
                        >
                          <QrCode className="w-4 h-4" />
                          Conectar Dispositivo
                        </button>
                      ) : (
                        <button 
                          onClick={() => {
                            setFastWhatsappStatus({ status: 'DISCONNECTED', qr: null, number: null });
                            updateSettings({ whatsapp: { whatsappStatus: 'DISCONNECTED', whatsappNumber: null, whatsappQrCode: null } }, true);
                            showToast("Aparelho desconectado com sucesso.");
                            fetch(`http://localhost:3001/api/sessions/${user?.tenantId}`, { 
                              method: 'DELETE',
                              headers: { 'Authorization': 'Bearer gestorjet_secret_key_2026' }
                            }).catch(e => showToast("Aviso: Falha ao confirmar desconexão no servidor.", true));
                          }} 
                          className="w-full flex items-center justify-center gap-3 bg-muted/10 border border-border/30 text-muted-foreground py-2 rounded-md text-[12px] font-bold uppercase tracking-widest hover:border-destructive/40 hover:text-destructive hover:bg-destructive/10 transition-colors"
                        >
                          Desconectar Aparelho
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-4">
                    {/* Display Visual (QR ou Status) */}
                    <div className="flex-1 border border-border/40 bg-muted/10 rounded-md p-4 flex flex-col items-center justify-center min-h-[160px]">
                      {fastWhatsappStatus.status === 'QR_READY' && fastWhatsappStatus.qr ? (
                        <div className="text-center flex flex-col items-center animate-in fade-in zoom-in duration-500">
                          <div className="p-2 bg-white rounded-md mb-4 shadow-2xl">
                            <img src={`https://quickchart.io/qr?text=${encodeURIComponent(fastWhatsappStatus.qr)}&size=160&margin=0`} alt="QR Code" className="w-40 h-40" />
                          </div>
                          <h5 className="text-[13px] font-bold text-foreground">Escaneie o código QR</h5>
                          <p className="text-xs text-zinc-500 mt-1">Aponte a câmera do WhatsApp</p>
                        </div>
                      ) : fastWhatsappStatus.status === 'CONNECTED' ? (
                        <div className="text-center flex flex-col items-center animate-in fade-in zoom-in duration-500">
                          <div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center mb-4">
                            <Smartphone className="w-8 h-8 text-emerald-500" />
                          </div>
                          <h5 className="text-[14px] font-bold text-foreground">Dispositivo Conectado</h5>
                          <p className="text-xs text-zinc-500 mt-1 max-w-[260px]">O fluxo de automação está rodando 100% no servidor.</p>
                        </div>
                      ) : fastWhatsappStatus.status === 'CONNECTING' ? (
                        <div className="text-center flex flex-col items-center animate-in fade-in zoom-in duration-500">
                          <div className="w-16 h-16 rounded-full bg-amber-500/10 flex items-center justify-center mb-4">
                            <QrCode className="w-8 h-8 text-amber-500 animate-pulse" />
                          </div>
                          <h5 className="text-[14px] font-bold text-foreground">Iniciando Serviço</h5>
                          <p className="text-xs text-zinc-500 mt-1 max-w-[260px]">Aguarde alguns segundos...</p>
                        </div>
                      ) : (
                        <div className="text-center flex flex-col items-center opacity-40">
                          <Smartphone className="w-16 h-16 text-zinc-400 mb-3" />
                          <h5 className="text-[14px] font-bold text-zinc-300">Nenhum aparelho conectado</h5>
                        </div>
                      )}
                    </div>

                    {/* Input Cardápio */}
                    <div className="bg-card border border-border/40 shadow-sm rounded-md p-4">
                      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Telefone de Contato Público (Site)</label>
                      <input type="text" name="storePhone" value={formData.storePhone} onChange={handleChange} className="w-full bg-muted/10 border border-border/30 rounded-md px-4 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-foreground font-medium" placeholder="Ex: 11999999999" />
                      <p className="text-[11px] text-muted-foreground mt-2 font-medium">Exibido no Cardápio Digital. Não interfere no robô.</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'neighborhoods' && (
              <motion.div key="neighborhoods" initial={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} transition={{ duration: 0.2, ease: "easeOut" }} className="w-full max-w-[1600px] mx-auto transform-gpu">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="text-[15px] font-extrabold text-foreground uppercase tracking-wide mb-2">Bairros e Taxas de Entrega</h3>
                    <p className="text-muted-foreground text-sm">Gerencie os custos de delivery por região</p>
                  </div>
                  <button onClick={handleSave} disabled={isSaving} className="bg-foreground text-background px-8 py-2 rounded-md text-sm font-bold uppercase tracking-wider hover:bg-foreground/90 transition-colors disabled:opacity-70 flex items-center gap-2">
                    <Save size={18} />
                    {isSaving ? "Salvando..." : "Salvar Configurações"}
                  </button>
                </div>
                
                <div className="border-t border-border/50 pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-[14px] font-bold text-foreground">Regiões Atendidas</h4>
                    <button onClick={handleAddNeighborhood} className="text-[12px] font-bold text-primary flex items-center gap-1 hover:text-primary/80 transition-colors bg-primary/10 px-4 py-2 rounded-md">
                      <Plus size={14} strokeWidth={3} /> Adicionar Região
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4 max-h-[400px] overflow-y-auto pr-2 pb-4">
                    {formData.neighborhoods.map((n, idx) => (
                      <div key={n.id} className="flex gap-3 bg-muted/20 p-4 rounded-md border border-border/50">
                        <input 
                          type="text" 
                          placeholder="Nome do Bairro" 
                          value={n.name} 
                          onChange={(e) => handleNeighborhoodChange(n.id, 'name', e.target.value)}
                          className="flex-1 bg-muted/10 border border-border/30 rounded-md px-4 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-foreground font-medium" 
                        />
                        <div className="relative w-28 shrink-0">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-muted-foreground">R$</span>
                          <input 
                            type="number" 
                            step="0.50"
                            value={n.fee} 
                            onChange={(e) => handleNeighborhoodChange(n.id, 'fee', parseFloat(e.target.value) || 0)}
                            className="w-full pl-8 pr-3 py-2 bg-muted/10 border border-border/30 rounded-md text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-foreground font-bold" 
                          />
                        </div>
                        <button onClick={() => handleRemoveNeighborhood(n.id)} className="px-3 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 rounded-md transition-colors flex items-center justify-center shrink-0">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                    {formData.neighborhoods.length === 0 && (
                      <div className="col-span-full">
                        <p className="text-sm text-muted-foreground italic">Nenhum bairro cadastrado.</p>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 mt-4 border-t border-border/50 grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">
                        Taxa Padrão (Bairros Não Listados)
                      </label>
                      <div className="relative w-full max-w-[200px]">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[13px] font-bold text-muted-foreground">R$</span>
                        <input type="number" step="0.50" name="defaultDeliveryFee" value={formData.defaultDeliveryFee} onChange={handleChange} className="w-full bg-muted/10 border border-border/30 rounded-md pl-10 pr-4 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-foreground font-bold" />
                      </div>
                    </div>
                    
                    <div className="flex flex-col justify-center">
                      <label className="flex items-center gap-3 cursor-pointer p-4 bg-card border border-border/40 shadow-sm rounded-md">
                        <input type="checkbox" name="autoAcceptOrders" checked={formData.autoAcceptOrders} onChange={handleChange} className="w-5 h-5 rounded border-border text-primary focus:ring-primary shrink-0" />
                        <span className="font-bold text-sm text-foreground">Aceitar pedidos automaticamente (Cardápio Digital)</span>
                      </label>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'printer' && (
              <motion.div key="printer" initial={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} transition={{ duration: 0.2, ease: "easeOut" }} className="w-full max-w-[1600px] mx-auto transform-gpu">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="text-[15px] font-extrabold text-foreground uppercase tracking-wide mb-2">Impressão Térmica</h3>
                    <p className="text-muted-foreground text-sm">Conecte sua impressora térmica USB para emitir comprovantes de pedidos.</p>
                  </div>
                  <button onClick={handleSave} disabled={isSaving} className="bg-foreground text-background px-8 py-2 rounded-md text-sm font-bold uppercase tracking-wider hover:bg-foreground/90 transition-colors disabled:opacity-70 flex items-center gap-2">
                    <Save size={18} />
                    {isSaving ? "Salvando..." : "Salvar Configurações"}
                  </button>
                </div>

                <div className="border-t border-border/50 pt-4 grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1">
                  {/* Coluna Esquerda: Status da Impressora */}
                  <div className="flex flex-col gap-4">
                    <div className="bg-card border border-border/40 shadow-sm rounded-md p-4">
                      <h4 className="text-[12px] font-bold text-foreground uppercase tracking-wider mb-5">Status da Conexão</h4>
                      {isSupported ? (
                        <div className="flex flex-col items-start gap-4">
                          <div className="flex-1 w-full">
                            <div className="flex items-center gap-3 mb-2">
                              <Printer className={cn("w-6 h-6", isConnected ? "text-emerald-500" : "text-muted-foreground")} />
                              <h4 className="font-bold text-[15px]">{isConnected ? "Impressora Conectada" : "Impressora Desconectada"}</h4>
                            </div>
                            <p className="text-sm text-muted-foreground mt-2">
                              {isConnected ? `Hardware Detectado: ${printerName || 'Desconhecido'}` : "Conecte sua impressora via cabo USB e clique no botão para parear."}
                            </p>
                          </div>
                          
                          <div className="w-full">
                            {isConnected ? (
                              <button onClick={disconnectPrinter} className="w-full bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 font-bold px-6 py-2 rounded-md transition-colors text-sm">
                                Desconectar Impressora
                              </button>
                            ) : (
                              <button onClick={handleConnectUSB} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-bold px-6 py-2 rounded-md shadow-sm transition-colors text-sm">
                                Buscar Impressora USB
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-4 bg-amber-500/10 border border-amber-500/20 rounded-md p-4">
                          <p className="text-amber-600 font-bold mb-2">Navegador não suportado</p>
                          <p className="text-sm text-amber-600/80">O recurso de impressão USB requer Google Chrome ou Edge em um computador desktop. Acesse por lá para ativar.</p>
                        </div>
                      )}
                    </div>

                    <div className="bg-card border border-border/40 shadow-sm rounded-md p-4 flex-1 flex flex-col">
                      <h4 className="text-[12px] font-bold text-foreground uppercase tracking-wider mb-4">Manutenção e Testes</h4>
                      <p className="text-[13px] text-muted-foreground mb-3 leading-relaxed flex-1">
                        Verifique se o rolo de papel térmico está posicionado corretamente e a impressora está ligada à tomada. Imprima uma via de teste para garantir o funcionamento do hardware.
                      </p>
                      <button 
                        disabled={!isConnected}
                        className="w-full bg-card border border-border hover:border-primary text-foreground font-bold px-6 py-2 rounded-md shadow-sm transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Imprimir Teste de Conexão
                      </button>
                    </div>
                  </div>

                  {/* Coluna Direita: Opções de Automação */}
                  <div className="flex flex-col gap-4">
                    <label className="flex-1 flex flex-col sm:flex-row items-start gap-4 cursor-pointer bg-card border border-border/40 shadow-sm p-4 rounded-md shadow-sm hover:border-primary/50 transition-colors group">
                      <input type="checkbox" name="printAutomatically" checked={formData.printAutomatically} onChange={handleChange} className="w-5 h-5 mt-0.5 rounded border-border text-primary focus:ring-primary shrink-0 transition-all" />
                      <div>
                        <span className="font-bold text-[14px] text-foreground uppercase tracking-wider block mb-2 group-hover:text-primary transition-colors">Impressão 100% Automática</span>
                        <span className="text-[13px] text-muted-foreground block leading-relaxed">
                          Envia o sinal de impressão diretamente pelo cabo USB assim que um pedido entra no sistema, sem exibir pop-ups ou janelas do navegador. Acelera drasticamente o fluxo de trabalho na cozinha.
                        </span>
                      </div>
                    </label>

                    <label className="flex-1 flex flex-col sm:flex-row items-start gap-4 cursor-pointer bg-card border border-border/40 shadow-sm p-4 rounded-md shadow-sm hover:border-primary/50 transition-colors group">
                      <input type="checkbox" name="audioAlerts" checked={formData.audioAlerts ?? true} onChange={(e) => setFormData(prev => ({...prev, audioAlerts: e.target.checked}))} className="w-5 h-5 mt-0.5 rounded border-border text-primary focus:ring-primary shrink-0 transition-all" />
                      <div>
                        <span className="font-bold text-[14px] text-foreground uppercase tracking-wider block mb-2 group-hover:text-primary transition-colors">Alerta Sonoro (Campainha)</span>
                        <span className="text-[13px] text-muted-foreground block leading-relaxed">
                          Toca um sinal sonoro automático neste computador quando um novo pedido chega. Essencial para alertar a equipe do balcão mesmo quando o PDV está minimizado ou em outra aba.
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </div>

      {/* ─── TOAST NOTIFICATION ─── */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.9 }} 
            animate={{ opacity: 1, y: 0, scale: 1 }} 
            exit={{ opacity: 0, scale: 0.9, y: 20 }} 
            className={`fixed bottom-10 right-10 z-[300] px-5 py-3 rounded-md font-bold text-sm flex items-center gap-3 w-fit ${toastMessage.error ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'}`}
          >
            {toastMessage.error ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            <span className="truncate">{toastMessage.title}</span>
            <button onClick={() => setToastMessage(null)} className="p-1 hover:bg-black/20 rounded-full transition-colors ml-2 shrink-0">
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
