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
  DELIVERY_APP: { label: "Cardápio Digital", color: "bg-transparent text-blue-600 border-blue-200 dark:text-blue-400 dark:border-blue-900/50", icon: Smartphone },
  DELIVERY_MANUAL: { label: "Delivery Unidade", color: "bg-transparent text-indigo-600 border-indigo-200 dark:text-indigo-400 dark:border-indigo-900/50", icon: MapPin },
  DELIVERY_IFOOD: { label: "iFood", color: "bg-transparent text-red-600 border-red-200 dark:text-red-400 dark:border-red-900/50", icon: Smartphone },
  DELIVERY_WHATSAPP: { label: "WhatsApp", color: "bg-transparent text-emerald-600 border-emerald-200 dark:text-emerald-400 dark:border-emerald-900/50", icon: Smartphone },
  TAKEAWAY: { label: "Retirada", color: "bg-transparent text-amber-600 border-amber-200 dark:text-amber-500 dark:border-amber-900/50", icon: Store },
  QR_CODE: { label: "QR Code", color: "bg-transparent text-purple-600 border-purple-200 dark:text-purple-400 dark:border-purple-900/50", icon: Smartphone },
  TOTEM: { label: "Totem", color: "bg-transparent text-teal-600 border-teal-200 dark:text-teal-400 dark:border-teal-900/50", icon: Store },
};

const statusConfig: Record<OrderStatus, { label: string; nextLabel?: string }> = {
  PENDING: { label: "Novos Pedidos", nextLabel: "Iniciar Preparo" },
  PREPARING: { label: "Em Preparo", nextLabel: "Marcar Pronto" },
  READY: { label: "Prontos / Entrega", nextLabel: "Finalizar" },
  OUT_FOR_DELIVERY: { label: "Saiu para Entrega", nextLabel: "Concluir" },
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
  { status: 'READY', label: 'PRONTOS / ENTREGA', color: 'bg-transparent', border: 'border-border/40' },
];

export default function OrdersView({ navigateTo, globalSearch = "" }: { navigateTo?: (page: any) => void; globalSearch?: string }) {
  const { orders, advanceOrder, triggerPrint, setEditingOrder, focusedOrderId, setFocusedOrderId } = useOrders();
  const [activeFilter, setActiveFilter] = useState('Todos');

  const filteredOrders = useMemo(() => {
    // Esconder pedidos de delivery da tela Meus Pedidos
    let filtered = orders.filter(o => o.origin !== 'DELIVERY_APP' && o.origin !== 'DELIVERY_MANUAL' && o.origin !== 'DELIVERY_IFOOD' && o.origin !== 'DELIVERY_WHATSAPP');
    
    if (activeFilter !== 'Todos') {
      if (activeFilter === 'Salão') filtered = filtered.filter(o => o.origin === 'SALON');
      else if (activeFilter === 'Retirada') filtered = filtered.filter(o => o.origin === 'TAKEAWAY');
      else if (activeFilter === 'QR Code') filtered = filtered.filter(o => o.origin === 'QR_CODE');
    }

    if (globalSearch) {
      const search = globalSearch.toLowerCase();
      filtered = filtered.filter(o => 
        o.orderNumber.toString().includes(search) || 
        o.customerName?.toLowerCase().includes(search) ||
        o.tableNumber?.toLowerCase().includes(search)
      );
    }
    
    return filtered;
  }, [orders, activeFilter, globalSearch]);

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
          {order.tableNumber && <p className="text-[12px] text-muted-foreground font-medium truncate leading-relaxed">{order.tableNumber.toLowerCase().includes('mesa') ? order.tableNumber : `Mesa ${order.tableNumber}`}</p>}
          
          {order.paymentMethod && (
            <div className="pt-1 pb-2">
              <span className="text-[11px] text-foreground font-bold bg-muted/60 border border-border/40 inline-block px-2 py-1 rounded-md shadow-sm">
                Pagamento: {getPaymentLabel(order)}
              </span>
            </div>
          )}
        </div>
        
        <div className="flex justify-between items-center mt-2 relative z-10">
          <p className="text-[12px] text-muted-foreground font-medium">{order.items.length} item(s) <span className="mx-1">•</span> <span className="font-bold text-foreground">R$ {order.total.toFixed(2)}</span></p>
        </div>
        
        <div className="flex justify-between items-center mt-3 pt-3 border-t border-border/30 relative z-10">
          <span className={cn("text-[12px] font-bold flex items-center gap-1.5", isUrgent ? "text-rose-500" : "text-muted-foreground")}>
            <Clock size={14}/> {minutesAgo} min
          </span>
          {order.status !== 'COMPLETED' && (
            <button
              onClick={(e) => { e.stopPropagation(); advanceOrder(order.id); }}
              className="text-primary hover:text-primary-foreground hover:bg-primary px-3 py-1.5 rounded-lg text-[12px] font-bold transition-all active:scale-95 flex items-center gap-1.5 group-hover:shadow-md"
            >
              {status.nextLabel} <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform"/>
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
            {['Todos', 'Salão', 'Retirada', 'QR Code'].map(filter => (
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
                <div className="flex-1 overflow-y-auto space-y-3 scrollbar-hide pr-1">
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
