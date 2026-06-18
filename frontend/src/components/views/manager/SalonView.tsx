"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Trash2, User, UserCheck, MapPin, CheckCircle2, Image as ImageIcon, Utensils, ShoppingBag, Bike, Plus, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useProducts, ProductCategory } from "@/contexts/ProductsContext";
import { useOrders, OrderOrigin } from "@/contexts/OrdersContext";
import { useSettings } from "@/contexts/SettingsContext";

export default function SalonView({ navigateTo, globalSearch = "" }: { navigateTo?: (page: any) => void, globalSearch?: string }) {
  const { activeProducts } = useProducts();
  const { addOrder, triggerPrint, editingOrder, setEditingOrder, editOrder } = useOrders();
  const { settings } = useSettings();

  const [activeCategoryFilter, setActiveCategoryFilter] = useState<ProductCategory | "Todos">("Todos");

  // Informações do Pedido (PDV Header)
  const [tableNumber, setTableNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [orderType, setOrderType] = useState<OrderOrigin>('SALON'); // 'SALON', 'DELIVERY_UNIT', 'TAKEAWAY'
  const [address, setAddress] = useState("");
  const [addressComplement, setAddressComplement] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [selectedNeighborhoodId, setSelectedNeighborhoodId] = useState("");
  const [customNeighborhood, setCustomNeighborhood] = useState("");
  const [orderNotes, setOrderNotes] = useState("");

  // Carrinho PDV
  const [cart, setCart] = useState<{product: any, quantity: number}[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (editingOrder) {
      setOrderType(editingOrder.origin);
      setCustomerName(editingOrder.customerName || "");
      setCustomerPhone(editingOrder.phone || "");
      setTableNumber(editingOrder.tableNumber || "");
      setAddress(editingOrder.address ? editingOrder.address.split(' - Bairro')[0].split(',')[0] : "");
      setOrderNotes(editingOrder.notes || "");
      
      const populatedCart = editingOrder.items.map(item => {
        const product = activeProducts.find(p => p.name === item.name) || { id: item.id, name: item.name, price: item.price };
        return { product, quantity: item.quantity };
      });
      setCart(populatedCart);
    }
  }, [editingOrder, activeProducts]);

  const subtotal = cart.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);
  
  let deliveryFee = 0;
  if (orderType === 'DELIVERY_UNIT') {
    if (selectedNeighborhoodId === "OTHER") {
      deliveryFee = settings.defaultDeliveryFee;
    } else if (selectedNeighborhoodId) {
      const n = settings.neighborhoods.find(x => x.id === selectedNeighborhoodId);
      if (n) deliveryFee = n.fee;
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
    if (editingOrder) setEditingOrder(null);
  };

  const handleFinishOrder = async () => {
    if (cart.length === 0) return;

    if (editingOrder) {
      setIsSaving(true);
      await editOrder(editingOrder.id, {
        origin: orderType,
        customerName: customerName || undefined,
        phone: customerPhone || undefined,
        tableNumber: tableNumber || undefined,
        address: orderType === 'DELIVERY_UNIT' ? `${address}${addressComplement ? ', ' + addressComplement : ''} - Bairro: ${selectedNeighborhoodId === 'OTHER' ? customNeighborhood + ' (Não Listado)' : settings.neighborhoods.find(x=>x.id === selectedNeighborhoodId)?.name}` : undefined,
        notes: orderNotes || undefined,
        subtotal,
        deliveryFee,
        total,
        items: cart.map(c => ({
          id: Math.random().toString(),
          name: c.product.name,
          quantity: c.quantity,
          price: c.product.price
        }))
      });
      setIsSaving(false);
      resetPdv();
      if (navigateTo) navigateTo('MY_ORDERS');
      return;
    }

    const newOrder = {
      id: `pdv-${Math.random().toString(36).substr(2, 6)}`,
      orderNumber: 6000 + Math.floor(Math.random() * 900),
      status: 'PENDING' as any,
      origin: orderType,
      customerName: customerName || "Cliente Balcão",
      phone: customerPhone || undefined,
      tableNumber: tableNumber || undefined,
      address: orderType === 'DELIVERY_UNIT' ? `${address}${addressComplement ? ', ' + addressComplement : ''} - Bairro: ${selectedNeighborhoodId === 'OTHER' ? customNeighborhood + ' (Não Listado)' : settings.neighborhoods.find(x=>x.id === selectedNeighborhoodId)?.name}` : undefined,
      notes: orderNotes || undefined,
      paymentMethod: 'CASH' as any,
      subtotal,
      deliveryFee,
      discount: 0,
      total,
      attendantName: "Caixa / Salão",
      createdAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute:'2-digit' }),
      timestamp: Date.now(),
      items: cart.map(c => ({
        id: Math.random().toString(),
        name: c.product.name,
        quantity: c.quantity,
        price: c.product.price
      }))
    };

    addOrder(newOrder);
    
    if (settings.printAutomatically) {
      triggerPrint(newOrder);
    }

    resetPdv();
  };

  const filteredProducts = activeProducts.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(globalSearch.toLowerCase());
    const matchCat = activeCategoryFilter === "Todos" || p.category === activeCategoryFilter;
    return matchSearch && matchCat;
  });

  const categories = ["Pratos Principais", "Bebidas", "Sobremesas", "Adicionais"];

  return (
    <div className="flex gap-5 h-full font-sans">
      
      {/* ─── Coluna Esquerda: Grid de Produtos ─── */}
      <div className="flex-[2.5] flex flex-col bg-card border border-border rounded-xl overflow-hidden shadow-sm">
        
        <div className="p-4 border-b border-border bg-muted/10 shrink-0 flex flex-col gap-4">
          <div className="flex gap-2 overflow-x-auto scrollbar-hide">
            <button onClick={() => setActiveCategoryFilter("Todos")} className={cn("px-4 py-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider transition-colors whitespace-nowrap", activeCategoryFilter === "Todos" ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted/50 text-muted-foreground hover:bg-muted")}>
              Todos
            </button>
            {categories.map(c => (
              <button key={c} onClick={() => setActiveCategoryFilter(c as ProductCategory)} className={cn("px-4 py-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider transition-colors whitespace-nowrap", activeCategoryFilter === c ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted/50 text-muted-foreground hover:bg-muted")}>
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 bg-muted/5">
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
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
              <div className="col-span-full py-16 text-center text-muted-foreground text-sm">
                Nenhum produto encontrado.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ─── Coluna Direita: Detalhes do Pedido e Carrinho ─── */}
      <div className="flex-[1.2] flex flex-col bg-card border border-border rounded-xl overflow-hidden shadow-sm min-w-[360px]">
        
        {/* Formulário do Pedido Compacto */}
        <div className="p-4 border-b border-border bg-muted/10 shrink-0 space-y-3">
          <h3 className="text-[11px] font-bold text-muted-foreground flex items-center gap-1.5 uppercase tracking-wider mb-2">
            <User size={14}/> Dados da Comanda
          </h3>
          
          <div className="flex gap-1 w-full p-1 bg-muted/40 rounded-lg border border-border/50 mb-1">
            <button 
              onClick={() => setOrderType('SALON')} 
              className={cn("flex-1 py-1.5 px-1 text-[11px] font-bold rounded-md transition-all flex flex-col items-center justify-center gap-1.5", orderType === 'SALON' ? "bg-background shadow-sm text-foreground border border-border/50 ring-1 ring-primary/20" : "text-muted-foreground hover:bg-muted/80")}
            >
              <Utensils size={18} strokeWidth={2.5} className={orderType === 'SALON' ? "text-primary" : "text-muted-foreground/70"} />
              Local
            </button>
            <button 
              onClick={() => setOrderType('TAKEAWAY')} 
              className={cn("flex-1 py-1.5 px-1 text-[11px] font-bold rounded-md transition-all flex flex-col items-center justify-center gap-1.5", orderType === 'TAKEAWAY' ? "bg-background shadow-sm text-foreground border border-border/50 ring-1 ring-primary/20" : "text-muted-foreground hover:bg-muted/80")}
            >
              <ShoppingBag size={18} strokeWidth={2.5} className={orderType === 'TAKEAWAY' ? "text-primary" : "text-muted-foreground/70"} />
              Retirada
            </button>
            <button 
              onClick={() => setOrderType('DELIVERY_UNIT')} 
              className={cn("flex-1 py-1.5 px-1 text-[11px] font-bold rounded-md transition-all flex flex-col items-center justify-center gap-1.5", orderType === 'DELIVERY_UNIT' ? "bg-background shadow-sm text-foreground border border-border/50 ring-1 ring-primary/20" : "text-muted-foreground hover:bg-muted/80")}
            >
              <Bike size={18} strokeWidth={2.5} className={orderType === 'DELIVERY_UNIT' ? "text-primary" : "text-muted-foreground/70"} />
              Delivery
            </button>
          </div>

          <div className="flex gap-2">
            <div className="flex-1">
              <input type="text" value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="Nome do Cliente (Opc.)" className="w-full bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all" />
            </div>
          </div>

          <AnimatePresence>
            {orderType === 'DELIVERY_UNIT' && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden space-y-2">
                <div className="pt-1">
                  <select 
                    value={selectedNeighborhoodId}
                    onChange={(e) => setSelectedNeighborhoodId(e.target.value)}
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
                  <input type="text" value={customNeighborhood} onChange={e => setCustomNeighborhood(e.target.value)} placeholder="Nome do Bairro" className="w-full bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all" />
                )}

                <input type="text" value={address} onChange={e => setAddress(e.target.value)} placeholder="Endereço Completo" className="w-full bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all" />

                <div className="flex gap-2">
                  <input type="text" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="Número do Cliente (Opc.)" className="w-1/2 bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all" />
                  <input type="text" value={addressComplement} onChange={e => setAddressComplement(e.target.value)} placeholder="Complemento (Opc.)" className="w-1/2 bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <textarea rows={1} value={orderNotes} onChange={e => setOrderNotes(e.target.value)} placeholder="Observações do Pedido..." className="w-full bg-background border border-border rounded-md px-3 py-2 text-xs focus:border-primary focus:ring-1 focus:outline-none transition-all resize-none min-h-[40px]" />
        </div>

        {/* Itens do Carrinho */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-background">
          <AnimatePresence>
            {cart.map(item => (
              <motion.div key={item.product.id} layout initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, scale: 0.9 }} className="flex gap-2 items-center bg-muted/10 p-2.5 rounded-md border border-border/60">
                <div className="flex-1 min-w-0 pr-2">
                  <h4 className="font-semibold text-[13px] leading-tight truncate">{item.product.name}</h4>
                  <p className="text-foreground font-semibold text-[11px] mt-0.5">R$ {(item.product.price * item.quantity).toFixed(2)}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 bg-background rounded-md p-1 border border-border/50">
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
              </motion.div>
            ))}
          </AnimatePresence>
          
          {cart.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-60 space-y-2 pb-10">
              <UserCheck size={28} />
              <p className="text-[13px] font-medium">Nenhum item na comanda</p>
            </div>
          )}
        </div>

        {/* Total e Checkout */}
        <div className="p-4 border-t border-border bg-card shrink-0">
          {orderType === 'DELIVERY_UNIT' && deliveryFee > 0 && (
            <div className="flex justify-between font-semibold text-xs mb-2 text-muted-foreground">
              <span>Taxa de Entrega</span>
              <span>R$ {deliveryFee.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-lg mb-4 text-foreground">
            <span>Total</span>
            <span>R$ {total.toFixed(2)}</span>
          </div>
          {editingOrder ? (
            <div className="flex gap-2">
              <button onClick={() => { resetPdv(); if(navigateTo) navigateTo('MY_ORDERS'); }} className="w-1/3 py-2.5 rounded-md border border-border text-sm font-semibold hover:bg-muted transition-all">Cancelar</button>
              <button onClick={handleFinishOrder} disabled={cart.length === 0 || isSaving} className="w-2/3 bg-primary text-primary-foreground py-2.5 rounded-md text-sm font-bold shadow-sm hover:bg-primary/90 transition-all disabled:opacity-50 flex justify-center items-center gap-2">
                <CheckCircle2 size={18} /> {isSaving ? "Salvando..." : "Salvar Alterações"}
              </button>
            </div>
          ) : (
            <button onClick={handleFinishOrder} disabled={cart.length === 0 || (orderType === 'DELIVERY_UNIT' && (!address || !selectedNeighborhoodId || (selectedNeighborhoodId === 'OTHER' && !customNeighborhood)))} className="w-full bg-primary text-primary-foreground py-2.5 rounded-md text-sm font-bold shadow-sm hover:bg-primary/90 active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none flex justify-center items-center gap-2">
              <CheckCircle2 size={18} /> Lançar Pedido
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
