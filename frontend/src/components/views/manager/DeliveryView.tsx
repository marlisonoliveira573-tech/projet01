"use client";

import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Store, Smartphone, Utensils, MapPin, Clock, User, 
  FileText, X, ChevronRight, AlertCircle, Printer, Edit2, Bike, Package
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useOrders, Order, OrderOrigin, OrderStatus } from "@/contexts/OrdersContext";
import { useSession } from "@/contexts/SessionContext";
import { getCouriers } from "@/app/actions";

const originConfig: Record<OrderOrigin, { label: string; color: string; icon: any }> = {
  SALON: { label: "Salão", color: "bg-zinc-500/10 text-zinc-600 border-zinc-200 dark:text-zinc-400 dark:border-zinc-800/50", icon: Utensils },
  DELIVERY_APP: { label: "Cardápio Digital", color: "bg-blue-500/10 text-blue-600 border-blue-200 dark:text-blue-400 dark:border-blue-900/50", icon: Smartphone },
  DELIVERY_MANUAL: { label: "Delivery Unidade", color: "bg-rose-500/10 text-rose-600 border-rose-200 dark:text-rose-400 dark:border-rose-900/50", icon: MapPin },
  DELIVERY_IFOOD: { label: "iFood", color: "bg-red-500/10 text-red-600 border-red-200 dark:text-red-400 dark:border-red-900/50", icon: Smartphone },
  DELIVERY_WHATSAPP: { label: "WhatsApp", color: "bg-emerald-500/10 text-emerald-600 border-emerald-200 dark:text-emerald-400 dark:border-emerald-900/50", icon: Smartphone },
  TAKEAWAY: { label: "Retirada", color: "bg-transparent text-amber-600 border-amber-200 dark:text-amber-500 dark:border-amber-900/50", icon: Store },
  QR_CODE: { label: "QR Code", color: "bg-transparent text-purple-600 border-purple-200 dark:text-purple-400 dark:border-purple-900/50", icon: Smartphone },
  TOTEM: { label: "Totem", color: "bg-transparent text-teal-600 border-teal-200 dark:text-teal-400 dark:border-teal-900/50", icon: Store },
};

const statusConfig: Record<OrderStatus, { label: string; nextLabel?: string }> = {
  PENDING: { label: "Novos Pedidos", nextLabel: "Iniciar Preparo" },
  PREPARING: { label: "Em Preparo", nextLabel: "Marcar Pronto" },
  READY: { label: "Prontos", nextLabel: "Despachar" },
  OUT_FOR_DELIVERY: { label: "Saiu P/ Entrega", nextLabel: "Finalizar" },
  COMPLETED: { label: "Finalizado" },
  CANCELLED: { label: "Cancelado" },
};

const paymentMethodMap: Record<string, string> = {
  'CREDIT_CARD': 'Cartão de Crédito',
  'DEBIT_CARD': 'Cartão de Débito',
  'CREDIT': 'Cartão de Crédito',
  'DEBIT': 'Cartão de Débito',
  'PIX': 'Pix (Maquininha)',
  'CASH': 'Dinheiro',
  'ONLINE_PAID': 'Pago Online'
};

const getPaymentLabel = (order: Order) => {
  if (!order.paymentMethod) return '';
  if (order.origin === 'DELIVERY_APP' && (order.paymentMethod === 'CREDIT_CARD' || order.paymentMethod === 'DEBIT_CARD')) {
    return 'Cartão';
  }
  return paymentMethodMap[order.paymentMethod] || order.paymentMethod;
};

const columns: { status: OrderStatus; label: string; color: string; border: string }[] = [
  { status: 'PENDING', label: 'NOVOS PEDIDOS', color: 'bg-transparent', border: 'border-border/40' },
  { status: 'PREPARING', label: 'EM PREPARO', color: 'bg-transparent', border: 'border-border/40' },
  { status: 'READY', label: 'PRONTOS', color: 'bg-transparent', border: 'border-border/40' },
  { status: 'OUT_FOR_DELIVERY', label: 'SAIU P/ ENTREGA', color: 'bg-transparent', border: 'border-border/40' },
];

export default function DeliveryView({ navigateTo, globalSearch = "" }: { navigateTo?: (page: any) => void; globalSearch?: string }) {
  const { orders, advanceOrder, triggerPrint, setEditingOrder, focusedOrderId, setFocusedOrderId, assignCourier } = useOrders();
  const [activeFilter, setActiveFilter] = useState('Todos');
  const { user } = useSession();
  const [couriers, setCouriers] = useState<any[]>([]);
  const [courierSelectionOrder, setCourierSelectionOrder] = useState<Order | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);
  const activeCouriers = useMemo(() => couriers.filter(c => c.active), [couriers]);

  useEffect(() => {
    if (user?.tenantId) {
      getCouriers(user.tenantId).then(res => {
        if (res.success && res.data) {
          setCouriers(res.data);
        }
      });
    }
  }, [user?.tenantId]);

  const handleAdvanceOrder = async (order: Order) => {
    if (order.status === 'PREPARING') {
      if (activeCouriers.length === 1) {
        await assignCourier(order.id, activeCouriers[0].id);
        advanceOrder(order.id);
      } else if (activeCouriers.length > 1) {
        setCourierSelectionOrder(order);
      } else {
        advanceOrder(order.id);
      }
    } else {
      advanceOrder(order.id);
    }
  };

  const confirmCourierAssignment = async (courierId: string) => {
    if (!courierSelectionOrder) return;
    setIsAssigning(true);
    await assignCourier(courierSelectionOrder.id, courierId);
    await advanceOrder(courierSelectionOrder.id);
    setIsAssigning(false);
    setCourierSelectionOrder(null);
  };

  const deliveryOrigins = ['DELIVERY_APP', 'DELIVERY_MANUAL', 'DELIVERY_IFOOD', 'DELIVERY_WHATSAPP'];

  const filteredOrders = useMemo(() => {
    let result = orders.filter(o => deliveryOrigins.includes(o.origin));

    if (globalSearch.trim()) {
      const q = globalSearch.toLowerCase();
      result = result.filter(o => 
        (o.customerName?.toLowerCase().includes(q)) || 
        (o.phone?.includes(q)) || 
        (o.orderNumber.toString().includes(q))
      );
    }

    if (activeFilter === 'Cardápio Digital') return result.filter(o => o.origin === 'DELIVERY_APP');
    if (activeFilter === 'Manual') return result.filter(o => o.origin === 'DELIVERY_MANUAL');
    if (activeFilter === 'Novos') return result.filter(o => o.status === 'PENDING');
    if (activeFilter === 'Em preparo') return result.filter(o => o.status === 'PREPARING');
    
    return result;
  }, [orders, activeFilter]);

  const selectedOrder = useMemo(() => orders.find(o => o.id === focusedOrderId), [orders, focusedOrderId]);

  const renderCard = (order: Order) => {
    const origin = originConfig[order.origin] || { label: order.origin, color: "bg-muted text-muted-foreground border-border", icon: Smartphone };
    const status = statusConfig[order.status];
    const OriginIcon = origin.icon;
    const minutesAgo = Math.floor((Date.now() - order.timestamp) / 60000);
    const isUrgent = minutesAgo > 25 && order.status !== 'COMPLETED';

    return (
        <div
        key={order.id}
        onClick={() => setFocusedOrderId(order.id)}
        className={cn(
          "bg-card/50 backdrop-blur-md border-2 rounded-xl p-4 cursor-pointer transition-all duration-300 group relative overflow-hidden shadow-sm hover:shadow-md",
          isUrgent ? "border-rose-500/50 shadow-rose-900/10" : "border-border/60 hover:border-primary/40",
          focusedOrderId === order.id && "border-primary"
        )}
      >
        <div className="absolute inset-0 bg-gradient-to-br from-white/[0.02] to-transparent pointer-events-none" />
        {isUrgent && <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-rose-500 to-rose-600 shadow-[0_0_10px_rgba(244,63,94,0.5)]" />}
        
        <div className="flex justify-between items-start mb-3 relative z-10">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-base tracking-tight text-foreground">#{order.orderNumber}</span>
            {isUrgent && <AlertCircle size={16} className="text-rose-500 animate-pulse" />}
          </div>
          <span className={cn("px-2.5 py-1 rounded-full text-[10px] font-bold border flex items-center gap-1.5 shadow-sm", origin.color)}>
            <OriginIcon size={12} strokeWidth={2.5} /> {origin.label}
          </span>
        </div>

        <div className="relative z-10 space-y-1.5">
          {order.customerName && <p className="text-[14px] font-bold truncate text-foreground/90">{order.customerName}</p>}
          {order.address && <p className="text-[12px] text-muted-foreground font-medium truncate leading-relaxed">{order.address}</p>}
          
          {order.paymentMethod && (
            <div className="pt-1 pb-2">
              <span className="text-[11px] text-foreground font-bold bg-muted/60 border border-border/40 inline-block px-2 py-1 rounded-md shadow-sm">
                Pagamento: {getPaymentLabel(order)}
              </span>
            </div>
          )}
        </div>
        
        {order.status === 'READY' && !order.courierId && (
          <div className="mt-1 mb-2 bg-rose-500/10 text-rose-500 border border-rose-500/20 text-[11px] font-bold px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 relative z-10">
            <AlertCircle size={14} /> Recusado / Sem entregador
          </div>
        )}

        <div className="flex justify-between items-center mt-2 relative z-10">
          <p className="text-[12px] text-muted-foreground font-medium">{order.items.length} item(s) <span className="mx-1">•</span> <span className="font-bold text-foreground">R$ {order.total.toFixed(2)}</span></p>
        </div>
        
        <div className="flex justify-between items-center mt-3 pt-3 border-t border-border/30 relative z-10">
          <span className={cn("text-[12px] font-bold flex items-center gap-1.5", isUrgent ? "text-rose-500" : "text-muted-foreground")}>
            <Clock size={14}/> {minutesAgo} min
          </span>
          {order.status === 'READY' && !order.courierId ? (
            <button
              onClick={(e) => { e.stopPropagation(); setCourierSelectionOrder(order); }}
              className="text-rose-500 hover:bg-rose-500/10 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all active:scale-95 flex items-center gap-1.5 border border-rose-500/30"
            >
              Atribuir Entregador
            </button>
          ) : order.status !== 'COMPLETED' ? (
            <button
              onClick={(e) => { e.stopPropagation(); handleAdvanceOrder(order); }}
              className="text-primary hover:text-primary-foreground hover:bg-primary px-3 py-1.5 rounded-lg text-[12px] font-bold transition-all active:scale-95 flex items-center gap-1.5 group-hover:shadow-md"
            >
              {status.nextLabel} <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform"/>
            </button>
          ) : (
            <span className="text-[12px] font-bold text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded-md">Concluído</span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex gap-5 h-full overflow-hidden font-sans">
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="flex items-center justify-between mb-5 shrink-0">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              Meu Delivery
            </h1>
            <p className="text-muted-foreground text-[13px] mt-0.5">Gestão de entregas</p>
          </div>
          <div className="flex bg-muted/40 p-1.5 rounded-lg w-fit overflow-x-auto scrollbar-hide">
            {['Todos', 'Novos', 'Em preparo', 'Manual', 'Cardápio Digital'].map(filter => (
              <button
                key={filter} onClick={() => setActiveFilter(filter)} className={cn(
                "px-4 py-1.5 rounded-full text-[12px] font-semibold transition-colors whitespace-nowrap border shadow-sm",
                activeFilter === filter ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-muted border-border/60 text-muted-foreground"
              )}>
                {filter}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 grid grid-cols-4 gap-5 overflow-hidden">
          {columns.map(col => {
            const colOrders = filteredOrders.filter(o => o.status === col.status);
            return (
              <div key={col.status} className={cn("flex flex-col rounded-xl border p-4 overflow-hidden", col.color, col.border)}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-[11px] tracking-widest text-muted-foreground">{col.label}</h3>
                  <span className="bg-muted px-2 py-0.5 rounded-full text-[10px] font-bold text-foreground">{colOrders.length}</span>
                </div>
                
                <div className="flex-1 overflow-y-auto flex flex-col gap-3 scrollbar-hide pr-1 pb-4">
                  <AnimatePresence mode="popLayout">
                    {colOrders.length === 0 ? null : (
                      colOrders.map(order => (
                        <motion.div
                          layout
                          key={order.id}
                          initial={{ opacity: 0, y: 10, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ duration: 0.2 }}
                        >
                          {renderCard(order)}
                        </motion.div>
                      ))
                    )}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* PAINEL LATERAL DE DETALHES */}
      <AnimatePresence>
        {selectedOrder && (
          <motion.div
            key="detail-panel"
            initial={{ opacity: 0, x: 20, width: 0 }}
            animate={{ opacity: 1, x: 0, width: 380 }}
            exit={{ opacity: 0, x: 20, width: 0 }}
            className="h-full shrink-0 flex flex-col border rounded-xl overflow-hidden shadow-sm bg-card"
          >
            <div className="flex justify-between items-center p-4 border-b bg-muted/20">
              <div>
                <h2 className="font-bold text-lg">Pedido #{selectedOrder.orderNumber}</h2>
                <p className="text-xs text-muted-foreground">{new Date(selectedOrder.timestamp).toLocaleTimeString()}</p>
              </div>
              <div className="flex gap-1">
                <button onClick={() => triggerPrint(selectedOrder)} className="p-2 hover:bg-muted rounded-md transition-colors text-muted-foreground hover:text-foreground">
                  <Printer size={16} />
                </button>
                <button onClick={() => { setEditingOrder(selectedOrder); navigateTo?.('SALON'); }} className="p-2 hover:bg-muted rounded-md transition-colors text-muted-foreground">
                  <Edit2 size={16} />
                </button>
                <button onClick={() => setFocusedOrderId(null)} className="p-2 hover:bg-muted rounded-md transition-colors text-muted-foreground">
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 scrollbar-hide space-y-6">
              
              <div className="bg-muted/30 p-3.5 rounded-lg border border-border/50">
                <div className="flex items-center gap-2 mb-2">
                  <User size={14} className="text-muted-foreground" />
                  <span className="text-sm font-bold text-foreground">Cliente</span>
                </div>
                <p className="text-sm">{selectedOrder.customerName || 'Não informado'}</p>
                {selectedOrder.phone && <p className="text-xs text-muted-foreground mt-0.5">{selectedOrder.phone}</p>}
                
                {selectedOrder.address && (
                  <div className="mt-3 pt-3 border-t border-border/40">
                    <div className="flex gap-2">
                      <MapPin size={14} className="text-muted-foreground shrink-0 mt-0.5" />
                      <p className="text-xs text-muted-foreground leading-tight">{selectedOrder.address}</p>
                    </div>
                  </div>
                )}
                {selectedOrder.notes && (
                  <div className="mt-3 pt-3 border-t border-border/40">
                    <p className="text-xs text-amber-500 font-medium">Obs: {selectedOrder.notes}</p>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-3">Itens do Pedido</h3>
                <div className="space-y-3">
                  {selectedOrder.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-start text-sm border-b border-border/30 pb-3 last:border-0">
                      <div className="flex gap-2 flex-1 pr-2">
                        <span className="font-semibold text-primary">{item.quantity}x</span>
                        <div>
                          <span className="font-medium text-foreground">{item.name}</span>
                          {item.notes && <p className="text-[11px] text-amber-600 mt-1 font-medium bg-amber-500/10 p-1.5 rounded">Observação: {item.notes}</p>}
                        </div>
                      </div>
                      <span className="font-medium whitespace-nowrap text-muted-foreground">R$ {(item.price * item.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-muted/10 p-4 rounded-xl border border-border/40 space-y-2">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Subtotal</span>
                  <span>R$ {selectedOrder.subtotal.toFixed(2)}</span>
                </div>
                {selectedOrder.deliveryFee > 0 && (
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Taxa de Entrega</span>
                    <span>R$ {selectedOrder.deliveryFee.toFixed(2)}</span>
                  </div>
                )}
                {selectedOrder.discount > 0 && (
                  <div className="flex justify-between text-xs text-emerald-500">
                    <span>Desconto</span>
                    <span>- R$ {selectedOrder.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="border-t border-border/60 my-2 pt-2 flex justify-between items-center">
                  <span className="text-sm font-bold">Total</span>
                  <span className="text-base font-black text-primary">R$ {selectedOrder.total.toFixed(2)}</span>
                </div>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {courierSelectionOrder && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[600] flex items-center justify-center p-4"
            onClick={() => { if (!isAssigning) setCourierSelectionOrder(null); }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card w-full max-w-md rounded-2xl shadow-2xl border border-border/40 p-6 flex flex-col max-h-[80vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="font-bold text-lg leading-tight">Selecionar Entregador</h3>
                  <p className="text-sm text-muted-foreground">Pedido #{courierSelectionOrder.orderNumber}</p>
                </div>
                <button onClick={() => setCourierSelectionOrder(null)} disabled={isAssigning} className="p-2 hover:bg-muted rounded-full transition-colors">
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 mb-6 scrollbar-hide pr-2">
                {activeCouriers.map(courier => (
                  <button
                    key={courier.id}
                    disabled={isAssigning}
                    onClick={() => confirmCourierAssignment(courier.id)}
                    className="w-full flex items-center justify-between p-4 rounded-xl border border-border/40 bg-muted/20 hover:bg-muted/50 hover:border-primary/40 transition-all text-left disabled:opacity-50"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">
                        {courier.name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-bold">{courier.name}</p>
                        <p className="text-xs text-muted-foreground">{courier.vehicle === 'MOTO' ? 'Moto' : 'Carro'} • {courier.licensePlate}</p>
                      </div>
                    </div>
                    {isAssigning ? (
                      <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <ChevronRight size={18} className="text-muted-foreground" />
                    )}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
