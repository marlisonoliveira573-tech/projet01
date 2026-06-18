"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Store, Smartphone, Utensils, MapPin, Clock, User, 
  FileText, X, ChevronRight, AlertCircle, Printer, Edit2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useOrders, Order, OrderOrigin, OrderStatus } from "@/contexts/OrdersContext";

const originConfig: Record<OrderOrigin, { label: string; color: string; icon: any }> = {
  SALON: { label: "Salão", color: "bg-transparent text-zinc-500 border-zinc-200 dark:text-zinc-400 dark:border-zinc-800", icon: Utensils },
  DELIVERY_APP: { label: "Delivery", color: "bg-transparent text-blue-600 border-blue-200 dark:text-blue-400 dark:border-blue-900/50", icon: Smartphone },
  DELIVERY_UNIT: { label: "Delivery Unidade", color: "bg-transparent text-indigo-600 border-indigo-200 dark:text-indigo-400 dark:border-indigo-900/50", icon: MapPin },
  TAKEAWAY: { label: "Retirada", color: "bg-transparent text-amber-600 border-amber-200 dark:text-amber-500 dark:border-amber-900/50", icon: Store },
  QR_CODE: { label: "QR Code", color: "bg-transparent text-purple-600 border-purple-200 dark:text-purple-400 dark:border-purple-900/50", icon: Smartphone },
  TOTEM: { label: "Totem", color: "bg-transparent text-teal-600 border-teal-200 dark:text-teal-400 dark:border-teal-900/50", icon: Store },
};

const statusConfig: Record<OrderStatus, { label: string; nextLabel?: string }> = {
  PENDING: { label: "Novos Pedidos", nextLabel: "Iniciar Preparo" },
  PREPARING: { label: "Em Preparo", nextLabel: "Marcar Pronto" },
  READY: { label: "Prontos / Entrega", nextLabel: "Finalizar" },
  COMPLETED: { label: "Finalizado" },
};

const columns: { status: OrderStatus; label: string; color: string; border: string }[] = [
  { status: 'PENDING', label: 'NOVOS PEDIDOS', color: 'bg-transparent', border: 'border-border/40' },
  { status: 'PREPARING', label: 'EM PREPARO', color: 'bg-transparent', border: 'border-border/40' },
  { status: 'READY', label: 'PRONTOS / ENTREGA', color: 'bg-transparent', border: 'border-border/40' },
];

export default function OrdersView({ navigateTo }: { navigateTo?: (page: any) => void }) {
  const { orders, advanceOrder, triggerPrint, setEditingOrder, focusedOrderId, setFocusedOrderId } = useOrders();
  const [activeFilter, setActiveFilter] = useState('Todos');

  const filteredOrders = useMemo(() => {
    if (activeFilter === 'Todos') return orders;
    if (activeFilter === 'Salão') return orders.filter(o => o.origin === 'SALON');
    if (activeFilter === 'Delivery') return orders.filter(o => o.origin === 'DELIVERY_APP');
    if (activeFilter === 'Delivery Unidade') return orders.filter(o => o.origin === 'DELIVERY_UNIT');
    if (activeFilter === 'Retirada') return orders.filter(o => o.origin === 'TAKEAWAY');
    return orders;
  }, [orders, activeFilter]);

  const selectedOrder = useMemo(() => orders.find(o => o.id === focusedOrderId), [orders, focusedOrderId]);

  const renderCard = (order: Order) => {
    const origin = originConfig[order.origin];
    const status = statusConfig[order.status];
    const OriginIcon = origin.icon;
    const minutesAgo = Math.floor((Date.now() - order.timestamp) / 60000);
    const isUrgent = minutesAgo > 25 && order.status !== 'COMPLETED';

    return (
      <div
        key={order.id}
        onClick={() => setFocusedOrderId(order.id)}
        className={cn(
          "bg-card border rounded-md p-3.5 cursor-pointer transition-colors group relative overflow-hidden",
          isUrgent ? "border-rose-500/50" : "border-border/40 hover:border-zinc-500/50",
          focusedOrderId === order.id && "ring-1 ring-foreground border-foreground"
        )}
      >
        {isUrgent && <div className="absolute top-0 left-0 w-1 h-full bg-rose-500" />}
        <div className="flex justify-between items-start mb-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm tracking-tight text-foreground/90">#{order.orderNumber}</span>
            {isUrgent && <AlertCircle size={14} className="text-rose-500" />}
          </div>
          <span className={cn("px-2 py-0.5 rounded text-[10px] font-semibold border flex items-center gap-1", origin.color)}>
            <OriginIcon size={10} /> {origin.label}
          </span>
        </div>
        {order.customerName && <p className="text-[13px] font-semibold truncate mb-1">{order.customerName}</p>}
        {order.tableNumber && <p className="text-[11px] text-muted-foreground font-medium mb-1">Mesa {order.tableNumber}</p>}
        {order.paymentMethod && <p className="text-[11px] text-foreground font-semibold mb-1 bg-muted/50 inline-block px-1.5 py-0.5 rounded">Pagamento: {order.paymentMethod}</p>}
        
        <p className="text-[11px] text-muted-foreground mt-2">{order.items.length} item(s) • R$ {order.total.toFixed(2)}</p>
        
        <div className="flex justify-between items-center mt-3 pt-3 border-t border-border/20">
          <span className={cn("text-[11px] font-medium flex items-center gap-1", isUrgent ? "text-rose-500" : "text-muted-foreground")}>
            <Clock size={12}/> {minutesAgo} min
          </span>
          {order.status !== 'COMPLETED' && (
            <button
              onClick={(e) => { e.stopPropagation(); advanceOrder(order.id); }}
              className="text-primary hover:bg-primary/5 px-2 py-1 rounded text-[11px] font-semibold transition-all active:scale-95 flex items-center gap-1"
            >
              {status.nextLabel} <ChevronRight size={12} />
            </button>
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
            <h1 className="text-xl font-semibold tracking-tight">Meus Pedidos</h1>
            <p className="text-muted-foreground text-[13px] mt-0.5">Gestão de fluxo operacional</p>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide shrink-0 items-center">
            {['Todos', 'Salão', 'Delivery', 'Delivery Unidade', 'Retirada'].map(filter => (
              <button key={filter} onClick={() => setActiveFilter(filter)} className={cn(
                "px-4 py-1.5 rounded-full text-[12px] font-semibold transition-colors whitespace-nowrap border shadow-sm",
                activeFilter === filter ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-muted border-border/60 text-muted-foreground"
              )}>
                {filter}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 grid grid-cols-3 gap-5 overflow-hidden">
          {columns.map(col => {
            const colOrders = filteredOrders.filter(o => o.status === col.status);
            return (
              <div key={col.status} className={cn("flex flex-col rounded-xl border p-4 overflow-hidden", col.color, col.border)}>
                <div className="flex items-center justify-between mb-4 shrink-0">
                  <h3 className="font-bold text-xs tracking-wider text-foreground/80">{col.label}</h3>
                  <span className="bg-background border border-border/60 px-2 py-0.5 rounded text-[11px] font-semibold text-muted-foreground">{colOrders.length}</span>
                </div>
                <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                  {colOrders.map(order => renderCard(order))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Painel Lateral de Detalhe */}
      <AnimatePresence>
        {selectedOrder && (
          <motion.div key="detail-panel" initial={{ opacity: 0, x: 20, width: 0 }} animate={{ opacity: 1, x: 0, width: 400 }} exit={{ opacity: 0, x: 20, width: 0 }} className="bg-card border-l border-border/60 overflow-hidden flex flex-col shrink-0 rounded-l-2xl shadow-xl z-10">
            <div className="p-6 border-b border-border/40 flex justify-between items-start bg-muted/5">
              <div>
                <h2 className="font-bold text-lg tracking-tight">#{selectedOrder.orderNumber}</h2>
                <span className={cn("px-2 py-0.5 rounded text-[10px] font-semibold border mt-1.5 inline-flex items-center gap-1", originConfig[selectedOrder.origin].color)}>
                  {originConfig[selectedOrder.origin].label}
                </span>
              </div>
              <div className="flex gap-2">
                {selectedOrder.status !== 'COMPLETED' && (
                  <button onClick={() => {
                    setEditingOrder(selectedOrder);
                    if (navigateTo) navigateTo('SALON');
                  }} className="p-1.5 hover:bg-muted rounded-md transition-colors text-muted-foreground hover:text-primary" title="Editar Pedido">
                    <Edit2 size={18} />
                  </button>
                )}
                <button onClick={() => triggerPrint(selectedOrder)} className="p-1.5 hover:bg-muted rounded-md transition-colors text-muted-foreground hover:text-foreground" title="Reimprimir Pedido Térmico">
                  <Printer size={18} />
                </button>
                <button onClick={() => setFocusedOrderId(null)} className="p-1.5 hover:bg-muted rounded-md transition-colors"><X size={18} className="text-muted-foreground" /></button>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="space-y-4">
                {selectedOrder.customerName && (
                  <div className="flex items-start gap-3"><User size={16} className="text-muted-foreground mt-0.5 shrink-0" /><div><p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Cliente</p><p className="font-semibold text-sm">{selectedOrder.customerName}</p></div></div>
                )}
                {selectedOrder.tableNumber && (
                  <div className="flex items-start gap-3"><Utensils size={16} className="text-muted-foreground mt-0.5 shrink-0" /><div><p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Mesa</p><p className="font-semibold text-sm">{selectedOrder.tableNumber}</p></div></div>
                )}
                {selectedOrder.address && (
                  <div className="flex items-start gap-3"><MapPin size={16} className="text-muted-foreground mt-0.5 shrink-0" /><div><p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Endereço de Entrega</p><p className="font-semibold text-sm leading-snug">{selectedOrder.address}</p></div></div>
                )}
                {selectedOrder.attendantName && (
                  <div className="flex items-start gap-3"><FileText size={16} className="text-muted-foreground mt-0.5 shrink-0" /><div><p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">Atendente</p><p className="font-semibold text-sm">{selectedOrder.attendantName}</p></div></div>
                )}
                {selectedOrder.notes && (
                  <div className="flex items-start gap-3 mt-4 bg-amber-500/10 p-3 rounded-lg border border-amber-500/20">
                    <div>
                      <p className="text-[11px] text-amber-600 font-bold uppercase tracking-wider mb-1">Observações do Pedido</p>
                      <p className="font-medium text-sm text-amber-700 dark:text-amber-500 leading-snug">{selectedOrder.notes}</p>
                    </div>
                  </div>
                )}
              </div>
              
              <div className="border-t border-border/40 pt-5">
                <h4 className="font-bold text-[11px] text-muted-foreground uppercase tracking-wider mb-3">Itens do Pedido</h4>
                <div className="space-y-3">
                  {selectedOrder.items.map(item => (
                    <div key={item.id} className="flex justify-between items-start text-sm">
                      <div className="pr-4">
                        <span className="font-semibold text-primary mr-1.5">{item.quantity}x</span> 
                        <span className="font-medium text-foreground/90">{item.name}</span>
                        {item.notes && <p className="text-[11px] text-amber-600 mt-1 font-medium bg-amber-500/10 p-1.5 rounded">Observação: {item.notes}</p>}
                      </div>
                      <span className="font-semibold">R$ {(item.price * item.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="border-t border-border/40 pt-5 space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground font-medium"><span>Subtotal</span><span>R$ {selectedOrder.subtotal.toFixed(2)}</span></div>
                {selectedOrder.deliveryFee > 0 && <div className="flex justify-between text-muted-foreground font-medium"><span>Taxa de Entrega</span><span>R$ {selectedOrder.deliveryFee.toFixed(2)}</span></div>}
                {selectedOrder.discount > 0 && <div className="flex justify-between text-emerald-600 font-medium"><span>Desconto</span><span>-R$ {selectedOrder.discount.toFixed(2)}</span></div>}
                <div className="flex justify-between font-bold text-base pt-3 border-t border-border/40 text-foreground"><span>Total</span><span>R$ {selectedOrder.total.toFixed(2)}</span></div>
              </div>
            </div>
            {selectedOrder.status !== 'COMPLETED' && (
              <div className="p-5 border-t border-border/40 bg-muted/5">
                <button onClick={() => advanceOrder(selectedOrder.id)} className="w-full bg-primary text-primary-foreground py-3.5 rounded-lg text-sm font-semibold shadow-sm hover:bg-primary/90 transition-all active:scale-[0.98] flex items-center justify-center gap-2">
                  {statusConfig[selectedOrder.status].nextLabel} <ChevronRight size={16} />
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
