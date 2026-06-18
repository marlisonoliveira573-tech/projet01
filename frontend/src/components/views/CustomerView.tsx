"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Plus, Minus, Trash2, MapPin, 
  CreditCard, Banknote, CheckCircle2, ChevronRight, ArrowLeft,
  User, Smartphone, X, Lock, Eye, EyeOff, Store, Image as ImageIcon, Clock,
  Flame, ShoppingBag, Bike, Award, Heart, ChefHat, Star, Sparkles,
  Coffee, Cake, Utensils
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useSession } from "@/contexts/SessionContext";
import { useOrders, Order } from "@/contexts/OrdersContext";
import { useProducts, Product } from "@/contexts/ProductsContext";
import { useSettings } from "@/contexts/SettingsContext";

export default function CustomerView() {
  const { setPublicTenantId } = useSession();
  const { orders, addOrder } = useOrders();
  const { activeProducts } = useProducts();
  const { settings } = useSettings();
  
  const [cart, setCart] = useState<{product: Product, quantity: number}[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  
  // Novos estados para o fluxo de pedido
  const [myOrdersIds, setMyOrdersIds] = useState<string[]>([]);
  const [orderFlowState, setOrderFlowState] = useState<'idle'|'processing'|'success'>('idle');
  const [lastCreatedOrderId, setLastCreatedOrderId] = useState<string | null>(null);
  const [isMyOrdersOpen, setIsMyOrdersOpen] = useState(false);
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);
  
  const defaultCategories = ['Pratos Principais', 'Bebidas', 'Sobremesas', 'Adicionais'];
  const [activeCategory, setActiveCategory] = useState(defaultCategories[0]);

  // Custom Toast State
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastIsError, setToastIsError] = useState(false);
  const showToast = (msg: string, isError: boolean = false) => {
    setToastMessage(msg);
    setToastIsError(isError);
    setTimeout(() => { setToastMessage(null); setToastIsError(false); }, 3500);
  };

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [street, setStreet] = useState("");
  const [houseNumber, setHouseNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [selectedNeighborhoodId, setSelectedNeighborhoodId] = useState("");
  const [customNeighborhood, setCustomNeighborhood] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [payment, setPayment] = useState("PIX");
  const [changeFor, setChangeFor] = useState("");

  const highlightPhrases = [
    "O melhor de Manaus está aqui.",
    "Qualidade em cada refeição.",
    "Sabor que conquista.",
    "Peça sem sair de casa.",
    "Entrega rápida e segura.",
    "Feito para você.",
    "Mais sabor no seu dia.",
    "Praticidade na palma da mão."
  ];
  const [currentPhraseIdx, setCurrentPhraseIdx] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentPhraseIdx((prev) => (prev + 1) % highlightPhrases.length);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const savedCart = localStorage.getItem('gestorjet_cart');
    const savedAddress = localStorage.getItem('gestorjet_customer_data');
    if (savedCart) {
      try { setCart(JSON.parse(savedCart)); } catch(e) {}
    }
    if (savedAddress) {
      try {
        const d = JSON.parse(savedAddress);
        setCustomerName(d.customerName || "");
        setCustomerPhone(d.customerPhone || "");
        setStreet(d.street || "");
        setHouseNumber(d.houseNumber || "");
        setComplement(d.complement || "");
        setSelectedNeighborhoodId(d.selectedNeighborhoodId || "");
        setCustomNeighborhood(d.customNeighborhood || "");
        setPayment(d.payment || "PIX");
      } catch(e) {}
    }
    setIsDataLoaded(true);
  }, []);

  useEffect(() => {
    if (isDataLoaded) {
      localStorage.setItem('gestorjet_cart', JSON.stringify(cart));
      localStorage.setItem('gestorjet_customer_data', JSON.stringify({
        customerName, customerPhone, street, houseNumber, complement, selectedNeighborhoodId, customNeighborhood, payment
      }));
    }
  }, [cart, customerName, customerPhone, street, houseNumber, complement, selectedNeighborhoodId, customNeighborhood, payment, isDataLoaded]);

  const subtotal = cart.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);
  
  let deliveryFee = 0;
  if (selectedNeighborhoodId === "OTHER") {
    deliveryFee = settings.defaultDeliveryFee;
  } else if (selectedNeighborhoodId) {
    const n = settings.neighborhoods.find(x => x.id === selectedNeighborhoodId);
    if (n) deliveryFee = n.fee;
  }

  const total = subtotal + deliveryFee;
  const trackedOrder = trackingOrderId ? orders.find(o => o.id === trackingOrderId) : null;

  // Lógica de Funcionamento
  const isStoreOpen = () => {
    if (settings.manualOverride) return settings.manualStatus === 'OPEN';
    if (!settings.schedule || settings.schedule.length === 0) return true;

    const now = new Date();
    // Usa timezone dinâmico para não chumbá-lo. (Fallback pra Manaus se não conseguir determinar)
    const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Manaus";
    const localTimeStr = now.toLocaleString("en-US", { timeZone: userTimeZone });
    const localTime = new Date(localTimeStr);
    
    const currentDay = localTime.getDay();
    const currentHourStr = localTime.getHours().toString().padStart(2, '0') + ':' + localTime.getMinutes().toString().padStart(2, '0');

    const todayConfig = settings.schedule.find(s => s.dayOfWeek === currentDay);
    if (!todayConfig || !todayConfig.isOpen) return false;
    
    return currentHourStr >= todayConfig.openTime && currentHourStr <= todayConfig.closeTime;
  };

  const storeOpen = isStoreOpen();

  // Cart Actions
  const addToCart = (product: Product) => {
    if (!storeOpen) { showToast("Desculpe, o estabelecimento está fechado no momento."); return; }
    setCart(prev => {
      const exists = prev.find(i => i.product.id === product.id);
      if (exists) return prev.map(i => i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { product, quantity: 1 }];
    });
  };

  const removeFromCart = (id: string) => setCart(prev => prev.filter(i => i.product.id !== id));

  const updateQuantity = (id: string, delta: number) => {
    if (!storeOpen && delta > 0) { showToast("Desculpe, o estabelecimento está fechado no momento."); return; }
    setCart(prev => {
      const existing = prev.find(i => i.product.id === id);
      if (existing && existing.quantity + delta <= 0) {
        return prev.filter(i => i.product.id !== id);
      }
      return prev.map(i => i.product.id === id ? { ...i, quantity: i.quantity + delta } : i);
    });
  };

  const handleFinishOrder = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!storeOpen) { showToast("Desculpe, não estamos aceitando pedidos agora pois o estabelecimento está fechado."); return; }
    if (!customerName || !customerPhone || !street || !houseNumber || !selectedNeighborhoodId || cart.length === 0) return;
    if (selectedNeighborhoodId === 'OTHER' && !customNeighborhood) return;
    
    // Validação básica do telefone (pelo menos 10 digitos)
    const phoneDigits = customerPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10) { showToast("Por favor, insira um telefone válido com DDD."); return; }

    const fullAddress = `${street}, ${houseNumber}${complement ? ' - ' + complement : ''} - Bairro: ${selectedNeighborhoodId === 'OTHER' ? customNeighborhood + ' (Não Listado)' : settings.neighborhoods.find(x=>x.id === selectedNeighborhoodId)?.name}`;

    const newOrder: Order = {
      id: `app-${Math.random().toString(36).substr(2, 8)}`,
      orderNumber: 5000 + Math.floor(Math.random() * 900),
      status: 'PENDING',
      origin: 'DELIVERY_APP',
      customerName: `${customerName} (${customerPhone})`,
      phone: customerPhone,
      address: fullAddress,
      paymentMethod: payment === 'PIX' ? 'ONLINE_PAID' : payment === 'CREDIT_CARD' ? 'CREDIT_CARD' : 'CASH',
      subtotal,
      deliveryFee,
      discount: 0,
      total,
      attendantName: "Cardápio Digital",
      createdAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute:'2-digit' }),
      timestamp: Date.now(),
      items: cart.map(c => ({ id: Math.random().toString(), name: c.product.name, quantity: c.quantity, price: c.product.price })),
      notes: (payment === 'CASH' && changeFor ? `Troco para R$ ${changeFor}. ` : '') + (orderNotes || '') || undefined
    };

    setOrderFlowState('processing');
    
    const res = await addOrder(newOrder);
    
    if (res.success) {
      setCart([]);
      setIsCheckoutOpen(false);
      setIsCartOpen(false);
      
      const finalId = res.id || newOrder.id;
      setLastCreatedOrderId(finalId);
      setOrderFlowState('success');
      setMyOrdersIds(prev => [...prev, finalId]);
    } else {
      setOrderFlowState('idle');
      showToast("Erro ao finalizar pedido: " + res.error);
    }
  };

  const cartItemsCount = cart.reduce((a,c) => a + c.quantity, 0);

  const dynamicCategories = activeProducts.map(p => p.category);
  const categoriesSet = new Set([...defaultCategories, ...dynamicCategories]);
  const categories = Array.from(categoriesSet);

  const getCategoryIcon = (catName: string) => {
    const l = catName.toLowerCase();
    const iconClass = "text-muted-foreground opacity-80 shrink-0";
    if (l.includes('bebida')) return <Coffee size={14} className={iconClass} />;
    if (l.includes('sobremesa')) return <Cake size={14} className={iconClass} />;
    if (l.includes('adicionais')) return <Plus size={14} className={iconClass} />;
    return <Utensils size={14} className={iconClass} />;
  };

  const todayConfig = settings.schedule?.find(s => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Manaus";
    const localDay = new Date(new Date().toLocaleString("en-US", { timeZone: tz })).getDay();
    return s.dayOfWeek === localDay;
  });
  const closeTimeStr = todayConfig && todayConfig.isOpen ? todayConfig.closeTime : '23:59';

  return (
    <div className="h-full bg-background font-sans selection:bg-primary/20 text-foreground flex flex-col overflow-hidden">
      
      {/* ─── HEADER OTIMIZADO PARA MOBILE ─── */}
      <header className="shrink-0 z-30 bg-background/95 backdrop-blur-md border-b border-border/50 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          
          {/* Logo e Status */}
          <div className="flex items-center gap-3 min-w-0 pr-2">
            <div 
              className="w-12 h-12 rounded-2xl bg-card border border-border/40 flex items-center justify-center overflow-hidden shrink-0 shadow-sm"
            >
              {settings.storeLogo ? (
                <img src={settings.storeLogo} alt="Logo" className="w-full h-full object-cover" />
              ) : (
                <Store size={18} className="text-foreground" />
              )}
            </div>
            <div className="flex flex-col min-w-0">
              <h1 className="font-extrabold text-[14px] md:text-[15px] tracking-tight leading-tight truncate">{settings.storeName || "Minha Loja"}</h1>
              <div className="flex items-center gap-1.5 mt-0.5 text-[10px] md:text-[11px] font-semibold truncate">
                <span className={cn("flex items-center gap-1 shrink-0", storeOpen ? "text-emerald-500" : "text-rose-500")}>
                  <span className={cn("w-1.5 h-1.5 rounded-full", storeOpen ? "bg-emerald-500 animate-pulse" : "bg-rose-500")}></span>
                  {storeOpen ? "Aberto agora" : "Fechado"}
                </span>
                <span className="text-muted-foreground opacity-50 shrink-0">|</span>
                <span className="text-muted-foreground truncate shrink-0">Fecha às {closeTimeStr}</span>
              </div>
            </div>
          </div>
          
          {/* Sacola e Meus Pedidos */}
          <div className="flex items-center gap-2">
            {myOrdersIds.length > 0 && (
              <button onClick={() => setIsMyOrdersOpen(true)} className="flex items-center gap-1.5 bg-card border border-border/60 hover:bg-muted/50 transition-colors px-2.5 sm:px-3 py-1.5 rounded-full shadow-sm shrink-0">
                <Bike size={14} className="text-primary" />
                <span className="font-bold text-[11px] sm:text-[12px] hidden sm:inline">Meus Pedidos</span>
              </button>
            )}

            <button 
              onClick={() => setIsCartOpen(true)}
              className="hidden sm:flex items-center gap-2 bg-card border border-border/60 hover:bg-muted/50 transition-colors px-3 py-1.5 rounded-full shadow-sm shrink-0"
            >
              <ShoppingBag size={14} className="text-muted-foreground" />
              <span className="font-bold text-[12px]">Meu pedido</span>
              {cartItemsCount > 0 && <span className="bg-primary text-primary-foreground text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center">{cartItemsCount}</span>}
            </button>
            
            <button onClick={() => setIsCartOpen(true)} className="flex sm:hidden relative shrink-0 w-10 h-10 items-center justify-center">
              <ShoppingBag size={20} className="text-foreground" />
              {cartItemsCount > 0 && (
                <span className="absolute top-1 right-1 bg-primary text-primary-foreground text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center border border-background">
                  {cartItemsCount}
                </span>
              )}
            </button>
          </div>

        </div>
      </header>

      {/* ─── HERO BANNER ─── */}
      <div className="shrink-0 w-full bg-card border-b border-border/50 relative overflow-hidden flex items-center shadow-[0_20px_40px_-15px_rgba(0,0,0,0.05)] min-h-[180px] md:min-h-[220px]">
        
        {settings.storeBanner && (
           <div className="absolute inset-0 z-0">
             <img src={settings.storeBanner} className="w-full h-full object-cover opacity-90" alt="Banner" />
           </div>
        )}
        
        <div className="absolute inset-0 z-0 bg-gradient-to-r from-background via-background/90 to-background/30 md:to-transparent"></div>

        <div className="max-w-4xl mx-auto w-full relative z-10 px-5 md:px-6 py-8 flex flex-col items-start justify-center">
          
          <div className="inline-flex items-center gap-1.5 border border-border/60 bg-background/50 backdrop-blur-md px-2.5 py-1 rounded-full mb-3 md:mb-4">
            <Heart size={10} className="text-primary fill-primary" />
            <span className="text-[9px] md:text-[10px] font-bold uppercase tracking-wider text-foreground">Sinta o Sabor</span>
          </div>
          
          <h2 className="text-[28px] md:text-[40px] font-black text-foreground leading-[1.05] tracking-tight mb-2 md:mb-3">
            FAÇA SEU<br/>
            <span className="text-primary">PEDIDO</span>
          </h2>
          
          <div className="h-[36px] md:h-[42px] flex items-start mb-1 md:mb-2 w-full max-w-[240px] md:max-w-[340px]">
            <AnimatePresence mode="wait">
              <motion.p 
                key={currentPhraseIdx}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="text-muted-foreground text-[12px] md:text-[14px] font-medium leading-snug md:leading-relaxed"
              >
                {highlightPhrases[currentPhraseIdx]}
              </motion.p>
            </AnimatePresence>
          </div>

          <div className="flex flex-row flex-wrap gap-3 md:gap-6 mt-1">
            <div className="flex items-center gap-1.5">
              <Award size={14} className="text-primary shrink-0" />
              <span className="text-[10px] md:text-[11px] font-bold leading-tight text-foreground">Ingredientes de qualidade</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Flame size={14} className="text-primary shrink-0" />
              <span className="text-[10px] md:text-[11px] font-bold leading-tight text-foreground">Preparo Artesanal</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Heart size={14} className="text-primary shrink-0" />
              <span className="text-[10px] md:text-[11px] font-bold leading-tight text-foreground">Feito com Amor</span>
            </div>
          </div>
        </div>
      </div>

      {/* ─── NAVEGAÇÃO DE CATEGORIAS ─── */}
      <div className="shrink-0 z-20 bg-background/95 backdrop-blur-md border-b border-border/50 py-3 md:py-4 shadow-sm">
        <div className="max-w-4xl mx-auto px-4">
          <div className="flex gap-2 md:gap-3 overflow-x-auto scrollbar-hide pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
            {categories.map(cat => (
              <motion.button
                whileTap={{ scale: 0.95 }}
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={cn(
                  "flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12px] md:text-[13px] font-bold whitespace-nowrap transition-colors duration-300 shrink-0 relative",
                  activeCategory === cat 
                    ? "text-primary-foreground shadow-md" 
                    : "bg-card border border-border/60 text-muted-foreground hover:bg-muted/50"
                )}
              >
                {activeCategory === cat && (
                  <motion.div layoutId="activeCategoryBg" className="absolute inset-0 bg-primary rounded-xl z-[-1]" />
                )}
                {getCategoryIcon(cat)}
                {cat}
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      {/* ─── ÁREA ROLÁVEL (PRODUTOS) ─── */}
      <div className={cn("flex-1 overflow-y-auto scroll-smooth", cartItemsCount > 0 ? "pb-24 sm:pb-4" : "pb-4")}>
        <main className="max-w-4xl mx-auto w-full px-4 mt-6 md:mt-8 pt-2 pb-6">
          
          <div className="mb-5 md:mb-6 relative">
          <div className="flex items-center gap-3 relative z-10">
            <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-card border border-border/50 flex items-center justify-center shadow-sm shrink-0">
              <ChefHat size={16} className="text-primary md:w-[20px] md:h-[20px]" />
            </div>
            <div>
              <h2 className="text-[18px] md:text-xl font-black text-foreground tracking-tight">{activeCategory}</h2>
              <p className="text-[11px] md:text-[12px] text-muted-foreground font-medium mt-0.5 leading-tight">Os melhores pratos feitos para surpreender você.</p>
            </div>
          </div>
          <ChefHat size={60} className="absolute right-0 top-1/2 -translate-y-1/2 text-border/40 z-0 opacity-20 sm:opacity-30" />
        </div>

        {/* ─── CARDS HORIZONTAIS ─── */}
        <AnimatePresence mode="wait">
          <motion.div 
            key={activeCategory}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="space-y-3 md:space-y-4"
          >
            {activeProducts.filter(p => p.category === activeCategory).map((product, idx) => {
            const inCart = cart.find(i => i.product.id === product.id);
            
            return (
              <motion.div 
                key={product.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="relative p-[1px] rounded-2xl overflow-hidden group shadow-[0_2px_15px_rgba(0,0,0,0.02)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)] transition-all"
              >
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/[0.08] via-transparent to-white/[0.03] group-hover:from-white/[0.12] group-hover:to-white/[0.06] transition-all duration-700" />
                <div className="relative bg-card rounded-[15px] flex flex-row overflow-hidden min-h-[140px] sm:min-h-[150px]">
                  
                  {/* Efeitos de Luz Premium */}
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[70%] h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent z-10" />
                  <div className="absolute -right-8 -top-8 size-32 bg-gradient-to-bl from-primary/[0.06] via-primary/[0.02] to-transparent rounded-full blur-2xl group-hover:from-primary/[0.12] group-hover:via-primary/[0.04] transition-all duration-700 pointer-events-none" />
                  <div className="absolute inset-0 bg-gradient-to-br from-white/[0.02] via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />

                  {/* Imagem */}
                  <div className="w-[110px] sm:w-[140px] relative shrink-0 bg-muted z-10">
                    {product.image ? (
                      <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-muted/50">
                        <ImageIcon size={28} className="text-muted-foreground/30" />
                      </div>
                    )}
                    <div className="absolute inset-y-0 right-0 w-6 sm:w-8 bg-gradient-to-l from-card to-transparent pointer-events-none"></div>
                  </div>

                  {/* Conteúdo */}
                  <div className="flex-1 flex flex-col justify-between p-3 sm:p-4 min-w-0 z-10 relative">
                    
                    <div>
                      {idx === 0 && (
                        <div className="mb-1">
                          <span className="inline-flex bg-primary/10 border border-primary/20 text-primary text-[8px] sm:text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full items-center gap-1">
                            <Star size={8} className="fill-primary" /> MAIS PEDIDO
                          </span>
                        </div>
                      )}
                      
                      <h4 className="font-extrabold text-[14px] sm:text-[16px] text-foreground tracking-tight leading-tight mb-1.5 truncate">{product.name}</h4>
                      <p className="text-[11px] sm:text-[12px] text-muted-foreground line-clamp-2 leading-snug font-medium mb-1 hidden sm:-webkit-box sm:line-clamp-2" style={{display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical'}}>
                        {product.description}
                      </p>
                    </div>

                    <div className="flex items-end justify-between mt-2 pt-1 border-t border-border/30 relative">
                      <span className="font-black text-foreground text-[14px] sm:text-[16px] pb-1 relative z-10">
                        R$ {product.price.toFixed(2)}
                      </span>
                      
                      <div className="relative shrink-0 pb-1 z-10">
                        {inCart ? (
                          <div className="flex items-center bg-card border border-border rounded-lg h-7 sm:h-8 px-1 shadow-sm">
                            <motion.button whileTap={{ scale: 0.85 }} onClick={() => updateQuantity(product.id, -1)} className="w-6 sm:w-8 h-full flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors">
                              {inCart.quantity === 1 ? <Trash2 size={12} className="text-rose-500" /> : <Minus size={12}/>}
                            </motion.button>
                            <span className="text-[12px] sm:text-[13px] font-bold w-5 sm:w-6 text-center text-foreground">{inCart.quantity}</span>
                            <motion.button whileTap={{ scale: 0.85 }} onClick={() => updateQuantity(product.id, 1)} className="w-6 sm:w-8 h-full flex items-center justify-center text-primary hover:bg-primary/10 rounded-md transition-colors"><Plus size={12}/></motion.button>
                          </div>
                        ) : (
                          <motion.button 
                            whileHover={{ scale: 1.02 }} 
                            whileTap={{ scale: 0.95 }}
                            onClick={() => addToCart(product)} 
                            className="h-7 sm:h-8 px-3 sm:px-4 bg-primary text-primary-foreground rounded-lg font-bold text-[11px] sm:text-[12px] flex items-center gap-1.5 shadow-sm whitespace-nowrap"
                          >
                            <Plus size={12} strokeWidth={2.5} /> <span className="hidden sm:inline">Adicionar</span><span className="inline sm:hidden">Add</span>
                          </motion.button>
                        )}
                      </div>
                    </div>

                  </div>
                </div>
              </motion.div>
            );
          })}
          
          {activeProducts.filter(p => p.category === activeCategory).length === 0 && (
            <div className="text-center py-16 flex flex-col items-center bg-card rounded-2xl border border-border/50">
              <ShoppingBag size={40} className="text-border mb-3" />
              <h3 className="font-bold text-[15px] text-foreground">Nenhum prato</h3>
              <p className="text-muted-foreground text-[12px] font-medium mt-1">Selecione outra categoria no menu.</p>
            </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      </div>

      {/* ─── FOOTER FIXO (NÃO ROLA) ─── */}
      <footer className="shrink-0 max-w-4xl mx-auto w-full px-4 mt-1 pb-4 bg-background z-20 shadow-[0_-10px_30px_rgba(0,0,0,0.2)]">
        <div className="flex justify-center items-center gap-8 md:gap-16 py-3 border-t border-border/50">
          <div className="flex items-center gap-2">
             <Lock size={18} className="text-primary shrink-0" />
             <div>
               <h5 className="font-bold text-[11px] text-foreground leading-tight">Pagamento Seguro</h5>
               <p className="text-[10px] font-medium text-muted-foreground mt-0.5 leading-tight">Dados protegidos</p>
             </div>
          </div>

          <div className="flex flex-col items-end">
             <span className="text-[8px] font-bold uppercase tracking-widest text-muted-foreground mb-1 leading-none opacity-60">Powered by</span>
             <div className="flex items-center text-foreground">
               <img src="/logo.png" alt="Logo" className="w-8 h-8 object-contain scale-[1.6] -mr-1.5" />
               <span className="font-black text-[14px] tracking-tight leading-none z-10">
                 <span className="text-blue-600">Gestor</span>
                 <span className="text-zinc-400">Jet</span>
               </span>
             </div>
          </div>
        </div>
      </footer>

      {/* ─── FAB CARRINHO (MOBILE ESSENCIAL) ─── */}
      <AnimatePresence>
        {cartItemsCount > 0 && !isCartOpen && !isCheckoutOpen && orderFlowState === 'idle' && (
          <motion.div 
            key="cart-fab" 
            initial={{ y: 150, opacity: 0 }} 
            animate={{ y: 0, opacity: 1 }} 
            exit={{ y: 150, opacity: 0 }} 
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="fixed bottom-4 left-0 right-0 px-4 z-40 max-w-4xl mx-auto sm:hidden"
          >
            <button 
              onClick={() => setIsCartOpen(true)} 
              className="w-full bg-primary text-primary-foreground p-3.5 rounded-2xl font-bold flex items-center justify-between shadow-[0_8px_25px_rgba(0,0,0,0.35)] active:scale-95 transition-transform"
            >
              <div className="flex items-center gap-3">
                <div className="bg-background/20 w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-black">
                  {cartItemsCount}
                </div>
                <span className="text-[13px] tracking-wide">Ver sacola</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="tracking-wide text-[14px]">R$ {subtotal.toFixed(2)}</span>
              </div>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── MODAL DO CARRINHO (BOTTOM SHEET) ─── */}
      <AnimatePresence>
        {isCartOpen && <motion.div key="cart-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50" onClick={() => setIsCartOpen(false)} />}
      </AnimatePresence>
      <AnimatePresence>
        {isCartOpen && (
          <motion.div 
            key="cart-modal" 
            initial={{ y: '100%' }} 
            animate={{ y: 0 }} 
            exit={{ y: '100%' }} 
            transition={{ duration: 0.25, ease: "easeOut" }} 
            className="fixed bottom-0 left-0 right-0 h-[85vh] bg-card rounded-t-3xl shadow-2xl z-50 flex flex-col max-w-2xl mx-auto overflow-hidden border-t border-border/50"
          >
            <div className="w-full flex justify-center pt-3 pb-1">
              <div className="w-10 h-1.5 bg-border rounded-full"></div>
            </div>

            <div className="px-5 pb-3 pt-2 flex justify-between items-center shrink-0 border-b border-border/30">
              <h3 className="font-extrabold text-[18px] tracking-tight text-foreground">Sua sacola</h3>
              <button onClick={() => setIsCartOpen(false)} className="w-8 h-8 bg-background border border-border flex items-center justify-center rounded-full text-foreground hover:bg-muted transition-colors"><X size={16} strokeWidth={2.5}/></button>
            </div>
            
            <div className="flex-1 overflow-y-auto px-5 py-2 space-y-3">
              {cart.map(item => (
                <div key={item.product.id} className="flex gap-3 items-center border-b border-border/30 pb-3 last:border-0 last:pb-0 pt-2">
                  <div className="w-14 h-14 bg-muted rounded-xl overflow-hidden shrink-0 border border-border/50">
                     {item.product.image ? <img src={item.product.image} className="w-full h-full object-cover" alt="" /> : <ImageIcon className="w-full h-full p-4 text-muted-foreground/30"/>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-[13px] text-foreground truncate">{item.product.name}</h4>
                    <div className="font-extrabold text-foreground text-[13px] mt-0.5">R$ {(item.product.price * item.quantity).toFixed(2)}</div>
                  </div>
                  
                  <div className="flex items-center gap-2 bg-background border border-border/60 rounded-full p-1 shadow-sm shrink-0">
                    <button onClick={() => updateQuantity(item.product.id, -1)} className="w-6 h-6 flex items-center justify-center bg-card rounded-full shadow-sm text-foreground hover:bg-muted transition-colors">
                      {item.quantity === 1 ? <Trash2 size={12} className="text-rose-500" /> : <Minus size={12}/>}
                    </button>
                    <span className="text-[12px] font-bold w-4 text-center text-foreground">{item.quantity}</span>
                    <button onClick={() => updateQuantity(item.product.id, 1)} className="w-6 h-6 flex items-center justify-center bg-primary text-primary-foreground rounded-full shadow-sm hover:scale-105 transition-transform"><Plus size={12}/></button>
                  </div>
                </div>
              ))}
              
              {cart.length === 0 && (
                <div className="text-center py-10 flex flex-col items-center">
                  <ShoppingBag size={40} className="text-border mb-3" />
                  <p className="text-foreground font-bold text-[14px]">Sua sacola está vazia.</p>
                </div>
              )}
            </div>

            <div className="p-5 border-t border-border/50 bg-background shrink-0 space-y-3">
              <div className="space-y-1">
                <div className="flex justify-between text-[13px] font-bold text-muted-foreground"><span>Subtotal</span><span className="text-foreground">R$ {subtotal.toFixed(2)}</span></div>
                <div className="flex justify-between text-[13px] font-bold text-muted-foreground"><span>Entrega</span><span className="text-[9px] uppercase bg-muted text-muted-foreground px-2 py-0.5 rounded-full tracking-wider">A Calcular</span></div>
              </div>
              <button onClick={() => setIsCheckoutOpen(true)} className="w-full bg-foreground text-background p-3.5 rounded-xl font-extrabold flex items-center justify-center gap-2 mt-3 shadow-lg hover:bg-foreground/90 transition-transform active:scale-95 text-[14px]">
                Avançar para Endereço
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── MODAL DE CHECKOUT ─── */}
      <AnimatePresence>
        {isCheckoutOpen && (
          <motion.div key="checkout-modal" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: 0.25, ease: "easeOut" }} className="fixed inset-0 bg-background z-[60] flex flex-col max-w-2xl mx-auto overflow-y-auto">
            <header className="sticky top-0 bg-background/90 backdrop-blur-md px-4 py-3 flex items-center justify-between border-b border-border/50 z-10 shadow-sm">
              <button onClick={() => setIsCheckoutOpen(false)} className="w-9 h-9 bg-card border border-border flex items-center justify-center rounded-full hover:bg-muted transition-colors"><ArrowLeft size={18} strokeWidth={2.5} className="text-foreground" /></button>
              <h3 className="font-extrabold text-[15px] text-foreground">Finalizar Pedido</h3>
              <div className="w-9 h-9"></div>
            </header>

            <form onSubmit={handleFinishOrder} className="flex-1 overflow-y-auto px-4 py-5 space-y-5">
              
              <section className="bg-card border border-border/60 rounded-2xl p-4 shadow-sm">
                <h4 className="font-bold text-[13px] flex items-center gap-2 text-foreground mb-3"><User size={14} className="text-primary"/> Dados Pessoais</h4>
                <div className="space-y-3">
                  <input type="text" required value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="Seu nome completo" className="w-full bg-background border border-border/60 rounded-xl px-4 py-3 text-[13px] font-medium focus:border-primary transition-colors outline-none" />
                  <input type="tel" required value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="Celular / WhatsApp" className="w-full bg-background border border-border/60 rounded-xl px-4 py-3 text-[13px] font-medium focus:border-primary transition-colors outline-none" />
                </div>
              </section>

              <section className="bg-card border border-border/60 rounded-2xl p-4 shadow-sm">
                <h4 className="font-bold text-[13px] flex items-center gap-2 text-foreground mb-3"><MapPin size={14} className="text-primary"/> Local de Entrega</h4>
                <div className="space-y-3">
                  <div className="relative">
                    <select 
                      value={selectedNeighborhoodId}
                      onChange={(e) => setSelectedNeighborhoodId(e.target.value)}
                      required
                      className="w-full bg-background border border-border/60 rounded-xl px-4 py-3 text-[13px] font-medium focus:border-primary appearance-none text-foreground outline-none"
                    >
                      <option value="" disabled>Qual o seu bairro?</option>
                      {settings.neighborhoods.map(n => (
                        <option key={n.id} value={n.id}>{n.name} (Taxa: R$ {n.fee.toFixed(2)})</option>
                      ))}
                      <option value="OTHER">Outro (Não listado) (Taxa: R$ {settings.defaultDeliveryFee.toFixed(2)})</option>
                    </select>
                    <ChevronRight size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground rotate-90 pointer-events-none" />
                  </div>

                  {selectedNeighborhoodId === "OTHER" && (
                    <motion.input initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:'auto' }}
                      type="text" required value={customNeighborhood} onChange={e => setCustomNeighborhood(e.target.value)}
                      placeholder="Digite o nome do seu bairro" 
                      className="w-full bg-background border border-border/60 rounded-xl px-4 py-3 text-[13px] font-medium focus:border-primary outline-none"
                    />
                  )}

                  <input type="text" required value={street} onChange={e => setStreet(e.target.value)} placeholder="Rua / Avenida" className="w-full bg-background border border-border/60 rounded-xl px-4 py-3 text-[13px] font-medium focus:border-primary outline-none" />
                  
                  <div className="flex gap-2">
                    <input type="text" required value={houseNumber} onChange={e => setHouseNumber(e.target.value)} placeholder="Nº" className="w-[35%] bg-background border border-border/60 rounded-xl px-4 py-3 text-[13px] font-medium focus:border-primary outline-none" />
                    <input type="text" value={complement} onChange={e => setComplement(e.target.value)} placeholder="Complemento" className="w-[65%] bg-background border border-border/60 rounded-xl px-4 py-3 text-[13px] font-medium focus:border-primary outline-none" />
                  </div>
                </div>
              </section>

              <section className="bg-card border border-border/60 rounded-2xl p-4 shadow-sm">
                <h4 className="font-bold text-[13px] flex items-center gap-2 text-foreground mb-3"><CreditCard size={14} className="text-primary"/> Pagamento</h4>
                <div className="grid grid-cols-3 gap-2">
                  {[{ key: 'PIX', icon: Smartphone, label: 'PIX' }, { key: 'CASH', icon: Banknote, label: 'Dinheiro' }, { key: 'CREDIT_CARD', icon: CreditCard, label: 'Cartão' }].map(m => (
                    <div key={m.key} onClick={() => setPayment(m.key)} className={cn(
                      "border-2 rounded-xl p-3 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95",
                      payment === m.key ? "border-primary bg-primary/5 text-primary" : "border-border/60 text-muted-foreground hover:border-border"
                    )}>
                      <m.icon size={20} strokeWidth={2.5} />
                      <span className="font-bold text-[10px] sm:text-[11px] text-center leading-tight">{m.label}</span>
                    </div>
                  ))}
                </div>

                <AnimatePresence>
                  {payment === 'CASH' && (
                    <motion.div key="cash-change" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: "easeOut" }} className="overflow-hidden pt-3">
                      <input 
                        type="text" value={changeFor} onChange={e => setChangeFor(e.target.value)}
                        placeholder="Troco para quanto? (Ex: 100)" 
                        className="w-full bg-background border border-border/80 rounded-xl px-4 py-3 text-[13px] font-medium focus:border-primary outline-none"
                      />
                    </motion.div>
                  )}
                  {payment === 'PIX' && settings.pixKey && (
                    <motion.div key="pix-key" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: "easeOut" }} className="overflow-hidden pt-3">
                      <div className="bg-background border border-border/80 rounded-xl p-4">
                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Chave PIX do Estabelecimento</p>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <code className="flex-1 bg-muted/50 px-3 py-2 rounded-lg text-[13px] font-medium text-foreground break-all text-center sm:text-left">
                            {settings.pixKey}
                          </code>
                          <button 
                            type="button"
                            onClick={() => {
                              try {
                                if (navigator.clipboard && window.isSecureContext) {
                                  navigator.clipboard.writeText(settings.pixKey);
                                } else {
                                  const textArea = document.createElement("textarea");
                                  textArea.value = settings.pixKey;
                                  textArea.style.position = "fixed";
                                  textArea.style.left = "-999999px";
                                  textArea.style.top = "-999999px";
                                  document.body.appendChild(textArea);
                                  textArea.focus();
                                  textArea.select();
                                  document.execCommand('copy');
                                  textArea.remove();
                                }
                                showToast("Chave PIX copiada!");
                              } catch (e) {
                                showToast("Erro ao copiar chave.", true);
                              }
                            }}
                            className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2.5 sm:py-2 rounded-lg font-bold text-xs transition-colors shrink-0 whitespace-nowrap"
                          >
                            Copiar Chave Pix
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>

              <section className="bg-card border border-border/60 rounded-2xl p-4 shadow-sm">
                 <textarea rows={2} value={orderNotes} onChange={e => setOrderNotes(e.target.value)} placeholder="Observações (Opcional)" className="w-full bg-background border border-border/60 rounded-xl px-4 py-3 text-[13px] font-medium focus:border-primary outline-none resize-none" />
              </section>
            </form>
            
            <div className="p-4 border-t border-border/50 bg-card shrink-0 rounded-t-3xl shadow-[0_-5px_30px_rgba(0,0,0,0.05)]">
              <div className="space-y-1 mb-3 px-1">
                <div className="flex justify-between text-[12px] font-bold text-muted-foreground"><span>Subtotal ({cartItemsCount} itens)</span><span className="text-foreground">R$ {subtotal.toFixed(2)}</span></div>
                <div className="flex justify-between text-[12px] font-bold text-muted-foreground"><span>Taxa de Entrega</span><span className="text-foreground">R$ {deliveryFee.toFixed(2)}</span></div>
                <div className="flex justify-between font-black text-[18px] text-foreground pt-2 mt-1 border-t border-border/50"><span>Total</span><span className="text-primary">R$ {total.toFixed(2)}</span></div>
              </div>
              <button onClick={handleFinishOrder} className="w-full bg-primary text-primary-foreground p-3.5 rounded-xl font-extrabold flex items-center justify-center text-[15px] shadow-lg active:scale-95 transition-transform">
                Confirmar Pedido
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── OVERLAY DE SUCESSO E PROCESSING ─── */}
      <AnimatePresence>
        {orderFlowState !== 'idle' && (
          <motion.div key="order-flow-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-background/95 backdrop-blur-md z-[200] flex flex-col items-center justify-center p-4">
            
            {orderFlowState === 'processing' && (
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center">
                 <div className="w-20 h-20 border-[5px] border-muted-foreground/20 border-t-foreground rounded-full animate-spin mb-6"></div>
                 <h2 className="text-2xl font-black text-foreground tracking-tight">Processando...</h2>
                 <p className="text-muted-foreground font-medium mt-1">Finalizando sua compra</p>
              </motion.div>
            )}
            
            {orderFlowState === 'success' && (
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center max-w-sm w-full text-center">
                 <div className="w-24 h-24 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mb-6 border-4 border-emerald-500/20">
                   <CheckCircle2 size={50} strokeWidth={2.5} />
                 </div>
                 <h2 className="text-3xl font-black text-foreground mb-2 tracking-tight">Pedido Feito!</h2>
                 <p className="text-muted-foreground font-medium mb-10">
                   Seu pedido foi enviado com sucesso.
                 </p>
                 
                 <div className="space-y-3 w-full">
                   <button 
                     onClick={() => {
                       const createdOrder = orders.find(o => o.id === lastCreatedOrderId);
                       const orderNumber = createdOrder ? createdOrder.orderNumber : '';
                       const message = `Olá, tudo bem? Realizei meu pedido, segue o número do pedido: ${orderNumber}`;
                       const phoneStr = settings.storePhone ? settings.storePhone.replace(/\D/g, '') : '';
                       const phone = phoneStr.startsWith('55') ? phoneStr : (phoneStr ? '55' + phoneStr : '');
                       if (phone) {
                         window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank');
                       } else {
                         showToast("O lojista ainda não configurou o número de WhatsApp.");
                       }
                     }} 
                     className="w-full bg-[#25D366] text-white py-4 rounded-2xl font-extrabold hover:bg-[#20bd5a] transition-transform active:scale-95 shadow-xl text-[15px] flex items-center justify-center gap-2"
                   >
                     Enviar mensagem no WhatsApp
                   </button>
                   <button onClick={() => setOrderFlowState('idle')} className="w-full bg-transparent border-2 border-border text-foreground py-3.5 rounded-2xl font-bold hover:bg-muted transition-colors text-[14px]">
                     Fazer um novo pedido
                   </button>
                 </div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── MODAL "MEUS PEDIDOS" (LISTAGEM) ─── */}
      <AnimatePresence>
        {isMyOrdersOpen && (
          <motion.div key="my-orders-modal" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: 0.25, ease: "easeOut" }} className="fixed inset-0 bg-background z-[70] flex flex-col max-w-2xl mx-auto overflow-y-auto">
            <header className="sticky top-0 bg-background/90 backdrop-blur-md px-4 py-3 flex items-center justify-between border-b border-border/50 z-10 shadow-sm">
              <button onClick={() => setIsMyOrdersOpen(false)} className="w-9 h-9 bg-card border border-border flex items-center justify-center rounded-full hover:bg-muted transition-colors"><ArrowLeft size={18} strokeWidth={2.5} className="text-foreground" /></button>
              <h3 className="font-extrabold text-[15px] text-foreground">Meus Pedidos</h3>
              <div className="w-9 h-9"></div>
            </header>
            
            <div className="flex-1 px-4 py-5 space-y-4">
              {myOrdersIds.map(id => {
                const o = orders.find(x => x.id === id);
                if (!o) return null;
                const statusColor = o.status === 'COMPLETED' ? 'text-emerald-500 bg-emerald-500/10' : 
                                    o.status === 'READY' ? 'text-blue-500 bg-blue-500/10' : 
                                    o.status === 'PREPARING' ? 'text-orange-500 bg-orange-500/10' : 'text-primary bg-primary/10';
                
                return (
                  <div key={id} onClick={() => { setTrackingOrderId(id); setIsMyOrdersOpen(false); }} className="bg-card border border-border/60 rounded-2xl p-4 shadow-sm active:scale-95 transition-transform cursor-pointer flex items-center justify-between">
                    <div>
                       <div className="flex items-center gap-2 mb-1">
                         <h4 className="font-extrabold text-[15px] text-foreground">Pedido #{o.orderNumber}</h4>
                       </div>
                       <span className={cn("inline-flex px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider", statusColor)}>
                         {o.status === 'PENDING' ? 'Recebido' : o.status === 'PREPARING' ? 'Em Preparo' : o.status === 'READY' ? 'Saiu para Entrega' : 'Entregue'}
                       </span>
                    </div>
                    <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center">
                      <ChevronRight size={16} className="text-muted-foreground" />
                    </div>
                  </div>
                )
              })}
              
              {myOrdersIds.filter(id => orders.some(o => o.id === id)).length === 0 && (
                <div className="text-center py-16 text-muted-foreground font-medium text-[13px]">Nenhum pedido encontrado.</div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── MODAL DE ACOMPANHAMENTO (TRACKING ÚNICO) ─── */}
      <AnimatePresence>
        {trackingOrderId && trackedOrder && (
          <motion.div key="tracking-modal" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: 0.25, ease: "easeOut" }} className="fixed inset-0 bg-background z-[80] flex flex-col max-w-2xl mx-auto overflow-y-auto">
             <header className="sticky top-0 bg-background/90 backdrop-blur-md px-4 py-3 flex items-center justify-between border-b border-border/50 z-10 shadow-sm">
              <button onClick={() => setTrackingOrderId(null)} className="w-9 h-9 bg-card border border-border flex items-center justify-center rounded-full hover:bg-muted transition-colors"><ArrowLeft size={18} strokeWidth={2.5} className="text-foreground" /></button>
              <h3 className="font-extrabold text-[15px] text-foreground">Acompanhar Pedido</h3>
              <div className="w-9 h-9"></div>
            </header>
            
            <div className="flex-1 flex flex-col items-center justify-start p-6 mt-4">
               {(() => {
                 const s = trackedOrder.status;
                 const isPreparing = s === 'PREPARING' || s === 'READY' || s === 'COMPLETED';
                 const isReady = s === 'READY' || s === 'COMPLETED';
                 const isCompleted = s === 'COMPLETED';
                 
                 let statusTitle = "Pedido Recebido";
                 let StatusIcon = Clock;
                 
                 if (s === 'PREPARING') {
                   statusTitle = "Em Preparo...";
                   StatusIcon = Flame;
                 } else if (s === 'READY') {
                   statusTitle = "Saiu para Entrega";
                   StatusIcon = Bike;
                 } else if (s === 'COMPLETED') {
                   statusTitle = "Pedido Entregue";
                   StatusIcon = CheckCircle2;
                 }
                 
                 return (
                   <div className="w-full max-w-sm">
                     <div className={cn(
                        "w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-5 transition-colors duration-500 border-4 relative z-10 bg-card shadow-sm",
                        isCompleted ? "text-emerald-500 border-emerald-500" : "text-primary border-primary/30"
                      )}>
                        <StatusIcon size={36} strokeWidth={2.5} className={isCompleted ? "text-emerald-500" : "text-primary"} />
                      </div>
                      
                      <div className="text-center mb-10">
                        <h2 className="text-2xl font-black mb-1 tracking-tight text-foreground">{statusTitle}</h2>
                        <p className="text-muted-foreground text-[13px] font-medium">Pedido #{trackedOrder.orderNumber}</p>
                      </div>
                      
                      <div className="space-y-8 text-left relative px-2">
                        <div className="absolute left-6 top-4 bottom-4 w-px bg-border/80 z-0"></div>
                        {[
                          { label: "Pedido Recebido", desc: "Aguardando confirmação.", active: true, icon: CheckCircle2 },
                          { label: "Em Preparo", desc: "O chef está cuidando do seu prato.", active: isPreparing, icon: Flame },
                          { label: "Saiu para Entrega", desc: "O entregador já está a caminho.", active: isReady, icon: Bike },
                          { label: "Entregue", desc: "Bom apetite! Obrigado por pedir.", active: isCompleted, icon: CheckCircle2 },
                        ].map((step, i) => (
                          <div key={i} className={cn("flex items-start gap-4 relative z-10 transition-opacity duration-500", !step.active && "opacity-30 grayscale")}>
                            <div className={cn(
                              "w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-500 shrink-0",
                              step.active ? "bg-primary text-primary-foreground shadow-md border border-primary/20" : "bg-card border border-border/80 text-muted-foreground"
                            )}>
                              <step.icon size={16} strokeWidth={2.5} />
                            </div>
                            <div className="pt-1">
                              <h4 className="font-bold text-[14px] text-foreground">{step.label}</h4>
                              <p className="text-[12px] text-muted-foreground mt-0.5 font-medium leading-tight">{step.desc}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                   </div>
                 )
               })()}
            </div>
          </motion.div>
        )}
      </AnimatePresence>


      {/* ─── TOAST NOTIFICATION ─── */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.9 }} 
            animate={{ opacity: 1, y: 0, scale: 1 }} 
            exit={{ opacity: 0, scale: 0.9, y: 20 }} 
        className={`fixed bottom-10 left-1/2 -translate-x-1/2 z-[300] px-5 py-3 rounded-full shadow-2xl font-bold text-[13px] sm:text-sm flex items-center gap-3 w-[90%] max-w-sm justify-between ${toastIsError ? 'bg-rose-600 text-white' : 'bg-foreground text-background'}`}
          >
            <span className="truncate">{toastMessage}</span>
            <button onClick={() => setToastMessage(null)} className="p-1 hover:bg-background/20 rounded-full transition-colors shrink-0">
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      
    </div>
  );
}
