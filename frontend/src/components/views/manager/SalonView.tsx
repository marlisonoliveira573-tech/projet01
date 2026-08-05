"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Trash2, User, UserCheck, MapPin, CheckCircle2, XCircle, Image as ImageIcon, Utensils, ShoppingBag, Bike, Plus, Minus, List, MessageSquare, Info, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useProducts } from "@/contexts/ProductsContext";
import { useCategories } from "@/contexts/CategoriesContext";
import { useOrders, OrderOrigin } from "@/contexts/OrdersContext";
import { useSettings } from "@/contexts/SettingsContext";
import { useSession } from "@/contexts/SessionContext";
import { calculateDelivery, LogisticsResult } from "@/lib/logistics";
export default function SalonView({ navigateTo, globalSearch = "", initialTableNumber }: { navigateTo?: (page: any) => void, globalSearch?: string, initialTableNumber?: string | null }) {
  const { activeProducts } = useProducts();
  const { activeCategories } = useCategories();
  const { orders, addOrder, triggerPrint, editingOrder, setEditingOrder, editOrder } = useOrders();
  const { settings } = useSettings();
  const { user } = useSession();

  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string | "Todos">("Todos");

  // Informações do Pedido (PDV Header)
  const [tableNumber, setTableNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [orderType, setOrderType] = useState<OrderOrigin>('SALON'); // 'SALON', 'DELIVERY_MANUAL', 'TAKEAWAY'
  const [address, setAddress] = useState("");
  const [addressComplement, setAddressComplement] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [selectedNeighborhoodId, setSelectedNeighborhoodId] = useState("");
  const [customNeighborhood, setCustomNeighborhood] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [isPaymentDropdownOpen, setIsPaymentDropdownOpen] = useState(false);

  // Carrinho PDV
  const [cart, setCart] = useState<{product: any, quantity: number, notes?: string}[]>([]);
  const [isCalculatingFee, setIsCalculatingFee] = useState(false);
  const [calculatedFeeInfo, setCalculatedFeeInfo] = useState<{fee: number; message: string} | null>(null);
  const [toastMessage, setToastMessage] = useState<{title: string, error: boolean} | null>(null);
  
  const showToast = (title: string, error = false) => {
    setToastMessage({ title, error });
    setTimeout(() => setToastMessage(null), 3000);
  };
  const [isSaving, setIsSaving] = useState(false);

  // Initialize from props (like opening a table)
  useEffect(() => {
    if (initialTableNumber) {
      setOrderType('SALON');
      setTableNumber(initialTableNumber);
      
      const activeTableOrder = orders.find(o => o.tableNumber === initialTableNumber && o.status !== 'COMPLETED' && o.status !== 'CANCELLED');
      if (activeTableOrder) {
         setEditingOrder(activeTableOrder);
      }
    }
  }, [initialTableNumber]); // Run once when initialTableNumber changes

  useEffect(() => {
    if (editingOrder) {
      setOrderType(editingOrder.origin);
      setCustomerName(editingOrder.customerName || "");
      setCustomerPhone(editingOrder.phone || "");
      setTableNumber(editingOrder.tableNumber || "");
      setAddress(editingOrder.address ? editingOrder.address.split(' - Bairro')[0].split(',')[0] : "");
      setOrderNotes(editingOrder.notes || "");
      setPaymentMethod(editingOrder.paymentMethod || "");
      
      const populatedCart = editingOrder.items.map(item => {
        const product = activeProducts.find(p => p.name === item.name) || { id: item.id, name: item.name, price: item.price };
        return { product, quantity: item.quantity, notes: item.notes };
      });
      setCart(populatedCart);
    }
  }, [editingOrder, activeProducts]);

  const subtotal = cart.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);
  
  let deliveryFee = 0;
  if (orderType === 'DELIVERY_MANUAL') {
    if (calculatedFeeInfo) {
      deliveryFee = calculatedFeeInfo.fee;
    } else {
      if (selectedNeighborhoodId === "OTHER") {
        deliveryFee = settings.defaultDeliveryFee;
      } else if (selectedNeighborhoodId) {
        const n = settings.neighborhoods.find(x => x.id === selectedNeighborhoodId);
        if (n) deliveryFee = n.fee;
      }
    }
  }

  const total = subtotal + deliveryFee;

  const addToCart = (product: any) => {
    setCart(prev => {
      const exists = prev.find(i => i.product.id === product.id);
      if (exists) return prev.map(i => i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { product, quantity: 1 }];
    });
  };

  const decreaseQuantity = (id: string) => {
    setCart(prev => {
      const item = prev.find(i => i.product.id === id);
      if (item && item.quantity > 1) {
        return prev.map(i => i.product.id === id ? { ...i, quantity: i.quantity - 1 } : i);
      }
      return prev.filter(i => i.product.id !== id);
    });
  };

  const removeFromCart = (id: string) => setCart(prev => prev.filter(i => i.product.id !== id));

  const updateItemNotes = (id: string, notes: string) => {
    setCart(prev => prev.map(i => i.product.id === id ? { ...i, notes } : i));
  };

  const resetPdv = () => {
    setCart([]);
    setCustomerName("");
    setTableNumber("");
    setAddress("");
    setAddressComplement("");
    setCustomerPhone("");
    setSelectedNeighborhoodId("");
    setCustomNeighborhood("");
    setOrderNotes("");
    setCalculatedFeeInfo(null);
    if (editingOrder) setEditingOrder(null);
  };

  const handleCalculateFee = async () => {
    if (!address) {
      showToast("Preencha o endereço antes de calcular a taxa.", true);
      return;
    }
    setIsCalculatingFee(true);
    let nName = undefined;
    if (selectedNeighborhoodId) {
      if (selectedNeighborhoodId === "OTHER") nName = customNeighborhood;
      else nName = settings.neighborhoods.find(x => x.id === selectedNeighborhoodId)?.name;
    }
    const res = await calculateDelivery(`${address}${nName ? ' - ' + nName : ''}`, settings, nName);
    setIsCalculatingFee(false);

    if (res.success) {
      setCalculatedFeeInfo({ fee: res.fee, message: res.message });
      showToast(res.message);
    } else {
      setCalculatedFeeInfo(null);
      showToast(res.message, true);
    }
  };

  const handleFinishOrder = async () => {
    if (editingOrder) {
      setIsSaving(true);
      await editOrder(editingOrder.id, {
        origin: orderType,
        customerName: customerName || undefined,
        phone: customerPhone || undefined,
        tableNumber: orderType === 'SALON' ? (tableNumber || undefined) : undefined,
        address: orderType === 'DELIVERY_MANUAL' ? `${address}${addressComplement ? ', ' + addressComplement : ''}${selectedNeighborhoodId === 'OTHER' ? (customNeighborhood ? ' - Bairro: ' + customNeighborhood : '') : ' - Bairro: ' + settings.neighborhoods.find(x=>x.id === selectedNeighborhoodId)?.name}` : undefined,
        notes: orderNotes || undefined,
        subtotal,
        deliveryFee,
        total,
        items: cart.map(c => ({
          id: Math.random().toString(),
          name: c.product.name,
          quantity: c.quantity,
          price: c.product.price,
          notes: c.notes || undefined
        }))
      });
      setIsSaving(false);
      resetPdv();
      if (navigateTo) {
        const isDeliveryFlow = ['DELIVERY_MANUAL', 'DELIVERY_APP', 'DELIVERY_IFOOD', 'DELIVERY_WHATSAPP'].includes(orderType);
        navigateTo(initialTableNumber ? 'TABLES' : (isDeliveryFlow ? 'DELIVERY' : 'MY_ORDERS'));
      }
      return;
    }

    const newOrder = {
      id: `pdv-${Math.random().toString(36).substr(2, 6)}`,
      orderNumber: 6000 + Math.floor(Math.random() * 900),
      status: 'PENDING' as any,
      origin: orderType,
      customerName: customerName || (orderType === 'SALON' ? "Cliente Balcão" : "Cliente Delivery"),
      phone: customerPhone || undefined,
      tableNumber: orderType === 'SALON' ? (tableNumber || undefined) : undefined,
      address: orderType === 'DELIVERY_MANUAL' ? `${address}${addressComplement ? ', ' + addressComplement : ''}${selectedNeighborhoodId === 'OTHER' ? (customNeighborhood ? ' - Bairro: ' + customNeighborhood : '') : ' - Bairro: ' + settings.neighborhoods.find(x=>x.id === selectedNeighborhoodId)?.name}` : undefined,
      notes: orderNotes || undefined,
      paymentMethod: (paymentMethod as import("@/contexts/OrdersContext").PaymentMethod) || undefined,
      subtotal,
      deliveryFee,
      discount: 0,
      total,
      attendantName: user?.name || "Caixa / Salão",
      createdAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute:'2-digit' }),
      timestamp: Date.now(),
      items: cart.map(c => ({
        id: Math.random().toString(),
        name: c.product.name,
        quantity: c.quantity,
        price: c.product.price,
        notes: c.notes || undefined
      }))
    };

    addOrder(newOrder);
    
    if (settings.printAutomatically) {
      triggerPrint(newOrder);
    }

    resetPdv();
    if (navigateTo) {
      if (initialTableNumber) {
        navigateTo('TABLES');
      } else if (['DELIVERY_MANUAL', 'DELIVERY_APP', 'DELIVERY_IFOOD', 'DELIVERY_WHATSAPP'].includes(orderType)) {
        navigateTo('DELIVERY');
      } else {
        navigateTo('MY_ORDERS');
      }
    }
  };

  const filteredProducts = activeProducts.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(globalSearch.toLowerCase());
    const matchCat = activeCategoryFilter === "Todos" || p.category === activeCategoryFilter;
    return matchSearch && matchCat;
  });

  const categories = ["Pratos Principais", "Bebidas", "Sobremesas", "Adicionais"];

  return (
    <div className="flex gap-4 h-full font-sans">
      
      {/* ─── Coluna Esquerda: Categorias ─── */}
      <div className="w-[180px] flex flex-col bg-card border border-border rounded-xl shadow-sm overflow-hidden shrink-0">
        <div className="p-4 border-b border-border bg-muted/10 shrink-0">
          <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
            <List size={14} /> Categorias
          </h3>
        </div>
        <div className="flex-1 overflow-y-auto p-2 scrollbar-hide">
          <button 
            onClick={() => setActiveCategoryFilter("Todos")} 
            className={cn("w-full text-left px-3 py-2.5 rounded-lg text-xs font-bold transition-colors mb-1 border border-transparent", activeCategoryFilter === "Todos" ? "bg-primary/10 text-primary border-primary/20" : "text-muted-foreground hover:bg-muted")}
          >
            Todos
          </button>
          {activeCategories.map(c => (
            <button 
              key={c.id} 
              onClick={() => setActiveCategoryFilter(c.name)} 
              className={cn("w-full text-left px-3 py-2.5 rounded-lg text-xs font-bold transition-colors mb-1 border border-transparent", activeCategoryFilter === c.name ? "bg-primary/10 text-primary border-primary/20" : "text-muted-foreground hover:bg-muted")}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Coluna Central: Grid de Produtos ─── */}
      <div className="flex-1 flex flex-col bg-card border border-border rounded-xl overflow-hidden shadow-sm min-w-[320px]">
        <div className="p-4 border-b border-border bg-muted/10 shrink-0 flex items-center justify-between">
          <h3 className="text-sm font-black text-foreground">{activeCategoryFilter === 'Todos' ? 'Todos os Produtos' : activeCategoryFilter}</h3>
          <span className="text-xs font-semibold text-muted-foreground bg-background px-2 py-1 rounded-md border border-border/50 shadow-sm">{filteredProducts.length} itens</span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 bg-muted/5">
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3">
            {filteredProducts.map(product => (
              <motion.div 
                key={product.id}
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => addToCart(product)}
                className="bg-background border border-border rounded-lg p-3 cursor-pointer shadow-sm hover:border-primary/50 transition-all flex flex-col group"
              >
                <div className="w-full aspect-[4/3] bg-muted rounded-md overflow-hidden mb-3 border border-border/50 flex items-center justify-center">
                  {product.image ? (
                     <img src={product.image} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                     <ImageIcon size={24} className="text-muted-foreground/30" />
                  )}
                </div>
                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <h4 className="font-semibold text-[13px] leading-tight line-clamp-2 text-foreground/90">{product.name}</h4>
                  <div className="mt-2">
                    <span className="font-semibold text-foreground text-sm">R$ {product.price.toFixed(2)}</span>
                  </div>
                </div>
              </motion.div>
            ))}
            
            {filteredProducts.length === 0 && (
              <div className="col-span-full py-16 text-center text-muted-foreground text-sm flex flex-col items-center justify-center">
                <Search size={32} className="text-muted-foreground/30 mb-3" />
                Nenhum produto encontrado.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ─── Coluna Direita: Detalhes do Pedido e Carrinho ─── */}
      <div className="w-[360px] flex flex-col bg-card border border-border rounded-xl overflow-hidden shadow-sm shrink-0">
        
        {/* Formulário do Pedido Compacto */}
        <div className="p-4 border-b border-border bg-muted/10 shrink-0 space-y-3">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] font-bold text-muted-foreground flex items-center gap-1.5 uppercase tracking-wider">
              <User size={14}/> {editingOrder ? `Pedido #${editingOrder.orderNumber}` : 'Nova Comanda'}
            </h3>
            {tableNumber && (
              <span className="bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded text-[10px] font-black uppercase">
                {tableNumber?.toLowerCase().includes('mesa') ? tableNumber : `Mesa ${tableNumber}`}
              </span>
            )}
          </div>
          
          <div className="flex gap-1 w-full p-1 bg-muted/40 rounded-lg border border-border/50 mb-1">
            <button 
              onClick={() => setOrderType('SALON')} 
              className={cn("flex-1 py-1.5 px-1 text-[11px] font-bold rounded-md transition-all flex flex-col items-center justify-center gap-1.5", orderType === 'SALON' ? "bg-background shadow-sm text-foreground border border-border/50 ring-1 ring-primary/20" : "text-muted-foreground hover:bg-muted/80")}
            >
              <Utensils size={16} strokeWidth={2.5} className={orderType === 'SALON' ? "text-primary" : "text-muted-foreground/70"} />
              Local
            </button>
            <button 
              onClick={() => setOrderType('TAKEAWAY')} 
              className={cn("flex-1 py-1.5 px-1 text-[11px] font-bold rounded-md transition-all flex flex-col items-center justify-center gap-1.5", orderType === 'TAKEAWAY' ? "bg-background shadow-sm text-foreground border border-border/50 ring-1 ring-primary/20" : "text-muted-foreground hover:bg-muted/80")}
            >
              <ShoppingBag size={16} strokeWidth={2.5} className={orderType === 'TAKEAWAY' ? "text-primary" : "text-muted-foreground/70"} />
              Retirada
            </button>
            {!initialTableNumber && (
              <button 
                onClick={() => setOrderType('DELIVERY_MANUAL')} 
                className={cn("flex-1 py-1.5 px-1 text-[11px] font-bold rounded-md transition-all flex flex-col items-center justify-center gap-1.5", orderType === 'DELIVERY_MANUAL' ? "bg-background shadow-sm text-foreground border border-border/50 ring-1 ring-primary/20" : "text-muted-foreground hover:bg-muted/80")}
              >
                <Bike size={16} strokeWidth={2.5} className={orderType === 'DELIVERY_MANUAL' ? "text-primary" : "text-muted-foreground/70"} />
                Delivery
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <div className="flex-[2]">
              <input type="text" value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="Nome do Cliente (Opc.)" className="w-full bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all" />
            </div>
            {orderType === 'SALON' && !initialTableNumber && (
              <div className="flex-1">
                <input type="text" value={tableNumber} onChange={e => setTableNumber(e.target.value)} placeholder="Mesa" className="w-full bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all" />
              </div>
            )}
          </div>

          <AnimatePresence>
            {orderType === 'DELIVERY_MANUAL' && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden space-y-2">
                <div className="pt-1">
                  <select 
                    value={selectedNeighborhoodId}
                    onChange={(e) => {setSelectedNeighborhoodId(e.target.value); setCalculatedFeeInfo(null)}}
                    className="w-full bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all cursor-pointer"
                  >
                    <option value="" disabled>Bairro / Taxa...</option>
                    {settings.neighborhoods.map(n => (
                      <option key={n.id} value={n.id}>{n.name} (+ R$ {n.fee.toFixed(2)})</option>
                    ))}
                    <option value="OTHER">Outro (+ R$ {settings.defaultDeliveryFee.toFixed(2)})</option>
                  </select>
                </div>

                {selectedNeighborhoodId === "OTHER" && (
                  <input type="text" value={customNeighborhood} onChange={e => {setCustomNeighborhood(e.target.value); setCalculatedFeeInfo(null)}} placeholder="Nome do Bairro" className="w-full bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all" />
                )}

                <input type="text" value={address} onChange={e => {setAddress(e.target.value); setCalculatedFeeInfo(null)}} placeholder="Endereço Completo (Rua, Número, CEP)" className="w-full bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all" />

                <div className="flex flex-col gap-2">
                  <input type="text" value={addressComplement} onChange={e => {setAddressComplement(e.target.value); setCalculatedFeeInfo(null)}} placeholder="Complemento" className="w-full bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all" />
                </div>
                
                {calculatedFeeInfo && (
                  <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-md p-2 flex items-center gap-2 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                    <Info size={14} className="shrink-0" />
                    <span>{calculatedFeeInfo.message}: <strong>R$ {calculatedFeeInfo.fee.toFixed(2)}</strong></span>
                  </div>
                )}
                <div className="flex gap-2">
                  <input type="text" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="Número do Cliente (Opc.)" className="flex-1 bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <textarea rows={1} value={orderNotes} onChange={e => setOrderNotes(e.target.value)} placeholder="Observações do Pedido..." className="w-full bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all resize-none min-h-[40px]" />
          
          <div className="relative">
            <button 
              onClick={() => setIsPaymentDropdownOpen(!isPaymentDropdownOpen)}
              className="w-full bg-background border border-border rounded-md px-3 py-2 text-[12px] flex items-center justify-between hover:border-primary/50 transition-colors focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <span className={!paymentMethod ? "text-muted-foreground" : "text-foreground"}>
                {paymentMethod === 'PIX' ? 'Pix (Maquininha)' : paymentMethod === 'CASH' ? 'Dinheiro' : paymentMethod === 'CREDIT_CARD' ? 'Cartão de Crédito' : paymentMethod === 'DEBIT_CARD' ? 'Cartão de Débito' : 'Pagamento (Não Informado Ainda)'}
              </span>
              <ChevronDown size={14} className="text-muted-foreground" />
            </button>
            
            <AnimatePresence>
              {isPaymentDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsPaymentDropdownOpen(false)} />
                  <motion.div 
                    initial={{ opacity: 0, y: -5 }} 
                    animate={{ opacity: 1, y: 0 }} 
                    exit={{ opacity: 0, y: -5 }}
                    transition={{ duration: 0.15 }}
                    className="absolute z-50 w-full mt-1 bg-background border border-border rounded-md shadow-lg overflow-hidden py-1 top-full"
                  >
                    {[
                      { value: '', label: 'Pagamento (Não Informado Ainda)' },
                      { value: 'PIX', label: 'Pix (Maquininha)' },
                      { value: 'CASH', label: 'Dinheiro' },
                      { value: 'CREDIT_CARD', label: 'Cartão de Crédito' },
                      { value: 'DEBIT_CARD', label: 'Cartão de Débito' },
                    ].map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => { setPaymentMethod(opt.value); setIsPaymentDropdownOpen(false); }}
                        className={`w-full text-left px-3 py-2 text-[12px] transition-colors ${paymentMethod === opt.value ? 'bg-primary/10 text-primary font-medium' : 'text-foreground hover:bg-muted'}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Itens do Carrinho */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-background">
          <AnimatePresence>
            {cart.map(item => (
              <motion.div key={item.product.id} layout initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, scale: 0.9 }} className="flex flex-col gap-2 bg-muted/10 p-2.5 rounded-md border border-border/60">
                <div className="flex gap-2 items-center">
                  <div className="flex-1 min-w-0 pr-2">
                    <h4 className="font-semibold text-[13px] leading-tight truncate">{item.product.name}</h4>
                    <p className="text-foreground font-semibold text-[11px] mt-0.5">R$ {(item.product.price * item.quantity).toFixed(2)}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 bg-background rounded-md p-1 border border-border/50 shadow-sm">
                    <button onClick={() => decreaseQuantity(item.product.id)} className="size-6 flex items-center justify-center bg-muted/50 rounded hover:bg-muted transition-colors text-muted-foreground">
                      <Minus size={14}/>
                    </button>
                    <span className="text-xs font-bold w-4 text-center">{item.quantity}</span>
                    <button onClick={() => addToCart(item.product)} className="size-6 flex items-center justify-center bg-muted/50 rounded hover:bg-muted transition-colors text-muted-foreground">
                      <Plus size={14}/>
                    </button>
                  </div>
                  <button onClick={() => removeFromCart(item.product.id)} className="p-1.5 text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 rounded-md h-fit transition-colors shrink-0">
                    <Trash2 size={16}/>
                  </button>
                </div>
                <div className="flex items-center gap-1.5 px-1 mt-0.5 group/note">
                  <MessageSquare size={12} className={cn("shrink-0 transition-colors", item.notes ? "text-primary" : "text-muted-foreground/40 group-focus-within/note:text-primary")} />
                  <input 
                    type="text" 
                    value={item.notes || ""} 
                    onChange={(e) => updateItemNotes(item.product.id, e.target.value)} 
                    placeholder="Adicionar observação..." 
                    className="w-full bg-transparent border-none text-[11px] p-0 h-5 focus:outline-none focus:ring-0 transition-all placeholder:text-muted-foreground/40 text-muted-foreground focus:text-foreground"
                  />
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          
          {cart.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-60 space-y-2 pb-10">
              <ShoppingBag size={28} className="text-muted-foreground/50" />
              <p className="text-[13px] font-medium">Nenhum item na comanda</p>
            </div>
          )}
        </div>

        {/* Total e Checkout */}
        <div className="p-4 border-t border-border bg-card shrink-0 shadow-[0_-4px_10px_rgba(0,0,0,0.02)]">
          {orderType === 'DELIVERY_MANUAL' && deliveryFee > 0 && (
            <div className="flex justify-between font-semibold text-xs mb-2 text-muted-foreground">
              <span>Taxa de Entrega</span>
              <span>R$ {deliveryFee.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between font-black text-lg mb-4 text-foreground">
            <span>Total</span>
            <span className="text-foreground">R$ {total.toFixed(2)}</span>
          </div>
          {editingOrder ? (
            <div className="flex gap-2">
              <button onClick={() => { 
                resetPdv(); 
                if(navigateTo) {
                  const isDeliveryFlow = ['DELIVERY_MANUAL', 'DELIVERY_APP', 'DELIVERY_IFOOD', 'DELIVERY_WHATSAPP'].includes(orderType);
                  navigateTo(initialTableNumber ? 'TABLES' : (isDeliveryFlow ? 'DELIVERY' : 'MY_ORDERS'));
                }
              }} className="w-1/3 py-2.5 rounded-md border border-border text-sm font-semibold hover:bg-muted transition-all">Cancelar</button>
              <button onClick={handleFinishOrder} disabled={isSaving} className="w-2/3 bg-primary text-primary-foreground py-2.5 rounded-md text-sm font-bold shadow-sm hover:bg-primary/90 transition-all disabled:opacity-50 flex justify-center items-center gap-2">
                {isSaving ? "Salvando..." : "Salvar Pedido"}
              </button>
            </div>
          ) : (
            <button 
              onClick={handleFinishOrder} 
              disabled={(['DELIVERY_MANUAL', 'DELIVERY_APP', 'DELIVERY_IFOOD', 'DELIVERY_WHATSAPP'].includes(orderType) && (cart.length === 0 || !address || !selectedNeighborhoodId))} 
              className="w-full bg-primary text-primary-foreground py-2.5 rounded-md text-sm font-bold shadow-sm hover:bg-primary/90 active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none flex justify-center items-center gap-2"
            >
              Lançar Pedido
            </button>
          )}
        </div>
      </div>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div initial={{ opacity: 0, y: 50, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9, y: 20 }} className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[300]">
            <div className={`px-5 py-3 rounded-full shadow-2xl font-bold text-sm flex items-center gap-3 w-max max-w-sm ${toastMessage.error ? 'bg-rose-500 text-white' : 'bg-blue-600 text-white'}`}>
              {toastMessage.error ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
              <span className="truncate">{toastMessage.title}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
