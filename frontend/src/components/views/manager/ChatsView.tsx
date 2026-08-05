"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MessageCircle, Send, Search, UserCircle2, ArrowLeft, Paperclip, FileText, Download, X, ShoppingBag, Clock, Utensils, Check, CheckCheck, Plus } from "lucide-react";
import { useSettings } from "@/contexts/SettingsContext";
import { useSession } from "@/contexts/SessionContext";
import { useOrders } from "@/contexts/OrdersContext";
import { cn } from "@/lib/utils";

interface Chat {
  id: string;
  name: string;
  unreadCount: number;
  timestamp: number;
  lastMessage: string;
  picUrl?: string;
}

interface Message {
  id: string;
  body: string;
  fromMe: boolean;
  timestamp: number;
  type: string;
  hasMedia: boolean;
  ack?: number;
}

const MediaMessageRenderer = ({ message, tenantId, chatId }: { message: Message, tenantId: string, chatId: string }) => {
  const [media, setMedia] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const loadMedia = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/whatsapp/messages/${tenantId}?action=media&chatJid=${encodeURIComponent(chatId)}&messageId=${encodeURIComponent(message.id)}`);
      const data = await res.json();
      if (data.success && data.media) {
        setMedia(data.media);
      }
    } catch(e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (!media && !loading) {
    return (
      <button onClick={loadMedia} className="flex items-center gap-2 bg-black/20 p-3 rounded-lg hover:bg-black/30 transition-colors mt-2 w-full text-left">
        <Download size={16} className="text-emerald-500 shrink-0" />
        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">Baixar mídia ({message.type})</span>
      </button>
    );
  }

  if (loading) {
    return <div className="text-[11px] font-bold text-zinc-400 mt-2 p-2 uppercase tracking-wider">Aguarde, processando...</div>;
  }

  const src = `data:${media.mimetype};base64,${media.data}`;

  if (media.mimetype.startsWith('image/')) {
    return <img src={src} alt="Mídia" className="max-w-[240px] rounded-lg mt-2 shadow-md cursor-pointer hover:opacity-90 transition-opacity border border-white/5" onClick={() => window.open(src)} />;
  }
  if (media.mimetype.startsWith('audio/')) {
    return <audio controls src={src} className="mt-2 h-10 w-full min-w-[220px]" />;
  }
  if (media.mimetype.startsWith('video/')) {
    return <video controls src={src} className="mt-2 max-w-[240px] rounded-lg shadow-md border border-white/5" />;
  }

  return (
    <a href={src} download={media.filename || "arquivo"} className="flex items-center gap-2 bg-black/20 p-3 rounded-lg hover:bg-black/30 transition-colors mt-2 border border-white/5">
      <FileText size={16} className="text-emerald-500 shrink-0" />
      <span className="text-[11px] font-bold text-zinc-200 truncate">{media.filename || "Baixar arquivo"}</span>
    </a>
  );
};

export default function ChatsView({ navigateTo, initialChatId }: { navigateTo?: (page: any, params?: any) => void, initialChatId?: string | null }) {
  const { settings } = useSettings();
  const { user } = useSession();
  const { orders, setFocusedOrderId } = useOrders();
  
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [search, setSearch] = useState("");
  const [loadingChats, setLoadingChats] = useState(false); // false: sem flash inicial
  const [whatsappLive, setWhatsappLive] = useState(false); // estado real do microserviço
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fetchedPics = useRef<Set<string>>(new Set());
  const picQueue = useRef<string[]>([]);
  const picFetching = useRef(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [attachment, setAttachment] = useState<{data: string, mimetype: string, filename: string} | null>(null);

  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);
  const [newChatName, setNewChatName] = useState("");
  const [newChatPhone, setNewChatPhone] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Fecha erro ao mudar de chat ou digitar
  useEffect(() => {
    if (errorMsg) setErrorMsg(null);
  }, [activeChat, inputText, newChatPhone, attachment]);

  const isConnected = settings.whatsapp?.whatsappStatus === 'CONNECTED' || whatsappLive;

  // Verifica status real do microserviço (independente do banco)
  useEffect(() => {
    if (!user?.tenantId) return;
    const checkLive = async () => {
      try {
        const res = await fetch(`/api/whatsapp/sessions/${user.tenantId}`);
        const data = await res.json();
        if (data.success && data.status === 'CONNECTED') setWhatsappLive(true);
        else setWhatsappLive(false);
      } catch { setWhatsappLive(false); }
    };
    checkLive();
    const iv = setInterval(checkLive, 5000);
    return () => clearInterval(iv);
  }, [user?.tenantId]);

  // Drena fila de fotos de perfil: máx 3 concomitantes para não travar
  const drainPicQueue = useRef(async () => {
    if (picFetching.current) return;
    picFetching.current = true;
    while (picQueue.current.length > 0) {
      const batch = picQueue.current.splice(0, 3);
      await Promise.all(batch.map(async (chatId) => {
        if (!user?.tenantId) return;
        try {
          const res = await fetch(`/api/whatsapp/sessions/${user.tenantId}?action=pic&chatId=${encodeURIComponent(chatId)}`);
          const data = await res.json();
          if (data.success && data.url) {
            setChats(prev => prev.map(c => c.id === chatId ? { ...c, picUrl: data.url } : c));
          }
        } catch {}
      }));
    }
    picFetching.current = false;
  });

  const fetchProfilePic = (chatId: string) => {
    if (!user?.tenantId || !chatId || fetchedPics.current.has(chatId)) return;
    fetchedPics.current.add(chatId);
    picQueue.current.push(chatId);
    drainPicQueue.current();
  };

  useEffect(() => {
    if (!isConnected) {
      setChats([]);
      setActiveChat(null);
      setMessages([]);
      fetchedPics.current.clear();
      return;
    }

    const fetchChats = async () => {
      try {
        const res = await fetch(`/api/whatsapp/chats/${user?.tenantId}`);
        const data = await res.json();
        if (data.success) {
          setChats(prevChats => {
            if (!data.chats || data.chats.length === 0) return [];
            return data.chats.map((nc: any) => {
              const ext = prevChats.find(pc => pc.id === nc.id);
              if (ext?.picUrl) {
                nc.picUrl = ext.picUrl;
              } else {
                fetchProfilePic(nc.id); // usa a fila controlada
              }
              return nc;
            });
          });
        }
      } catch (e) {
        console.log("Aguardando serviço de chats...");
      } finally {
        setLoadingChats(false);
      }
    };

    setLoadingChats(true);
    fetchChats();
    const interval = setInterval(fetchChats, 4000);
    return () => clearInterval(interval);
  }, [isConnected, user?.tenantId]);

  useEffect(() => {
    if (initialChatId && !activeChat) {
      const chat = chats.find(c => c.id === initialChatId);
      if (chat) {
        setActiveChat(chat);
      } else if (chats.length > 0) {
        // Chat doesn't exist in the list yet, create a temporary one
        setActiveChat({
          id: initialChatId,
          name: "Carregando...",
          unreadCount: 0,
          timestamp: Date.now() / 1000,
          lastMessage: ""
        });
      }
    }
  }, [initialChatId, chats, activeChat]);

  useEffect(() => {
    if (!activeChat || !user?.tenantId) return;

    const fetchMessages = async () => {
      try {
        const res = await fetch(`/api/whatsapp/messages/${user.tenantId}?chatJid=${encodeURIComponent(activeChat.id)}`);
        const data = await res.json();
        if (data.success && Array.isArray(data.messages)) {
          setMessages(prev => {
            // Merge inteligente: só atualiza se houver mensagens novas ou mudança de status (ack)
            if (prev.length === data.messages.length) {
              const lastPrev = prev[prev.length - 1];
              const lastNew  = data.messages[data.messages.length - 1];
              if (lastPrev?.id === lastNew?.id && lastPrev?.ack === lastNew?.ack) {
                return prev; // sem mudança — evita re-render
              }
            }
            return data.messages;
          });
        }
      } catch (e) {
        console.log("Aguardando serviço do WhatsApp...");
      }
    };

    fetchMessages();
    const interval = setInterval(fetchMessages, 4000); // 4s — balanceado
    return () => clearInterval(interval);
  }, [activeChat?.id, user?.tenantId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, attachment]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) {
      setErrorMsg("O arquivo excede o limite de 16MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = (event.target?.result as string).split(',')[1];
      setAttachment({
        data: base64,
        mimetype: file.type,
        filename: file.name
      });
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!inputText.trim() && !attachment) || !activeChat || !user?.tenantId) return;

    const text = inputText;
    const media = attachment;
    
    setInputText("");
    setAttachment(null);

    const optimisticMessage: Message = {
      id: Math.random().toString(),
      body: media ? `[Anexo enviado: ${media.filename}] ${text}` : text,
      fromMe: true,
      timestamp: Math.floor(Date.now() / 1000),
      type: media ? 'document' : 'chat',
      hasMedia: false
    };
    setMessages(prev => [...prev, optimisticMessage]);

    try {
      await fetch(`/api/whatsapp/messages/${user.tenantId}`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ phone: activeChat.id, text, media })
      });
      setMessages(prev => prev.map(m => m.id === optimisticMessage.id ? { ...m, ack: 1 } : m));
    } catch (error) {
      console.error("Erro ao enviar mensagem", error);
    }
  };

  const enrichedChats = useMemo(() => {
    return chats.map(chat => {
      const chatPhone = chat.id.replace(/\D/g, ''); 
      const last8 = chatPhone.substring(chatPhone.length - 8);
      const matchingOrder = orders.slice().reverse().find(o => o.phone && o.phone.replace(/\D/g, '').endsWith(last8) && o.customerName);
      
      let displayName = chat.name;
      if (matchingOrder && matchingOrder.customerName) {
        // Exibe o Nome do Cliente e o número antigo
        displayName = `${matchingOrder.customerName} (${chat.name})`;
      }
      return { ...chat, displayName, rawName: chat.name };
    });
  }, [chats, orders]);

  const filteredChats = enrichedChats.filter(c => 
    c.displayName.toLowerCase().includes(search.toLowerCase()) || 
    c.rawName.toLowerCase().includes(search.toLowerCase())
  );

  const clientOrders = useMemo(() => {
    if (!activeChat) return [];
    const chatPhone = activeChat.id.replace(/\D/g, ''); 
    const last8 = chatPhone.substring(chatPhone.length - 8);
    const todayStr = new Date().toLocaleDateString('pt-BR');
    return orders.filter(o => {
      const matchPhone = o.phone && o.phone.replace(/\D/g, '').endsWith(last8);
      const isToday = new Date(o.timestamp).toLocaleDateString('pt-BR') === todayStr;
      return matchPhone && isToday;
    });
  }, [activeChat, orders]);

  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] text-center">
        <div className="w-16 h-16 bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center mb-4">
          <MessageCircle className="w-8 h-8 text-zinc-500" />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">Central Inativa</h2>
        <p className="text-muted-foreground max-w-md">
          Conecte seu dispositivo na aba Configurações &gt; Automação de WhatsApp para liberar o painel de atendimento e CRM em tempo real.
        </p>
      </div>
    );
  }

  const activeEnrichedChat = enrichedChats.find(c => c.id === activeChat?.id);
  const activeChatName = activeEnrichedChat ? activeEnrichedChat.displayName : activeChat?.name;

  return (
    <div className="flex h-full gap-2 font-sans w-full min-h-0">
      
      {/* ─── 1. SIDEBAR DE CHATS ─── */}
      <div className={cn("flex-col w-full md:w-[300px] lg:w-[320px] bg-card border border-border/40 rounded-xl shadow-sm overflow-hidden shrink-0", activeChat ? 'hidden md:flex' : 'flex')}>
        <div className="p-4 border-b border-border/40 bg-muted/10">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-blue-500" />
                Atendimento
              </h2>

            </div>
            <button 
              onClick={() => setIsNewChatModalOpen(true)}
              className="p-1.5 bg-primary/10 text-primary hover:bg-primary/20 rounded-md transition-colors"
              title="Nova Conversa"
            >
              <Plus size={18} />
            </button>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input 
              type="text" 
              placeholder="Pesquisar contatos..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-muted/50 border border-border/40 text-sm text-foreground rounded-full pl-9 pr-4 py-2 focus:outline-none focus:border-zinc-500 transition-all placeholder:text-muted-foreground"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loadingChats ? (
            <div className="flex justify-center py-10">
              <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : filteredChats.length === 0 ? (
            <div className="text-center text-zinc-500 text-xs py-10 font-medium">Nenhuma conversa encontrada.</div>
          ) : (
            <AnimatePresence>
              {filteredChats.map(chat => (
                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  key={chat.id}
                  onClick={() => setActiveChat(chat)}
                  className={cn(
                    "w-full flex items-center gap-3 p-2.5 rounded-md transition-all text-left group",
                    activeChat?.id === chat.id ? 'bg-muted/80' : 'hover:bg-muted/40'
                  )}
                >
                <div className="w-10 h-10 bg-muted rounded-full flex-shrink-0 flex items-center justify-center overflow-hidden border border-border/40">
                  {chat.picUrl ? <img src={chat.picUrl} alt={chat.name} className="w-full h-full object-cover" /> : <UserCircle2 className="w-6 h-6 text-muted-foreground" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="font-bold text-sm text-zinc-200 truncate pr-2">{chat.displayName}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground truncate">{chat.lastMessage || '...'}</p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0 mt-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {new Date(chat.timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {chat.unreadCount > 0 && (
                    <div className="bg-blue-900 min-w-[20px] h-[20px] rounded-full flex items-center justify-center px-1">
                      <span className="text-[10px] font-bold text-white">{chat.unreadCount}</span>
                    </div>
                  )}
                </div>
                </motion.button>
              ))}
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* ─── 2. ÁREA PRINCIPAL DE CHAT ─── */}
      <div className={cn("flex-col flex-1 bg-card border border-border/40 rounded-xl shadow-sm overflow-hidden relative", !activeChat ? 'hidden md:flex' : 'flex')}>
        <AnimatePresence mode="wait">
          {activeChat ? (
            <motion.div 
              key="chat-active"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="flex-col flex-1 flex h-full w-full min-h-0 min-w-0"
            >
            <div className="h-[68px] border-b border-border/40 bg-transparent flex items-center px-6 gap-4 shrink-0 justify-between">
              <div className="flex items-center gap-4">
                <button onClick={() => setActiveChat(null)} className="md:hidden p-2 -ml-2 text-zinc-500 hover:text-zinc-200">
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="w-9 h-9 bg-muted rounded-full flex items-center justify-center overflow-hidden border border-border/40">
                  {activeChat.picUrl ? <img src={activeChat.picUrl} alt="Avatar" className="w-full h-full object-cover" /> : <UserCircle2 className="w-5 h-5 text-muted-foreground" />}
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-foreground tracking-tight">{activeChatName}</h3>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-transparent">
              {messages.map((msg, i) => {
                if (msg.type === 'system') return null;

                const bgClass = msg.fromMe 
                  ? 'bg-blue-900 text-white rounded-l-xl rounded-br-sm rounded-tr-xl shadow-sm' 
                  : 'bg-muted/80 text-foreground rounded-r-xl rounded-bl-sm rounded-tl-xl border border-border/40 shadow-sm';

                return (
                  <div key={msg.id || i} className={`flex ${msg.fromMe ? 'justify-end' : 'justify-start'}`}>
                    <div className={cn("max-w-[85%] md:max-w-[65%] px-3.5 py-2", bgClass)}>
                      <p className="text-[13px] break-words whitespace-pre-wrap leading-relaxed">{msg.body}</p>
                      
                      {msg.hasMedia && <MediaMessageRenderer message={msg} tenantId={user?.tenantId!} chatId={activeChat.id} />}

                      <span className="text-[10px] opacity-70 mt-1 flex justify-end items-center gap-1">
                        {new Date(msg.timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {msg.fromMe && (
                          <span className="ml-1 text-white/90">
                            {msg.ack === undefined ? (
                              <Clock size={10} className="opacity-70 animate-pulse" />
                            ) : msg.ack === 1 ? (
                              <Check size={12} />
                            ) : msg.ack >= 2 ? (
                              <CheckCheck size={12} className={msg.ack >= 3 ? "text-blue-300" : ""} />
                            ) : (
                              <Check size={12} className="opacity-50" />
                            )}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} className="h-2" />
            </div>

            <div className="p-4 bg-transparent border-t border-border/40 shrink-0">
              {attachment && (
                <div className="mb-3 p-3 bg-[#1a1a1a] rounded-lg flex items-center justify-between border border-[#2a2a2a]">
                  <div className="flex items-center gap-3">
                    <FileText className="text-emerald-500" size={18} />
                    <span className="text-xs font-bold text-zinc-200 truncate max-w-[200px]">{attachment.filename}</span>
                  </div>
                  <button onClick={() => setAttachment(null)} className="p-1 hover:bg-rose-500/10 text-rose-500 rounded-md transition-colors">
                    <X size={14} />
                  </button>
                </div>
              )}
              
              <form onSubmit={handleSendMessage} className="flex items-end gap-3">
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileChange} 
                  className="hidden" 
                  accept="image/*,audio/*,video/*,.pdf,.doc,.docx"
                />
                <button 
                  type="button" 
                  onClick={() => fileInputRef.current?.click()}
                  className="h-[46px] w-[46px] bg-[#1a1a1a] hover:bg-[#202020] text-zinc-400 hover:text-zinc-200 rounded-xl flex items-center justify-center transition-colors shrink-0"
                  title="Anexar arquivo"
                >
                  <Paperclip className="w-5 h-5" />
                </button>
                
                <div className="flex-1 bg-muted/40 border border-border/40 rounded-[24px] overflow-hidden focus-within:border-zinc-500 focus-within:bg-muted/60 transition-all px-2">
                  <textarea 
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage(e);
                      }
                    }}
                    placeholder="Mensagem"
                    className="w-full bg-transparent text-sm text-foreground p-3 resize-none focus:outline-none min-h-[44px] max-h-[140px] placeholder:text-muted-foreground flex items-center"
                    rows={1}
                  />
                </div>
                
                <button 
                  type="submit"
                  disabled={!inputText.trim() && !attachment}
                  className="h-[46px] w-[46px] bg-blue-900 text-white rounded-full flex items-center justify-center hover:bg-blue-950 disabled:opacity-40 disabled:cursor-not-allowed transition-all shrink-0 shadow-md"
                >
                  <Send className="w-5 h-5 ml-1" />
                </button>
              </form>
            </div>
            </motion.div>
          ) : (
            <motion.div 
              key="chat-empty"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.3 }}
              className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-8 text-center bg-transparent h-full w-full min-h-0"
            >
            <div className="w-20 h-20 bg-[#131313] rounded-full flex items-center justify-center mb-6 border border-[#1f1f1f]">
              <MessageCircle className="w-10 h-10 text-zinc-600" />
            </div>
            <h3 className="text-lg font-bold text-zinc-200 mb-2">Central de Relacionamento</h3>
            <p className="text-sm font-medium max-w-[300px] leading-relaxed text-zinc-500">
              Selecione um cliente na lista à esquerda para visualizar o histórico de mensagens e os pedidos associados a ele.
            </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>


      
      {/* ─── MODAL NOVA CONVERSA ─── */}
      <AnimatePresence>
        {isNewChatModalOpen && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-card w-full max-w-md rounded-2xl shadow-xl overflow-hidden border border-border/50"
            >
              <div className="p-4 border-b border-border/50 flex items-center justify-between bg-muted/30">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <MessageCircle size={18} className="text-primary" />
                  Nova Conversa
                </h3>
                <button onClick={() => setIsNewChatModalOpen(false)} className="p-1.5 hover:bg-muted rounded-md">
                  <X size={18} />
                </button>
              </div>
              <form className="p-5 flex flex-col gap-4" onSubmit={(e) => {
                e.preventDefault();
                const cleanPhone = newChatPhone.replace(/\D/g, '');
                if (cleanPhone.length < 10) {
                  setErrorMsg("Número de telefone inválido.");
                  return;
                }
                const formattedPhone = cleanPhone.startsWith('55') && cleanPhone.length >= 12 ? cleanPhone : `55${cleanPhone}`;
                const chatId = `${formattedPhone}@s.whatsapp.net`;
                
                const existing = chats.find(c => c.id === chatId);
                if (existing) {
                  setActiveChat(existing);
                } else {
                  setActiveChat({
                    id: chatId,
                    name: newChatName || newChatPhone,
                    unreadCount: 0,
                    timestamp: Date.now() / 1000,
                    lastMessage: ""
                  });
                }
                setIsNewChatModalOpen(false);
                setNewChatName("");
                setNewChatPhone("");
              }}>
                <div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase mb-1">Telefone (com DDD)</label>
                  <input
                    type="text"
                    required
                    value={newChatPhone}
                    onChange={e => setNewChatPhone(e.target.value)}
                    placeholder="Ex: 92981234567"
                    className="w-full bg-background border border-border/50 rounded-xl px-4 py-2 text-sm focus:border-primary outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase mb-1">Nome do Cliente (Opcional)</label>
                  <input
                    type="text"
                    value={newChatName}
                    onChange={e => setNewChatName(e.target.value)}
                    placeholder="Ex: João Silva"
                    className="w-full bg-background border border-border/50 rounded-xl px-4 py-2 text-sm focus:border-primary outline-none transition-colors"
                  />
                </div>
                {errorMsg && <p className="text-xs text-rose-500 font-medium">{errorMsg}</p>}
                <div className="pt-2 flex justify-end gap-2">
                  <button type="button" onClick={() => setIsNewChatModalOpen(false)} className="px-4 py-2 text-sm font-bold text-muted-foreground hover:bg-muted rounded-xl transition-colors">
                    Cancelar
                  </button>
                  <button type="submit" className="px-4 py-2 text-sm font-bold bg-primary text-primary-foreground rounded-xl transition-colors shadow-sm">
                    Iniciar Conversa
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
