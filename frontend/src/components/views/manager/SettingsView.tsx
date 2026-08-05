import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Store, MapPin, Printer, Clock, DollarSign, MessageCircle,
  Save, Truck, Plus, Trash2, Image as ImageIcon, Upload, X, CheckCircle2, XCircle, Shield, Smartphone, QrCode, ExternalLink, Lock, CreditCard
} from "lucide-react";
import { useSettings } from "@/contexts/SettingsContext";
import { useSession } from "@/contexts/SessionContext";
import { usePrinter } from "@/contexts/PrinterContext";
import { cn } from "@/lib/utils";
import { updateUserCredentials, getTenantConfig, updateTenantConfig, getSettings, verifyUserPassword } from "@/app/actions";
import { useEffect, useRef } from "react";
import { useUnsaved } from "@/contexts/UnsavedContext";
import LogisticsSettings from "./Settings/LogisticsSettings";
import GeneralSettings from "./Settings/GeneralSettings";

type TabId = 'general' | 'whatsapp' | 'printer' | 'neighborhoods' | 'payments';

export default function SettingsView() {
  const { settings, updateSettings } = useSettings();
  const { user, updateSessionEmail } = useSession();
  const { isConnected, isSupported, printerName, connectPrinter, disconnectPrinter } = usePrinter();
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('general');
  const { setHasUnsavedChanges, setSaveChangesFn } = useUnsaved();
  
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

  // Global Settings Lock State
  const [isGlobalUnlocked, setIsGlobalUnlocked] = useState(false);
  const isGlobalUnlockedRef = useRef(isGlobalUnlocked);
  const [securityPassword, setSecurityPassword] = useState("");
  const [isUnlocking, setIsUnlocking] = useState(false);

  useEffect(() => {
    isGlobalUnlockedRef.current = isGlobalUnlocked;
  }, [isGlobalUnlocked]);

  useEffect(() => {
    const unlockedUntil = localStorage.getItem("settingsUnlockedUntil");
    if (unlockedUntil && parseInt(unlockedUntil) > Date.now()) {
      setIsGlobalUnlocked(true);
    }
    localStorage.removeItem("settingsUnlockedUntil");

    return () => {
      if (isGlobalUnlockedRef.current) {
        localStorage.setItem("settingsUnlockedUntil", (Date.now() + 120000).toString());
      }
    };
  }, []);

  // Polling direto do microserviço para resposta ultra-rápida de QR e Status
  const [fastWhatsappStatus, setFastWhatsappStatus] = useState<{status: string, qr: string | null, number: string | null, queue?: {pending: number, processing: boolean}}>({  
    status: settings.whatsapp?.whatsappStatus === 'CONNECTED' ? 'CONNECTED' : 'DISCONNECTED',
    qr: null,
    number: settings.whatsapp?.whatsappNumber || null,
    queue: { pending: 0, processing: false }
  });
  const [whatsappServiceOnline, setWhatsappServiceOnline] = useState<boolean | null>(null); // null = verificando

  useEffect(() => {
    // If formData diverges from settings, we have unsaved changes.
    const isDirty = JSON.stringify(formData) !== JSON.stringify(settings);
    setHasUnsavedChanges(isDirty);
    return () => setHasUnsavedChanges(false); // Cleanup on unmount
  }, [formData, settings, setHasUnsavedChanges]);

  useEffect(() => {
    if (activeTab === 'whatsapp' && user?.tenantId) {
      const pollFastStatus = async () => {
        try {
          const res = await fetch(`/api/whatsapp/sessions/${user.tenantId}`);
          if (!res.ok) {
            setWhatsappServiceOnline(false);
            return;
          }
          const data = await res.json();
          if (data.success) {
            setWhatsappServiceOnline(true);
            setFastWhatsappStatus({ status: data.status, qr: data.qr, number: data.number, queue: data.queue });
            // Sincroniza com o state global (DB) quando há divergência
            if (data.status === 'CONNECTED' && settings.whatsapp?.whatsappStatus !== 'CONNECTED') {
              updateSettings({ whatsapp: { whatsappStatus: 'CONNECTED', whatsappNumber: data.number, whatsappQrCode: null } }, true);
            } else if (data.status === 'DISCONNECTED' && settings.whatsapp?.whatsappStatus === 'CONNECTED') {
              updateSettings({ whatsapp: { whatsappStatus: 'DISCONNECTED', whatsappNumber: null, whatsappQrCode: null } }, true);
            }
          }
        } catch (e) {
          // Serviço indisponível
          setWhatsappServiceOnline(false);
        }
      };
      
      pollFastStatus();
      const interval = setInterval(pollFastStatus, 3000); // Polling a cada 3s
      return () => clearInterval(interval);
    }
  }, [activeTab, user?.tenantId]);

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
      return true;
    } catch (e) {
      showToast("Erro ao salvar configurações. Tente novamente.", true);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    setSaveChangesFn(() => async () => {
      return (await handleSave()) || false;
    });
    return () => setSaveChangesFn(null);
  }, [formData, updateSettings, setSaveChangesFn]);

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
    { id: 'general' as TabId, label: 'GERAL', icon: Store },
    { id: 'neighborhoods' as TabId, label: 'BAIRROS & ENTREGAS', icon: MapPin },
    { id: 'whatsapp' as TabId, label: 'WHATSAPP', icon: MessageCircle },
    { id: 'printer' as TabId, label: 'IMPRESSORA', icon: Printer },
    { id: 'payments' as TabId, label: 'INTEGRAÇÕES', icon: CreditCard },
  ];

  const handleUnlockSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || !user?.tenantId) return;
    if (!securityPassword) {
      showToast("Digite sua senha atual para acessar as configurações.", true);
      return;
    }
    
    setIsUnlocking(true);
    const res = await verifyUserPassword(user.tenantId, user.email, securityPassword);
    setIsUnlocking(false);
    
    if (res.success) {
      setIsGlobalUnlocked(true);
      setSecurityPassword("");
    } else {
      showToast(res.error || "Senha incorreta.", true);
    }
  };

  if (!isGlobalUnlocked) {
    return (
      <div className="flex h-full w-full items-center justify-center p-4 relative bg-[#060606] overflow-hidden">
        
        {/* Dot texture — igual à tela de login */}
        <div 
          className="absolute inset-0 z-0 pointer-events-none opacity-40" 
          style={{ 
            backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='20' height='20' viewBox='0 0 20 20' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23ffffff' fill-opacity='0.05' fill-rule='evenodd'%3E%3Ccircle cx='3' cy='3' r='1'/%3E%3Ccircle cx='13' cy='13' r='1'/%3E%3C/g%3E%3C/svg%3E\")"
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-zinc-900/40 via-transparent to-black pointer-events-none z-0" />

        {/* Card */}
        <div className="relative z-10 w-full max-w-[380px]">
          <div className="bg-zinc-950/60 backdrop-blur-2xl border border-white/10 p-8 rounded-2xl shadow-2xl flex flex-col items-center text-center">
            
            {/* Ícone */}
            <div className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-5">
              <Shield className="w-5 h-5 text-zinc-400" />
            </div>

            {/* Título */}
            <h3 className="text-[20px] font-extrabold tracking-tight text-white mb-1.5">
              Configurações Restritas
            </h3>
            <p className="text-[13px] text-zinc-500 mb-7 leading-relaxed max-w-[260px]">
              Confirme sua senha para ter acesso às configurações do sistema.
            </p>

            {/* Formulário */}
            <form onSubmit={handleUnlockSettings} className="w-full space-y-3">
              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5 block text-left">Sua Senha</label>
                <input 
                  type="password" 
                  placeholder="••••••••" 
                  value={securityPassword}
                  onChange={(e) => setSecurityPassword(e.target.value)}
                  className="w-full bg-zinc-950/50 border border-zinc-800 rounded-xl px-4 py-3 text-sm font-medium text-white outline-none focus:border-zinc-500 transition-colors placeholder:text-zinc-600"
                  autoFocus
                />
              </div>

              <button 
                type="submit" 
                disabled={isUnlocking || !securityPassword}
                className="w-full bg-zinc-100 text-zinc-950 py-3 rounded-xl text-sm font-extrabold shadow-lg hover:bg-white transition-colors active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isUnlocking ? (
                  <div className="w-4 h-4 border-2 border-zinc-950/30 border-t-zinc-950 rounded-full animate-spin" />
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
                {isUnlocking ? "Verificando..." : "Desbloquear"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }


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
            
            {activeTab === 'general' && (
              <motion.div key="general" initial={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} transition={{ duration: 0.2, ease: "easeOut" }} className="w-full">
                <GeneralSettings 
                  formData={formData}
                  setFormData={setFormData}
                  onSave={handleSave}
                  isSaving={isSaving}
                  slug={slug}
                  setSlug={setSlug}
                />
              </motion.div>
            )}

            {activeTab === 'whatsapp' && (
              <motion.div key="whatsapp" initial={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} transition={{ duration: 0.2, ease: "easeOut" }} className="w-full transform-gpu">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-start gap-3">
                    <MessageCircle className="w-8 h-8 text-foreground shrink-0" />
                    <div>
                      <h3 className="text-[15px] font-extrabold text-foreground uppercase tracking-wide">Automação de WhatsApp</h3>
                    </div>
                  </div>
                  <button onClick={handleSave} disabled={isSaving} className="bg-foreground text-background px-8 py-3 md:py-2 min-h-[44px] rounded-md text-sm font-bold uppercase tracking-wider hover:bg-foreground/90 transition-colors disabled:opacity-70 flex items-center gap-2">
                    <Save size={18} />
                    {isSaving ? "Salvando..." : "Salvar Configurações"}
                  </button>
                </div>
                
                <div className="bg-card border border-border/40 shadow-sm rounded-xl overflow-hidden mt-6">
                  
                  {/* Banner: Serviço Offline */}
                  {whatsappServiceOnline === false && (
                    <div className="flex items-start gap-3 px-6 py-4 bg-red-500/10 border-b border-red-500/20">
                      <div className="w-2 h-2 rounded-full bg-red-500 mt-1 shrink-0 animate-pulse" />
                      <div>
                        <p className="text-[13px] font-semibold text-red-500">Serviço do WhatsApp offline</p>
                        <p className="text-[12px] text-muted-foreground mt-0.5">
                          O microserviço do WhatsApp não está respondendo. Para iniciar, execute o arquivo <code className="bg-muted px-1 py-0.5 rounded text-[11px] font-mono">start-whatsapp-service.bat</code> na raiz do projeto e aguarde alguns segundos.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Cabeçalho do Card */}
                  <div className="px-6 md:px-8 py-5 border-b border-border/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <h4 className="text-[15px] font-bold text-foreground tracking-tight">Conexão do WhatsApp</h4>
                      <p className="text-[13px] text-muted-foreground mt-1">
                        Gerencie a conexão do seu aparelho para o envio automático de mensagens.
                      </p>
                    </div>
                    {/* Badge de status estilo Meta */}
                    <div className="flex items-center shrink-0">
                      {fastWhatsappStatus.status === 'CONNECTED' ? (
                        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[12px] font-semibold bg-blue-600/10 text-blue-500 border border-blue-600/20">
                          <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(0,104,255,0.5)]"></div>
                          Conectado
                        </span>
                      ) : fastWhatsappStatus.status === 'CONNECTING' ? (
                        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[12px] font-semibold bg-blue-500/10 text-blue-500 border border-blue-500/20">
                          <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></div>
                          Conectando
                        </span>
                      ) : fastWhatsappStatus.status === 'QR_READY' ? (
                        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[12px] font-semibold bg-blue-500/10 text-blue-500 border border-blue-500/20">
                          <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></div>
                          Aguardando QR Code
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[12px] font-semibold bg-zinc-500/10 text-zinc-400 border border-zinc-500/20">
                          <div className="w-1.5 h-1.5 rounded-full bg-zinc-500"></div>
                          Desconectado
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Corpo do Card */}
                  <div className="p-6 md:p-8 flex flex-col md:flex-row gap-8 lg:gap-12">
                    
                    {/* Left: Info & Instructions (Esquerda, alinhado e estruturado) */}
                    <div className="flex-1 flex flex-col justify-center">
                      {fastWhatsappStatus.status === 'CONNECTED' ? (
                        <div className="space-y-6">
                          <div>
                            <p className="text-[12px] font-semibold text-muted-foreground uppercase tracking-widest mb-1.5">Número Conectado</p>
                            <p className="text-[22px] font-extrabold text-foreground tracking-tight">{fastWhatsappStatus.number}</p>
                          </div>
                          
                          {fastWhatsappStatus.queue && fastWhatsappStatus.queue.pending > 0 && (
                            <div className="flex items-center gap-3 p-3.5 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                              <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse shrink-0" />
                              <span className="text-[13px] font-medium text-blue-400">
                                {fastWhatsappStatus.queue.pending} mensagem{fastWhatsappStatus.queue.pending > 1 ? 'ns' : ''} aguardando envio na fila
                              </span>
                            </div>
                          )}

                          <div className="pt-2">
                            <button 
                              onClick={() => {
                                setFastWhatsappStatus({ status: 'DISCONNECTED', qr: null, number: null });
                                updateSettings({ whatsapp: { whatsappStatus: 'DISCONNECTED', whatsappNumber: null, whatsappQrCode: null } }, true);
                                showToast("Aparelho desconectado com sucesso.");
                                fetch(`/api/whatsapp/sessions/${user?.tenantId}`, { method: 'DELETE' })
                                  .catch(e => showToast("Aviso: Falha ao confirmar desconexão no servidor.", true));
                              }} 
                              className="px-5 py-2.5 bg-background border border-border hover:bg-muted text-foreground text-[13px] font-semibold rounded-md transition-colors"
                            >
                              Desconectar Aparelho
                            </button>
                          </div>
                        </div>
                      ) : fastWhatsappStatus.status === 'QR_READY' && fastWhatsappStatus.qr ? (
                         <div className="space-y-4">
                           <h5 className="text-[15px] font-bold text-foreground">Como conectar seu WhatsApp:</h5>
                           <ol className="text-[14px] text-muted-foreground space-y-3.5 list-decimal list-inside ml-1">
                             <li>Abra o WhatsApp no seu celular</li>
                             <li>Toque em Mais opções (três pontos) e selecione <strong>Aparelhos Conectados</strong></li>
                             <li>Toque em <strong>Conectar um aparelho</strong></li>
                             <li>Aponte a câmera do seu celular para a tela para capturar o código QR ao lado</li>
                           </ol>
                         </div>
                      ) : (
                         <div className="space-y-5">
                           <p className="text-[14px] text-muted-foreground leading-relaxed">
                             A integração oficial do WhatsApp permite que o sistema envie atualizações automáticas de status de pedidos diretamente para seus clientes. Este mesmo aparelho também será utilizado para disparos através da aba de Campanhas, caso deseje.
                           </p>
                           <p className="text-[14px] text-muted-foreground leading-relaxed">
                             Para iniciar, clique no botão abaixo e escaneie o código QR com o aplicativo do WhatsApp no seu celular.
                           </p>

                           <div className="pt-3">
                             <button 
                               onClick={() => {
                                 setFastWhatsappStatus({ status: 'CONNECTING', qr: null, number: null });
                                 showToast("Iniciando serviço do WhatsApp... Aguarde o QR Code.");
                                 fetch(`/api/whatsapp/sessions/${user?.tenantId}`, { method: 'POST' })
                                   .catch(e => {
                                     showToast("Falha ao comunicar com o servidor. Tente novamente.", true);
                                     setFastWhatsappStatus({ status: 'DISCONNECTED', qr: null, number: null });
                                   });
                                 updateSettings({ whatsapp: { whatsappStatus: 'CONNECTING', whatsappNumber: null, whatsappQrCode: null } }, true);
                               }} 
                               className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-semibold rounded-md transition-colors flex items-center justify-center w-fit min-w-[200px] gap-2 shadow-sm"
                             >
                               <QrCode className="w-4 h-4" />
                               Conectar Dispositivo
                             </button>
                           </div>
                         </div>
                      )}
                    </div>

                    {/* Right: Visual Area (QR Code / Status Icon) */}
                    <div className="w-full md:w-[320px] lg:w-[380px] shrink-0 bg-muted/10 rounded-xl border border-border/30 flex flex-col items-center justify-center p-8 min-h-[260px]">
                        {fastWhatsappStatus.status === 'QR_READY' && fastWhatsappStatus.qr ? (
                           <div className="p-4 bg-white rounded-2xl shadow-xl ring-1 ring-black/5 animate-in fade-in zoom-in duration-500">
                             <img src={fastWhatsappStatus.qr} alt="QR Code" className="w-[220px] h-[220px]" />
                           </div>
                        ) : fastWhatsappStatus.status === 'CONNECTED' ? (
                           <div className="flex flex-col items-center gap-5 animate-in fade-in zoom-in duration-500">
                             <div className="w-24 h-24 rounded-full bg-blue-600/10 flex items-center justify-center ring-8 ring-blue-600/5">
                               <Smartphone className="w-12 h-12 text-blue-500" />
                             </div>
                             <p className="text-[14px] font-medium text-blue-500 text-center px-4">Tudo pronto! Seu dispositivo está online e ativo.</p>
                           </div>
                        ) : fastWhatsappStatus.status === 'CONNECTING' ? (
                           <div className="flex flex-col items-center gap-5 animate-in fade-in zoom-in duration-500">
                             <div className="w-24 h-24 rounded-full bg-blue-500/10 flex items-center justify-center ring-8 ring-blue-500/5">
                               <QrCode className="w-12 h-12 text-blue-500 animate-pulse" />
                             </div>
                             <p className="text-[14px] font-medium text-blue-500 text-center animate-pulse px-4">Gerando código QR seguro...</p>
                           </div>
                        ) : (
                           <div className="flex flex-col items-center gap-5 opacity-50">
                             <div className="w-24 h-24 rounded-full bg-muted-foreground/10 flex items-center justify-center ring-8 ring-muted-foreground/5">
                               <Smartphone className="w-12 h-12 text-muted-foreground" />
                             </div>
                             <p className="text-[14px] font-medium text-muted-foreground text-center px-4">Nenhum aparelho conectado no momento.</p>
                           </div>
                        )}
                    </div>
                  </div>

                  {/* Rodapé do Card: Configuração Adicional (Telefone Público) */}
                  <div className="border-t border-border/40 bg-muted/5 p-6 md:px-8 md:py-5 flex flex-col md:flex-row md:items-center justify-between gap-5">
                    <div>
                      <h4 className="text-[13px] font-bold text-foreground">Telefone de Contato (Exibição Pública)</h4>
                      <p className="text-[12px] text-muted-foreground mt-1">Este número será exibido no Cardápio Digital para seus clientes. Não afeta a automação.</p>
                    </div>
                    <div className="w-full md:w-[280px] shrink-0">
                      <input 
                        type="text" 
                        name="storePhone" 
                        value={formData.storePhone} 
                        onChange={handleChange} 
                        className="w-full bg-background border border-border/50 rounded-md px-3.5 py-2 text-[13px] focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all text-foreground shadow-sm" 
                        placeholder="Ex: 11999999999" 
                      />
                    </div>
                  </div>

                </div>
              </motion.div>
            )}

            {activeTab === 'neighborhoods' && (
              <LogisticsSettings 
                formData={formData} 
                setFormData={setFormData} 
                onSave={handleSave} 
                isSaving={isSaving} 
              />
            )}

            {activeTab === 'printer' && (
              <motion.div key="printer" initial={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} transition={{ duration: 0.2, ease: "easeOut" }} className="w-full max-w-[1600px] mx-auto transform-gpu">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="text-[15px] font-extrabold text-foreground uppercase tracking-wide mb-2">Impressão Térmica</h3>
                    <p className="text-muted-foreground text-sm">Conecte sua impressora térmica USB para emitir comprovantes de pedidos.</p>
                  </div>
                  <button onClick={handleSave} disabled={isSaving} className="bg-foreground text-background px-8 py-3 md:py-2 min-h-[44px] rounded-md text-sm font-bold uppercase tracking-wider hover:bg-foreground/90 transition-colors disabled:opacity-70 flex items-center gap-2">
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

            {activeTab === 'payments' && (
              <motion.div key="payments" initial={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(2px)' }} transition={{ duration: 0.2, ease: "easeOut" }} className="w-full max-w-[1600px] mx-auto transform-gpu">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h3 className="text-[15px] font-extrabold text-foreground uppercase tracking-wide mb-2">Integrações</h3>
                    <p className="text-muted-foreground text-sm">Configure as chaves e tokens de pagamento (Ex: Mercado Pago).</p>
                  </div>
                </div>

                <div className="bg-card border border-border/50 rounded-2xl p-6 shadow-sm mb-6 max-w-2xl">
                  <h4 className="font-bold text-foreground mb-4">Mercado Pago</h4>
                  <p className="text-sm text-muted-foreground mb-6">Insira os dados de produção do seu aplicativo Mercado Pago para habilitar recebimentos via PIX integrados no sistema.</p>
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Access Token</label>
                      <input 
                        type="password" 
                        value={formData.mpAccessToken || ""} 
                        onChange={(e) => setFormData(p => ({ ...p, mpAccessToken: e.target.value }))}
                        className="w-full bg-background border border-border/60 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-primary transition-colors"
                        placeholder="APP_USR-..."
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Public Key (Opcional)</label>
                      <input 
                        type="text" 
                        value={formData.mpPublicKey || ""} 
                        onChange={(e) => setFormData(p => ({ ...p, mpPublicKey: e.target.value }))}
                        className="w-full bg-background border border-border/60 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-primary transition-colors"
                        placeholder="APP_USR-..."
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-4 mt-6">
                  {isSaving ? (
                    <button disabled className="w-full sm:w-auto px-8 py-3.5 bg-primary/70 text-primary-foreground font-bold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2">
                      Salvando...
                    </button>
                  ) : (
                    <button onClick={handleSave} className="w-full sm:w-auto px-8 py-3.5 bg-primary text-primary-foreground font-bold rounded-xl hover:bg-primary/90 transition-all shadow-lg flex items-center justify-center gap-2">
                      <Save size={18} /> Salvar Integrações
                    </button>
                  )}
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
            className={`fixed bottom-10 right-10 z-[300] px-5 py-3 rounded-md font-bold text-sm flex items-center gap-3 w-fit ${toastMessage.error ? 'bg-rose-500 text-white' : 'bg-blue-600 text-white'}`}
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
