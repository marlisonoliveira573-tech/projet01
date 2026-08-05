"use client";

import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin, Package, CheckCircle2, AlertCircle,
  User, Phone, Navigation2, ArrowRight, Bike, Car, LifeBuoy,
  Wifi, WifiOff, Loader2, LogOut, Lock, Camera,
  Home, ListOrdered, Wallet, User as UserIcon, Bell, Calendar, ChevronRight, Eye, EyeOff
} from "lucide-react";
import { cn } from "@/lib/utils";
import { 
  getCourierByToken, 
  updateCourierDeliveryStatus,
  getCourierDashboardStats,
  getAvailableOrders,
  assignOrderCourier,
  updateOrderStatus,
  loginCourier,
  getCourierEarnings,
  refuseOrderCourier,
  setCourierActivityStatus,
  updateCourierPhoto
} from "@/app/actions";

export default function CourierPortalUnified({ params }: { params: { slug: string } }) {
  const [mounted, setMounted] = useState(false);
  const [activeToken, setActiveToken] = useState<string | null>(null);

  // Login Form State
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  // Tracking State
  const [status, setStatus] = useState<"CONNECTING" | "READY" | "ERROR">("CONNECTING");
  const [errorMsg, setErrorMsg] = useState("");
  const socketRef = useRef<Socket | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const [courierInfo, setCourierInfo] = useState<any>(null);
  const [toast, setToast] = useState("");
  const [gpsStatus, setGpsStatus] = useState<"pending" | "requesting" | "active" | "denied" | "error" | "unsupported">("pending");
  const [socketConnected, setSocketConnected] = useState(false);
  const wakeLockRef = useRef<any>(null);
  
  // Photo Upload State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !courierInfo) return;
    
    setPhotoUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement("canvas");
          const MAX_SIZE = 256;
          let width = img.width;
          let height = img.height;
          
          if (width > height) {
            if (width > MAX_SIZE) {
              height *= MAX_SIZE / width;
              width = MAX_SIZE;
            }
          } else {
            if (height > MAX_SIZE) {
              width *= MAX_SIZE / height;
              height = MAX_SIZE;
            }
          }
          
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(img, 0, 0, width, height);
          
          const compressedBase64 = canvas.toDataURL("image/jpeg", 0.7);
          
          const res = await updateCourierPhoto(courierInfo.id, compressedBase64);
          if (res.success) {
            setCourierInfo({ ...courierInfo, photoUrl: compressedBase64 });
            showToast("Foto atualizada com sucesso!");
          } else {
            showToast("Erro ao atualizar foto: " + res.error);
          }
          setPhotoUploading(false);
        };
        img.src = event.target?.result as string;
      };
      reader.readAsDataURL(file);
    } catch (error) {
      showToast("Erro ao processar imagem.");
      setPhotoUploading(false);
    }
  };
  
  // Dashboard & Navigation State
  const [currentTab, setCurrentTab] = useState<"HOME" | "LIST" | "WALLET" | "PROFILE">("HOME");
  const [showNotifications, setShowNotifications] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const isOnlineRef = useRef(false);
  const lastCoordsRef = useRef<{lat: number, lng: number} | null>(null);
  
  // Data State
  const [stats, setStats] = useState({ todayCount: 0, weekCount: 0, filteredCount: 0 });
  const [dateFilter, setDateFilter] = useState("");
  const [availableOrders, setAvailableOrders] = useState<any[]>([]);
  const [activeOrder, setActiveOrder] = useState<any>(null);
  const [earnings, setEarnings] = useState<{todayBalance: number, history: any[], todayOrders?: any[]}>({ todayBalance: 0, history: [], todayOrders: [] });
  const [showBalance, setShowBalance] = useState(true);
  const [startedOrderIds, setStartedOrderIds] = useState<string[]>([]);

  // Carregar startedOrderIds do localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem("startedOrderIds");
      if (stored) setStartedOrderIds(JSON.parse(stored));
    } catch (e) {}
  }, []);

  // Modal State
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    action: 'ACCEPT' | 'START' | 'FINISH' | 'REJECT';
    order: any | null;
  }>({ isOpen: false, action: 'ACCEPT', order: null });

  // Refresh Trigger for WebSockets
  const [refreshKey, setRefreshKey] = useState(0);

  // ─── INITIALIZATION ──────────────────────────────────────
  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem("courierToken");
      if (saved) setActiveToken(saved);
    } catch {}
    document.title = "GestorJet - Entregadores";
  }, []);

  const handleLogout = () => {
    try { localStorage.removeItem("courierToken"); } catch {}
    setActiveToken(null);
    setCourierInfo(null);
    setGpsStatus("pending");
    setSocketConnected(false);
    setStatus("CONNECTING");
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  // ─── FETCH DATA ──────────────────────────────────────────
  const fetchDashboardData = async (courier: any) => {
    if (!courier) return;
    
    // Stats
    const statsRes = await getCourierDashboardStats(courier.id, courier.tenantId, dateFilter);
    if (statsRes.success) {
      setStats({
        todayCount: statsRes.todayCount || 0,
        weekCount: statsRes.weekCount || 0,
        filteredCount: statsRes.filteredCount || 0
      });
    }

    // Available Orders & Active Order
    const ordersRes = await getAvailableOrders(courier.tenantId, courier.id);
    if (ordersRes.success && ordersRes.data) {
      // Pedido ativo é aquele que está OUT_FOR_DELIVERY para este courier
      const currentActive = ordersRes.data.find((o: any) => o.status === 'OUT_FOR_DELIVERY' && o.courierId === courier.id)
        || ordersRes.data.find((o: any) => o.status === 'READY' && o.courierId === courier.id); // ou atribuído aguardando iniciar

      setActiveOrder(currentActive || null);

      // Sincronizar pedidos iniciados com o servidor
      const serverStartedIds = ordersRes.data
        .filter((o: any) => o.status === 'OUT_FOR_DELIVERY' && o.courierId === courier.id)
        .map((o: any) => o.id);
      
      setStartedOrderIds(prev => {
        const merged = Array.from(new Set([...prev, ...serverStartedIds]));
        localStorage.setItem('startedOrderIds', JSON.stringify(merged));
        return merged;
      });

      // Disponíveis são os READY (com ou sem courierId se for ele mesmo) - Mas escondendo os que ele rejeitou
      let rejectedOrders: string[] = [];
      try {
        const stored = localStorage.getItem("rejectedOrders");
        if (stored) rejectedOrders = JSON.parse(stored);
      } catch (e) {}

      const available = ordersRes.data.filter((o: any) => o.status === 'READY' && o.id !== currentActive?.id && !rejectedOrders.includes(o.id));
      setAvailableOrders(available);
    }

    // Earnings
    const earningsRes = await getCourierEarnings(courier.tenantId, courier.id);
    if (earningsRes.success && earningsRes.data) {
      setEarnings(earningsRes.data);
    }
  };

  useEffect(() => {
    if (courierInfo) {
      fetchDashboardData(courierInfo);
    }
  }, [courierInfo, dateFilter, refreshKey]);


  // ─── AUTH & SOCKET ───────────────────────────────────────
  useEffect(() => {
    if (!activeToken) return;

    setStatus("CONNECTING");

    const validateAuth = () => {
      getCourierByToken(activeToken)
        .then(res => {
          if (res.success && res.data) {
            // Update courier info in case their name/vehicle changed
            setCourierInfo((prev: any) => JSON.stringify(prev) !== JSON.stringify(res.data) ? res.data : prev);
            if (status === "CONNECTING") {
              const initOnline = res.data.status !== 'OFFLINE';
              setIsOnline(initOnline);
              isOnlineRef.current = initOnline;
              connectSocket(res.data);
              startTracking(res.data);
              setStatus("READY");
            }
          } else {
            handleLogout();
          }
        })
        .catch(() => {
          if (status === "CONNECTING") {
            setStatus("ERROR");
            setErrorMsg("Erro ao carregar entregador.");
          }
        });
    };

    validateAuth();
    
    // Check auth status every 1 minute to ensure the account wasn't deactivated/deleted
    const authInterval = setInterval(validateAuth, 60000);

    return () => {
      clearInterval(authInterval);
      if (socketRef.current) socketRef.current.disconnect();
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
    };
  }, [activeToken]);

  const connectSocket = (courier: any) => {
    const socketUrl = typeof window !== 'undefined' ? window.location.origin : "http://localhost:3002";
    const socket = io(socketUrl, { reconnection: true });
    socketRef.current = socket;

    socket.on("connect", () => {
      setSocketConnected(true);
      socket.emit("join_tenant", courier.tenantId);
      
      if (isOnlineRef.current && lastCoordsRef.current) {
        socket.emit("update_location", {
          tenantId: courier.tenantId, courierId: courier.id,
          lat: lastCoordsRef.current.lat, lng: lastCoordsRef.current.lng
        });
      }
    });

    socket.on("disconnect", () => setSocketConnected(false));

    // Listen for order updates
    socket.on("orders_updated", () => setRefreshKey(prev => prev + 1));
    socket.on("order_status_changed", () => setRefreshKey(prev => prev + 1));
  };

  // ─── GPS TRACKING (Resumido) ─────────────────────────────
  const startTracking = (courier: any) => {
    if (typeof window !== 'undefined' && window.isSecureContext === false && window.location.hostname !== 'localhost') {
      showToast("Aviso: Navegadores bloqueiam GPS em HTTP.");
      // We will not return here, we will let the browser try anyway.
    }
    if (!("geolocation" in navigator)) { setGpsStatus("unsupported"); return; }
    setGpsStatus("requesting");
    
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsStatus("active");
        if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = navigator.geolocation.watchPosition(
          (p) => {
            lastCoordsRef.current = { lat: p.coords.latitude, lng: p.coords.longitude };
            if (socketRef.current?.connected && isOnlineRef.current) {
              socketRef.current.emit("update_location", {
                tenantId: courier.tenantId, courierId: courier.id,
                lat: p.coords.latitude, lng: p.coords.longitude
              });
            }
          },
          () => setGpsStatus("error"),
          { enableHighAccuracy: true }
        );
      },
      (err) => {
        showToast("Erro do Navegador: " + err.message);
        setGpsStatus(err.code === err.PERMISSION_DENIED ? "denied" : "error");
      },
      { enableHighAccuracy: true }
    );
  };

  // ─── ACTIONS ─────────────────────────────────────────────
  const handleActionConfirm = async () => {
    if (!confirmModal.order || !courierInfo) return;
    
    const { action, order } = confirmModal;
    setTimeout(() => setConfirmModal({ isOpen: false, action: 'ACCEPT', order: null }), 0);

    try {
      if (action === 'ACCEPT') {
        await assignOrderCourier(courierInfo.tenantId, order.id, courierInfo.id);
        showToast("Pedido aceito com sucesso!");
      } 
      else if (action === 'REJECT') {
        if (order.courierId === courierInfo.id) {
           await refuseOrderCourier(courierInfo.tenantId, order.id);
        }
        
        let rejectedOrders: string[] = [];
        try {
          const stored = localStorage.getItem("rejectedOrders");
          if (stored) rejectedOrders = JSON.parse(stored);
          if (!rejectedOrders.includes(order.id)) rejectedOrders.push(order.id);
          localStorage.setItem("rejectedOrders", JSON.stringify(rejectedOrders));
        } catch (e) {}

        setAvailableOrders(prev => prev.filter(o => o.id !== order.id));
        
        // Notify management dashboard
        if (socketRef.current) {
          socketRef.current.emit("courier_rejected_order", {
            tenantId: courierInfo.tenantId,
            orderId: order.id,
            orderNumber: order.orderNumber,
            courierName: courierInfo.name
          });
        }
        
        showToast("Pedido recusado.");
      }
      else if (action === 'START') {
        const next = [...startedOrderIds, order.id];
        setStartedOrderIds(next);
        localStorage.setItem('startedOrderIds', JSON.stringify(next));
        
        // Update both the courier status and the order status!
        await updateOrderStatus(courierInfo.tenantId, order.id, 'OUT_FOR_DELIVERY');
        await setCourierActivityStatus(courierInfo.tenantId, courierInfo.id, 'DELIVERING');
        
        if (socketRef.current) {
          socketRef.current.emit("courier_status_update", {
            tenantId: courierInfo.tenantId, 
            courierId: courierInfo.id,
            status: 'DELIVERING'
          });
        }
        showToast("Entrega iniciada! Dirija com cuidado.");
      }
      else if (action === 'FINISH') {
        await updateOrderStatus(courierInfo.tenantId, order.id, 'COMPLETED');
        
        const next = startedOrderIds.filter(id => id !== order.id);
        setStartedOrderIds(next);
        localStorage.setItem('startedOrderIds', JSON.stringify(next));
        
        if (next.length === 0) {
          await setCourierActivityStatus(courierInfo.tenantId, courierInfo.id, 'AVAILABLE');
          if (socketRef.current) {
            socketRef.current.emit("courier_status_update", {
              tenantId: courierInfo.tenantId, 
              courierId: courierInfo.id,
              status: 'AVAILABLE'
            });
          }
        }
        
        showToast("Entrega finalizada com sucesso!");
      }
      
      setRefreshKey(k => k + 1);
      
      // Notify via socket
      if (socketRef.current) {
        socketRef.current.emit("orders_updated", { tenantId: courierInfo.tenantId });
      }
    } catch (e) {
      showToast("Ocorreu um erro ao processar a ação.");
    }
  };

  const handleToggleOnline = async () => {
    const newStatus = !isOnline;
    setIsOnline(newStatus);
    isOnlineRef.current = newStatus;
    
    const stringStatus = newStatus ? 'AVAILABLE' : 'OFFLINE';

    if (socketRef.current?.connected && courierInfo) {
      socketRef.current.emit("courier_status_update", {
        tenantId: courierInfo.tenantId, 
        courierId: courierInfo.id,
        status: stringStatus
      });
    }

    if (newStatus && lastCoordsRef.current && socketRef.current?.connected && courierInfo) {
      socketRef.current.emit("update_location", {
        tenantId: courierInfo.tenantId, courierId: courierInfo.id,
        lat: lastCoordsRef.current.lat, lng: lastCoordsRef.current.lng
      });
    }

    if (courierInfo) {
       await updateCourierDeliveryStatus(courierInfo.id, stringStatus);
    }
  };

  // ─── LOGIN VIEW ──────────────────────────────────────────
  if (!activeToken) {
    const handleLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoginLoading(true); setLoginError("");
      
      const res = await loginCourier(login, password, params.slug);
      
      if (res.success && res.data) {
        if (rememberMe) localStorage.setItem("courierToken", res.data);
        setActiveToken(res.data);
      } else {
        setLoginError((res as any).error || "Erro ao fazer login");
      }
      setLoginLoading(false);
    };

    return (
      <div className="min-h-screen bg-black flex flex-col p-6 relative selection:bg-blue-500/30 w-full max-w-md mx-auto overflow-x-hidden border-x border-zinc-900/50">
        <div className="flex-1 flex flex-col justify-center max-w-sm mx-auto w-full relative z-10">
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="text-center mb-10">
            <div className="mx-auto -mb-10 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/courier-hero.jpg?v=1" alt="Entregador GestorJet" className="w-72 h-auto object-contain" />
            </div>
            <h1 className="text-3xl font-black tracking-tight mb-1">
              <span className="text-blue-600">Gestor</span><span className="text-zinc-400">Jet</span>
            </h1>
            <p className="text-sm text-zinc-500 font-bold tracking-widest uppercase">Entregadores</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}>
            <h2 className="text-xl font-bold text-white mb-6">Entrar</h2>
            {loginError && (
              <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm font-medium flex items-center gap-2">
                <AlertCircle size={16} />{loginError}
              </div>
            )}
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <User size={18} className="text-zinc-500" />
                  </div>
                  <input type="text" value={login} onChange={e => setLogin(e.target.value)} required placeholder="Seu Login"
                    className="w-full pl-11 pr-4 py-3.5 bg-zinc-900 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>
              <div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Lock size={18} className="text-zinc-500" />
                  </div>
                  <input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="Sua Senha"
                    className="w-full pl-11 pr-4 py-3.5 bg-zinc-900 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-1 pb-2">
                <div onClick={() => setRememberMe(!rememberMe)} className="flex items-center gap-2 cursor-pointer group">
                  <div className={cn("w-5 h-5 rounded-md border flex items-center justify-center transition-colors", rememberMe ? "bg-blue-600 border-blue-600" : "border-zinc-700 bg-zinc-900 group-hover:border-zinc-500")}>
                    {rememberMe && <CheckCircle2 size={14} className="text-white" />}
                  </div>
                  <span className="text-sm font-medium text-zinc-400 select-none">Lembrar-me</span>
                </div>
                <button type="button" onClick={() => setShowForgotPassword(true)} className="text-sm font-medium text-blue-500 hover:text-blue-400 transition-colors">
                  Esqueci a senha
                </button>
              </div>
              <button type="submit" disabled={loginLoading} className="w-full py-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-70 transition-all shadow-lg shadow-blue-600/20 active:scale-[0.98]">
                {loginLoading ? <Loader2 size={18} className="animate-spin" /> : "Confirmar"}
              </button>
            </form>
          </motion.div>
          
          <AnimatePresence>
            {showForgotPassword && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-md">
                <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} transition={{ type: "spring", bounce: 0.3, duration: 0.4 }} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 w-full max-w-sm shadow-2xl relative overflow-hidden flex flex-col items-center">
                  <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-blue-500 to-cyan-400" />
                  <div className="w-16 h-16 rounded-full bg-blue-500/10 flex items-center justify-center mb-4 mt-2">
                    <Lock className="text-blue-400" size={32} />
                  </div>
                  <h3 className="text-xl font-bold text-white text-center mb-2">Recuperação de Senha</h3>
                  <p className="text-zinc-400 text-center text-sm mb-6 leading-relaxed px-2">
                    Para manter sua conta segura, por favor solicite ao <strong>gerente do seu estabelecimento</strong> que redefina a sua senha pelo painel do GestorJet.
                  </p>
                  <button onClick={() => setShowForgotPassword(false)} className="w-full py-4 rounded-xl bg-white text-black hover:bg-zinc-200 font-bold text-sm transition-all shadow-lg active:scale-[0.98]">
                    Entendi
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
          
        </div>
      </div>
    );
  }

  if (status === "CONNECTING") {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-6 text-center w-full max-w-md mx-auto border-x border-zinc-900/50">
        <Loader2 size={48} className="text-blue-500 animate-spin mb-6" />
        <h1 className="text-xl font-bold text-white mb-2">Conectando...</h1>
      </div>
    );
  }

  // ─── MAIN APP VIEW ─────────────────────────────────────────
  return (
    <div className="min-h-[100dvh] bg-zinc-950 text-white flex flex-col pb-[calc(5rem+env(safe-area-inset-bottom))] w-full max-w-md mx-auto relative shadow-2xl overflow-x-hidden border-x border-zinc-900/50">
      
      {/* HEADER */}
      <div className="px-5 pt-6 pb-4 border-b border-zinc-900 bg-zinc-950 sticky top-0 z-40">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
             <h1 className="text-xl font-black tracking-tight flex items-center gap-1">
              <span className="text-blue-600">Gestor</span><span className="text-zinc-400">Jet</span>
            </h1>
          </div>
          
          <div className="flex items-center gap-4">
            {/* ONLINE TOGGLE */}
            <div className="flex items-center gap-2 bg-zinc-900 px-3 py-1.5 rounded-full border border-zinc-800">
              <span className={cn("text-[10px] font-bold uppercase", isOnline ? "text-blue-500" : "text-zinc-500")}>
                {isOnline ? "Online" : "Offline"}
              </span>
              <button 
                onClick={handleToggleOnline}
                className={cn("w-10 h-5 rounded-full relative transition-colors duration-300", isOnline ? "bg-blue-600" : "bg-zinc-700")}
              >
                <div className={cn("w-4 h-4 bg-white rounded-full absolute top-0.5 transition-all duration-300 shadow-sm", isOnline ? "left-5" : "left-0.5")} />
              </button>
            </div>

            {/* NOTIFICATIONS */}
            <div className="relative flex items-center">
              <button onClick={() => setShowNotifications(!showNotifications)} className="text-zinc-400 hover:text-white relative transition-colors">
                 <Bell size={20} />
                 {availableOrders.length > 0 && (
                   <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-blue-600 rounded-full border-2 border-zinc-950" />
                 )}
              </button>
              
              <AnimatePresence>
                {showNotifications && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 top-8 w-60 bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-2xl z-50 origin-top-right"
                  >
                    <h3 className="text-sm font-bold text-white mb-2 pb-2 border-b border-zinc-800">Notificações</h3>
                    {availableOrders.length > 0 ? (
                      <p className="text-xs text-zinc-400">Você tem {availableOrders.length} pedido(s) aguardando aceitação!</p>
                    ) : (
                      <p className="text-xs text-zinc-500 italic text-center py-4">Não há notificações no momento.</p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* LOGOUT */}
            <button onClick={handleLogout} className="text-zinc-400 hover:text-rose-400 transition-colors" title="Sair">
               <LogOut size={20} />
            </button>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 overflow-y-auto">
        <AnimatePresence mode="wait">
          
          {/* ─── HOME TAB ─── */}
          {currentTab === "HOME" && (
            <motion.div key="home" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="p-5 space-y-6">
              
              {/* GPS WARNING BANNER */}
              <AnimatePresence>
                {gpsStatus !== 'active' && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0, scale: 0.95, marginBottom: 0 }} 
                    animate={{ opacity: 1, height: 'auto', scale: 1, marginBottom: 24 }} 
                    exit={{ opacity: 0, height: 0, scale: 0.95, marginBottom: 0 }}
                    transition={{ type: 'spring', bounce: 0.3, duration: 0.5 }}
                    className="relative overflow-hidden bg-zinc-900/80 backdrop-blur-sm border border-blue-500/20 rounded-2xl p-4 shadow-lg shadow-blue-500/5 origin-top"
                  >
                    <div className="absolute top-0 left-0 w-1 h-full bg-blue-500 rounded-l-2xl"></div>
                    <div className="flex items-start gap-3">
                      <div className="bg-blue-500/10 p-2.5 rounded-full shrink-0">
                        <MapPin size={20} className="text-blue-500 animate-pulse" />
                      </div>
                      <div className="flex-1">
                        <h4 className="text-sm text-white font-bold mb-1">
                          Sinal de GPS inativo
                        </h4>
                        <p className="text-[12px] text-zinc-400 mb-3 leading-relaxed">
                          {gpsStatus === 'denied' ? 'O acesso ao GPS foi bloqueado no seu navegador.' : 
                           gpsStatus === 'error' ? 'Houve um erro de conexão com o GPS do aparelho.' : 
                           'Aguardando liberação de acesso à sua localização...'}
                        </p>
                        {(gpsStatus === 'denied' || gpsStatus === 'error') && (
                          <button onClick={() => courierInfo && startTracking(courierInfo)} className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] px-4 py-2 rounded-xl active:scale-95 transition-all shadow-md shadow-blue-600/20 uppercase tracking-wider">
                            Conectar GPS
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              
              {/* ACTIVE ORDER SECTION */}
              <div>
                <div className="flex justify-between items-center mb-3">
                  <h2 className="font-bold text-zinc-100 flex items-center gap-2">
                    <Bike size={18} className="text-blue-500" />
                    {activeOrder ? "Pedido Ativo" : "Próximo Pedido"}
                  </h2>
                  <button onClick={() => setCurrentTab('LIST')} className="text-xs text-blue-500 font-bold hover:text-blue-400">
                    Ver tudo
                  </button>
                </div>

                {activeOrder ? (
                  <div className="bg-zinc-900 border border-zinc-800/80 rounded-3xl p-5 shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-blue-500 to-blue-700" />
                    
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-zinc-500 tracking-wider">ID do pedido</span>
                        <p className="text-sm font-mono font-bold text-zinc-300">#{activeOrder.orderNumber}</p>
                      </div>
                      {activeOrder.paymentMethod === 'CASH' && (
                        <div className="flex items-center gap-1.5 bg-red-500/10 px-2.5 py-1.5 rounded-lg text-red-500 text-[10px] font-bold border border-red-500/20">
                          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" /> Pagamento na Entrega
                        </div>
                      )}
                    </div>
                    
                    <div className="flex gap-4 items-center mb-6 bg-zinc-950/50 p-3 rounded-2xl border border-zinc-800/50">
                      <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500 shrink-0">
                        <Package size={24} />
                      </div>
                      <div className="flex-1 overflow-hidden">
                        <h3 className="font-bold text-lg text-white leading-tight truncate">{activeOrder.customerName || "Cliente"}</h3>
                        <p className="text-xs text-zinc-400 flex items-start gap-1 mt-1.5">
                          <MapPin size={14} className="text-blue-500 shrink-0 mt-0.5" /> 
                          <span className="line-clamp-2">{activeOrder.address || "Endereço não informado"}</span>
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button 
                        onClick={() => setCurrentTab('LIST')}
                        className="py-3 bg-zinc-800 hover:bg-zinc-700 text-white font-bold rounded-xl text-sm transition-colors"
                      >
                        Detalhes
                      </button>
                      <button 
                        onClick={() => {
                          if (activeOrder.status === 'READY') {
                            setConfirmModal({ isOpen: true, action: 'START', order: activeOrder });
                          } else {
                            setConfirmModal({ isOpen: true, action: 'FINISH', order: activeOrder });
                          }
                        }}
                        className="py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 transition-all"
                      >
                        {activeOrder.status === 'READY' ? (
                          <>Iniciar <ArrowRight size={16}/></>
                        ) : (
                          <>Finalizar <CheckCircle2 size={16}/></>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-zinc-900/50 border border-zinc-800/50 rounded-2xl p-6 text-center text-zinc-500">
                    <Package size={32} className="mx-auto mb-2 opacity-20" />
                    <p className="text-sm">Nenhum pedido ativo no momento.</p>
                  </div>
                )}
              </div>

              {/* STATS SECTION */}
              <div>
                <div className="flex justify-between items-center mb-3">
                  <h2 className="font-bold text-zinc-100">Pedidos</h2>
                  <div className="relative">
                    <Calendar size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                    <input 
                      type="date" 
                      value={dateFilter}
                      onChange={e => setDateFilter(e.target.value)}
                      className="bg-zinc-900 border border-zinc-800 text-zinc-300 text-xs rounded-lg pl-8 pr-3 py-1.5 focus:outline-none focus:border-blue-500 [color-scheme:dark]"
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-blue-600 rounded-2xl p-5 text-center shadow-lg shadow-blue-600/20 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-white/10 rounded-bl-[100px]" />
                    <p className="text-4xl font-black text-white mb-1">{dateFilter ? stats.filteredCount : stats.todayCount}</p>
                    <p className="text-xs font-bold text-blue-100">
                      {dateFilter ? "Pedidos na data" : "Pedidos de hoje"}
                    </p>
                  </div>
                  
                  <div className="bg-zinc-800 rounded-2xl p-5 text-center border border-zinc-700 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-white/5 rounded-bl-[100px]" />
                    <p className="text-4xl font-black text-white mb-1">{stats.weekCount}</p>
                    <p className="text-xs font-bold text-zinc-400">Pedidos desta semana</p>
                  </div>
                </div>
              </div>

              {/* PENDING NOTIFICATION BANNER */}
              {availableOrders.length > 0 && (
                <div 
                  onClick={() => setCurrentTab('LIST')}
                  className="bg-rose-500 text-white rounded-2xl p-4 flex items-center justify-between shadow-lg shadow-rose-500/20 cursor-pointer active:scale-[0.98] transition-transform"
                >
                  <div>
                    <p className="text-3xl font-black">{availableOrders.length}</p>
                    <p className="text-xs font-bold text-rose-100">Novos pedidos disponíveis</p>
                  </div>
                  <ChevronRight size={24} className="opacity-70" />
                </div>
              )}
            </motion.div>
          )}

          {/* ─── LIST TAB ─── */}
          {currentTab === "LIST" && (
            <motion.div key="list" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="p-5">
              <h2 className="text-xl font-bold mb-4">Pedidos Disponíveis</h2>
              
              <div className="space-y-6">
                {[...(activeOrder ? [activeOrder] : []), ...availableOrders].map((order) => {
                  const paymentName = order.paymentMethod ? (
                    order.paymentMethod === 'CASH' ? 'Dinheiro' :
                    order.paymentMethod === 'PIX' ? 'Pix' :
                    order.paymentMethod.includes('CREDIT') ? 'Crédito' :
                    order.paymentMethod.includes('DEBIT') ? 'Débito' :
                    'Pago Online'
                  ) : 'Não informado';

                  const isStarted = startedOrderIds.includes(order.id) || order.status === 'OUT_FOR_DELIVERY';

                  return (
                    <div key={order.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-lg relative overflow-hidden">
                      <div className="absolute top-0 left-0 w-1 h-full bg-blue-600" />
                      
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-blue-400 tracking-wider">Pedido #{order.orderNumber}</span>
                          <h3 className="font-bold text-lg text-white mt-1 leading-tight">{order.customerName || "Cliente"}</h3>
                        </div>
                        {order.paymentMethod === 'CASH' && (
                          <div className="flex items-center gap-1.5 bg-red-500/10 px-2 py-1 rounded text-red-500 text-[10px] font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500" /> COD
                          </div>
                        )}
                      </div>

                      <div className="space-y-4 mb-6">
                        <div className="flex gap-3">
                          <MapPin size={16} className="text-zinc-500 shrink-0 mt-0.5" />
                          <p className="text-sm text-zinc-300 leading-snug">{order.address || "Endereço não informado"}</p>
                        </div>
                        
                        {order.phone && (
                          <div className="flex gap-3">
                            <Phone size={16} className="text-zinc-500 shrink-0" />
                            <p className="text-sm text-zinc-300">{order.phone}</p>
                          </div>
                        )}

                        <div className="bg-zinc-800/50 rounded-xl p-3 border border-zinc-700/50">
                          <h4 className="text-[10px] font-bold uppercase text-zinc-500 mb-2">Itens do Pedido ({order.items?.length || 0})</h4>
                          <div className="space-y-2">
                            {order.items?.map((item: any, idx: number) => (
                              <div key={idx} className="text-xs text-zinc-300 flex justify-between">
                                <span><span className="text-blue-400 font-bold">{item.quantity}x</span> {item.name}</span>
                              </div>
                            ))}
                          </div>
                          {order.notes && (
                            <div className="mt-2 pt-2 border-t border-zinc-700/50">
                              <span className="text-[10px] font-bold uppercase text-amber-500">Observações:</span>
                              <p className="text-xs text-amber-200 mt-0.5">{order.notes}</p>
                            </div>
                          )}
                        </div>

                        <div className="flex justify-between items-center text-sm">
                          <span className="text-zinc-400">Pagamento</span>
                          <span className="font-bold text-zinc-200">{paymentName}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-zinc-400">Taxa de Entrega</span>
                          <span className="font-bold text-emerald-400">R$ {order.deliveryFee?.toFixed(2) || "0.00"}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm pt-2 border-t border-zinc-800">
                          <span className="text-zinc-400 font-bold">Total do Pedido</span>
                          <span className="font-black text-white text-base">R$ {order.total?.toFixed(2) || "0.00"}</span>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3 mb-3">
                        <button 
                          onClick={() => setConfirmModal({ isOpen: true, action: 'REJECT', order })}
                          disabled={isStarted}
                          className="py-3 border border-zinc-700 hover:bg-zinc-800 text-zinc-300 font-bold rounded-xl text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Recusar Entrega
                        </button>
                        <button 
                          onClick={() => setConfirmModal({ isOpen: true, action: 'START', order })}
                          disabled={isStarted}
                          className="py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm shadow-lg shadow-blue-600/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isStarted ? "Em Rota" : "Iniciar Entrega"}
                        </button>
                      </div>
                      <button 
                        onClick={() => setConfirmModal({ isOpen: true, action: 'FINISH', order })}
                        disabled={!isStarted}
                        className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm shadow-lg shadow-emerald-600/20 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Finalizar Entrega <CheckCircle2 size={16} />
                      </button>
                    </div>
                  );
                })}

                {availableOrders.length === 0 && !activeOrder && (
                  <div className="text-center py-10 text-zinc-500">
                    <CheckCircle2 size={40} className="mx-auto mb-3 opacity-20" />
                    <p>Você não tem pedidos pendentes.</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* WALLET / PROFILE PLACEHOLDERS */}
          {currentTab === "WALLET" && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="p-5 flex flex-col gap-6"
            >
              {/* Saldo de Hoje */}
              <div className="bg-gradient-to-br from-blue-600 to-blue-900 border border-blue-500/30 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
                {/* Efeito de brilho de fundo */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3"></div>
                <div className="absolute bottom-0 left-0 w-40 h-40 bg-black/10 rounded-full blur-2xl translate-y-1/3 -translate-x-1/4"></div>

                <div className="flex justify-between items-center mb-6 relative z-10">
                  <div className="flex items-center gap-2 text-blue-200 font-bold text-xs tracking-wider uppercase">
                    <Wallet size={14} className="text-blue-200" />
                    <span>Saldo do Dia</span>
                  </div>
                  <button onClick={() => setShowBalance(!showBalance)} className="text-blue-200 hover:text-white transition-colors p-2 bg-blue-900/50 rounded-full border border-blue-400/30 active:scale-95">
                    {showBalance ? <Eye size={16} /> : <EyeOff size={16} />}
                  </button>
                </div>
                
                <div className="relative z-10">
                  <span className="text-4xl font-black text-white tracking-tight drop-shadow-md">
                    {showBalance ? `R$ ${earnings.todayBalance.toFixed(2).replace('.', ',')}` : 'R$ •••••'}
                  </span>
                </div>
                
                <div className="mt-8 flex items-center justify-between relative z-10">
                  <p className="text-blue-200/80 text-[10px] font-bold tracking-widest uppercase">
                    Valores zeram à meia-noite
                  </p>
                  <div className="flex items-center opacity-90">
                    <div className="h-5 w-5 rounded-full bg-white z-10 shadow-sm border border-blue-100"></div>
                    <div className="h-5 w-5 rounded-full bg-blue-300 -ml-2 z-0 border border-blue-200"></div>
                  </div>
                </div>
              </div>

              {/* Histórico */}
              <div>
                <h3 className="text-zinc-400 font-bold mt-8 mb-4 px-1">Extrato de Ganhos</h3>
                {earnings.history.length === 0 && (!earnings.todayOrders || earnings.todayOrders.length === 0) ? (
                  <div className="text-center py-10 text-zinc-600">
                    <Wallet size={40} className="mx-auto mb-3 opacity-20" />
                    <p className="text-sm">Nenhuma entrega realizada ainda.</p>
                  </div>
                ) : (
                  <div className="space-y-6 pb-6">
                    {/* TODAY'S ORDERS */}
                    {earnings.todayOrders && earnings.todayOrders.length > 0 && (
                      <div>
                        <div className="flex items-center justify-between mb-3 px-1">
                          <h4 className="text-sm font-bold text-white">Hoje</h4>
                          <span className="text-xs text-emerald-500 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-md">+{earnings.todayBalance.toFixed(2).replace('.', ',')}</span>
                        </div>
                        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden divide-y divide-zinc-800/50">
                          {earnings.todayOrders.map((order: any, idx: number) => (
                            <div key={idx} className="p-4 flex items-center justify-between hover:bg-zinc-800/50 transition-colors">
                              <div className="flex items-center gap-3 relative">
                                <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center shrink-0">
                                  <Package size={16} className="text-blue-500" />
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-white leading-tight">
                                    Pedido #{order.orderNumber}
                                  </p>
                                  <p className="text-[11px] text-zinc-400 mt-0.5 truncate max-w-[150px]">
                                    {order.customerName || 'Cliente'} • {new Date(order.time).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'})}
                                  </p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-emerald-500 font-bold text-sm">
                                  {showBalance ? `+ R$ ${order.fee.toFixed(2).replace('.', ',')}` : 'R$ •••••'}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* HISTORY DAYS */}
                    {earnings.history.map((day: any, dIdx: number) => (
                      <div key={dIdx}>
                        <div className="flex items-center justify-between mb-3 px-1">
                          <h4 className="text-sm font-bold text-white">
                            {new Date(day.date + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}
                          </h4>
                          <span className="text-xs text-emerald-500 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-md">+{day.total.toFixed(2).replace('.', ',')}</span>
                        </div>
                        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden divide-y divide-zinc-800/50">
                          {day.orders && day.orders.map((order: any, idx: number) => (
                            <div key={idx} className="p-4 flex items-center justify-between hover:bg-zinc-800/50 transition-colors">
                              <div className="flex items-center gap-3 relative">
                                <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center shrink-0">
                                  <Package size={16} className="text-zinc-400" />
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-white leading-tight">
                                    Pedido #{order.orderNumber}
                                  </p>
                                  <p className="text-[11px] text-zinc-400 mt-0.5 truncate max-w-[150px]">
                                    {order.customerName || 'Cliente'} • {new Date(order.time).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'})}
                                  </p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-emerald-500 font-bold text-sm">
                                  {showBalance ? `+ R$ ${order.fee.toFixed(2).replace('.', ',')}` : 'R$ •••••'}
                                </p>
                              </div>
                            </div>
                          ))}
                          
                          {/* Fallback if no detailed orders were recorded for past days (to preserve backwards compatibility) */}
                          {(!day.orders || day.orders.length === 0) && (
                            <div className="p-4 flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center shrink-0">
                                  <Calendar size={16} className="text-zinc-400" />
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-white leading-tight">Ganhos do Dia</p>
                                  <p className="text-[11px] text-zinc-400 mt-0.5">{day.orderCount} corrida(s)</p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-emerald-500 font-bold text-sm">
                                  {showBalance ? `+ R$ ${day.total.toFixed(2).replace('.', ',')}` : 'R$ •••••'}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {currentTab === "PROFILE" && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="p-5 flex flex-col gap-6"
            >
              {/* HERO SECTION */}
              <div className="flex flex-col items-center text-center mt-4 mb-2">
                <input 
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  ref={fileInputRef} 
                  onChange={handlePhotoUpload} 
                />
                
                <div className="relative mb-4">
                  <div 
                    onClick={() => !photoUploading && fileInputRef.current?.click()}
                    className={cn(
                      "w-28 h-28 rounded-full bg-zinc-900 border-[3px] flex items-center justify-center shadow-2xl relative overflow-hidden group cursor-pointer transition-all duration-300",
                      isOnline ? "border-blue-500/50 shadow-[0_0_20px_rgba(0,104,255,0.15)]" : "border-zinc-800"
                    )}
                  >
                    {photoUploading && (
                      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-20">
                        <Loader2 className="w-6 h-6 text-white animate-spin" />
                      </div>
                    )}
                    
                    {courierInfo?.photoUrl ? (
                      <img src={courierInfo.photoUrl} alt="Avatar" className="w-full h-full object-cover relative z-10" />
                    ) : (
                      <>
                        <div className="absolute inset-0 bg-gradient-to-tr from-blue-600/20 to-blue-400/5 rounded-full"></div>
                        <span className="text-4xl font-black text-blue-500 relative z-10">
                          {courierInfo?.name?.charAt(0).toUpperCase()}
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    onClick={() => !photoUploading && fileInputRef.current?.click()}
                    disabled={photoUploading}
                    className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg border-4 border-[#09090b] hover:bg-blue-500 hover:scale-110 active:scale-95 transition-all z-30"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                </div>

                <h2 className="text-2xl font-black text-white">{courierInfo?.name || "Entregador"}</h2>
                {courierInfo?.login && (
                  <span className="text-sm font-mono text-zinc-400 mt-1 bg-zinc-900 px-3 py-1 rounded-full border border-zinc-800">
                    @{courierInfo.login}
                  </span>
                )}
              </div>

              {/* INFO CARDS */}
              <div className="bg-zinc-900 border border-zinc-800/60 rounded-3xl p-5 shadow-xl space-y-4">
                <div className="flex items-center gap-4 border-b border-zinc-800/50 pb-4">
                  <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center shrink-0">
                    <Phone className="text-blue-500" size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-0.5">Telefone</p>
                    <p className="text-sm font-bold text-white">{courierInfo?.phone || "Não informado"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 pt-1">
                  <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center shrink-0">
                    {courierInfo?.vehicle === 'MOTO' || courierInfo?.vehicle === 'moto' ? <Bike className="text-blue-500" size={18} /> : 
                     courierInfo?.vehicle === 'CARRO' || courierInfo?.vehicle === 'carro' ? <Car className="text-blue-500" size={18} /> : 
                     courierInfo?.vehicle === 'BIKE' || courierInfo?.vehicle === 'bicicleta' ? <Bike className="text-blue-500" size={18} /> : 
                     <UserIcon className="text-blue-500" size={18} />}
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-0.5">Veículo</p>
                    <p className="text-sm font-bold text-white">
                      {courierInfo?.vehicle === 'MOTO' || courierInfo?.vehicle === 'moto' ? 'Moto' : 
                       courierInfo?.vehicle === 'CARRO' || courierInfo?.vehicle === 'carro' ? 'Carro' : 
                       courierInfo?.vehicle === 'BIKE' || courierInfo?.vehicle === 'bicicleta' ? 'Bicicleta' : courierInfo?.vehicle || 'Outro'}
                    </p>
                  </div>
                  {courierInfo?.licensePlate && (
                    <div className="text-right">
                      <p className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-0.5">Placa</p>
                      <p className="text-sm font-mono font-bold text-zinc-300 bg-zinc-800 px-2 py-0.5 rounded">{courierInfo.licensePlate}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* ACTIONS */}
              <div className="bg-zinc-900 border border-zinc-800/60 rounded-3xl p-2 shadow-xl mt-2">
                <button onClick={handleLogout} className="w-full flex items-center justify-between p-4 hover:bg-rose-500/10 rounded-2xl transition-colors text-left group">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-zinc-800 group-hover:bg-rose-500/20 text-rose-500 flex items-center justify-center transition-colors">
                      <LogOut size={16} />
                    </div>
                    <span className="font-bold text-sm text-rose-500">Sair da Conta</span>
                  </div>
                </button>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>

      {/* BOTTOM NAVIGATION BAR */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-zinc-950 border-t border-zinc-900 px-6 py-2 pb-safe z-40 border-x border-zinc-900/50">
        <div className="flex justify-between items-center max-w-md mx-auto h-14">
          <button onClick={() => setCurrentTab('HOME')} className={cn("flex flex-col items-center gap-1 w-14 transition-colors", currentTab === 'HOME' ? "text-blue-500" : "text-zinc-500 hover:text-zinc-400")}>
            <Home size={22} className={currentTab === 'HOME' ? "fill-blue-500/20" : ""} />
            <span className="text-[9px] font-bold">Home</span>
          </button>
          
          <button onClick={() => setCurrentTab('LIST')} className={cn("flex flex-col items-center gap-1 w-14 transition-colors relative", currentTab === 'LIST' ? "text-blue-500" : "text-zinc-500 hover:text-zinc-400")}>
            <ListOrdered size={22} />
            <span className="text-[9px] font-bold">Pedidos</span>
            {availableOrders.length > 0 && (
              <span className="absolute top-0 right-2 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-zinc-950" />
            )}
          </button>
          
          <button onClick={() => setCurrentTab('WALLET')} className={cn("flex flex-col items-center gap-1 w-14 transition-colors", currentTab === 'WALLET' ? "text-blue-500" : "text-zinc-500 hover:text-zinc-400")}>
            <Wallet size={22} />
            <span className="text-[9px] font-bold">Ganhos</span>
          </button>
          
          <button onClick={() => setCurrentTab('PROFILE')} className={cn("flex flex-col items-center gap-1 w-14 transition-colors", currentTab === 'PROFILE' ? "text-blue-500" : "text-zinc-500 hover:text-zinc-400")}>
            <UserIcon size={22} />
            <span className="text-[9px] font-bold">Perfil</span>
          </button>
        </div>
      </div>

      {/* CONFIRMATION MODAL */}
      <AnimatePresence>
        {confirmModal.isOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl">
              <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center mb-4 mx-auto text-blue-500">
                <AlertCircle size={24} />
              </div>
              <h3 className="text-xl font-black text-center text-white mb-2">Confirmação</h3>
              <p className="text-zinc-400 text-sm text-center mb-6">
                {confirmModal.action === 'ACCEPT' && `Deseja aceitar o pedido #${confirmModal.order?.orderNumber}?`}
                {confirmModal.action === 'START' && `Iniciar a entrega do pedido #${confirmModal.order?.orderNumber}?`}
                {confirmModal.action === 'FINISH' && `Tem certeza que finalizou o pedido #${confirmModal.order?.orderNumber}?`}
                {confirmModal.action === 'REJECT' && `Recusar o pedido #${confirmModal.order?.orderNumber}? Ele será removido da sua lista.`}
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setTimeout(() => setConfirmModal({ isOpen: false, action: 'ACCEPT', order: null }), 0)}
                  className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-700 text-white font-bold rounded-xl text-sm"
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleActionConfirm}
                  className={cn("flex-1 py-3 font-bold rounded-xl text-sm text-white", 
                    confirmModal.action === 'REJECT' ? "bg-rose-600 hover:bg-rose-500" : "bg-blue-600 hover:bg-blue-500"
                  )}
                >
                  Confirmar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TOAST NOTIFICATION */}
      <AnimatePresence>
        {toast && (
          <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 50 }} className="fixed bottom-24 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[calc(28rem-2rem)] z-50 bg-blue-600 text-white rounded-xl py-3 px-4 text-center text-sm font-bold shadow-xl">
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
      
    </div>
  );
}
