"use client";

import { motion } from "framer-motion";
import { Clock, CheckCircle2, ChefHat, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOrders, OrderStatus } from "@/contexts/OrdersContext";

const statusConfig: Record<OrderStatus, { label: string; nextLabel?: string }> = {
  PENDING: { label: "Pendente", nextLabel: "Iniciar Preparo" },
  PREPARING: { label: "Preparando", nextLabel: "Marcar Pronto" },
  READY: { label: "Pronto", nextLabel: "Entregar" },
  OUT_FOR_DELIVERY: { label: "Em Entrega" },
  COMPLETED: { label: "Entregue" },
  CANCELLED: { label: "Cancelado" },
};

export default function KitchenView() {
  const { orders, advanceOrder } = useOrders();
  
  const pendingOrders = orders.filter(o => o.status === 'PENDING');
  const preparingOrders = orders.filter(o => o.status === 'PREPARING');
  const readyOrders = orders.filter(o => o.status === 'READY');

  const renderKitchenCard = (order: typeof orders[0]) => {
    const minutesAgo = Math.floor((Date.now() - order.timestamp) / 60000);
    const isUrgent = minutesAgo > 15;
    const status = statusConfig[order.status];

    return (
      <motion.div
        key={order.id}
        layout
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        className={cn(
          "bg-card border rounded-2xl p-5 shadow-sm",
          isUrgent ? "border-rose-500 shadow-rose-500/20" : "border-border/50"
        )}
      >
        <div className="flex justify-between items-start mb-3">
          <span className="font-black text-xl">#{order.orderNumber}</span>
          <span className={cn("text-xs font-bold flex items-center gap-1", isUrgent ? "text-rose-500" : "text-muted-foreground")}>
            {isUrgent && <AlertCircle size={14} className="animate-pulse" />}
            <Clock size={14} /> {minutesAgo} min
          </span>
        </div>

        <div className="space-y-2 mb-4">
          {order.items.map(item => (
            <div key={item.id} className="flex justify-between text-sm">
              <span><span className="font-black text-primary">{item.quantity}x</span> {item.name}</span>
              {item.notes && <span className="text-amber-500 text-xs">⚠ {item.notes}</span>}
            </div>
          ))}
        </div>

        {order.notes && (
          <div className="bg-amber-500/10 text-amber-600 text-xs font-bold p-2 rounded-lg mb-3">
            📝 {order.notes}
          </div>
        )}

        {status.nextLabel && (
          <button
            onClick={() => advanceOrder(order.id)}
            className={cn(
              "w-full py-3 rounded-xl font-bold text-sm transition-all active:scale-95",
              order.status === 'PENDING' ? "bg-blue-500 text-white hover:bg-blue-600" :
              order.status === 'PREPARING' ? "bg-emerald-500 text-white hover:bg-emerald-600" :
              "bg-primary text-primary-foreground hover:bg-primary/90"
            )}
          >
            {status.nextLabel}
          </button>
        )}
      </motion.div>
    );
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-3 mb-6 shrink-0">
        <div className="p-2 bg-primary/10 rounded-xl"><ChefHat size={24} className="text-primary" /></div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Cozinha (KDS)</h1>
          <p className="text-muted-foreground text-xs">Painel de produção em tempo real</p>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-3 gap-4 overflow-hidden">
        {[
          { label: "🔴 Pendentes", orders: pendingOrders, color: "border-amber-500/30" },
          { label: "🍳 Preparando", orders: preparingOrders, color: "border-blue-500/30" },
          { label: "✅ Prontos", orders: readyOrders, color: "border-emerald-500/30" },
        ].map(col => (
          <div key={col.label} className={cn("flex flex-col rounded-2xl border-2 border-dashed p-3 overflow-hidden", col.color)}>
            <div className="flex items-center justify-between mb-3 shrink-0">
              <h3 className="font-bold text-sm">{col.label}</h3>
              <span className="bg-muted px-2 py-0.5 rounded-full text-xs font-bold">{col.orders.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {col.orders.map(order => renderKitchenCard(order))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
