"use client";

import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Store, Smartphone, Utensils, MapPin, 
  CreditCard, Banknote, Clock, User, MessageSquare, 
  X, Phone, FileText, CheckCircle2,
  AlertCircle
} from "lucide-react";
import { cn } from "@/lib/utils";

// Types
type OrderOrigin = 'SALON' | 'DELIVERY_IFOOD' | 'DELIVERY_APP' | 'TAKEAWAY' | 'QR_CODE';
type OrderStatus = 'PENDING' | 'PREPARING' | 'READY' | 'DISPATCHED' | 'DELIVERED';
type PaymentMethod = 'PIX' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'CASH' | 'ONLINE_PAID';

interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  notes?: string;
}

interface Order {
  id: string;
  orderNumber: number;
  status: OrderStatus;
  origin: OrderOrigin;
  customerName?: string;
  phone?: string;
  address?: string;
  paymentMethod?: PaymentMethod;
  notes?: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  tableNumber?: string;
  attendantName?: string;
  items: OrderItem[];
  createdAt: string;
  timestamp: number; // to calculate delay
}

// Initial Mock Data
const initialOrders: Order[] = [
  {
    id: "ord-1",
    orderNumber: 1042,
    status: 'PENDING',
    origin: 'DELIVERY_IFOOD',
    customerName: "Carlos Pereira",
    phone: "(11) 98765-4321",
    address: "Rua das Flores, 123 - Apto 42",
    paymentMethod: 'ONLINE_PAID',
    notes: "Tocar o interfone e deixar na portaria.",
    subtotal: 73.40,
    deliveryFee: 5.00,
    discount: 0,
    total: 78.40,
    attendantName: "Integração",
    createdAt: "19:42",
    timestamp: Date.now() - 1000 * 60 * 30, // 30 mins ago (Delayed)
    items: [
      { id: "i1", name: "Smash Burger Duplo", quantity: 2, price: 34.90, notes: "Sem cebola" },
      { id: "i2", name: "Refrigerante Lata", quantity: 1, price: 3.60 }
    ]
  },
  {
    id: "ord-4",
    orderNumber: 1045,
    status: 'PENDING',
    origin: 'DELIVERY_APP',
    customerName: "Julia Santos",
    address: "Av Paulista, 1000 - Bela Vista",
    paymentMethod: 'PIX',
    subtotal: 45.00,
    deliveryFee: 8.00,
    discount: 0,
    total: 53.00,
    attendantName: "App",
    createdAt: "19:51",
    timestamp: Date.now() - 1000 * 60 * 5,
    items: [
      { id: "i6", name: "Combo X-Salada", quantity: 1, price: 45.00 }
    ]
  },
  {
    id: "ord-2",
    orderNumber: 1043,
    status: 'PREPARING',
    origin: 'SALON',
    customerName: "Mesa 12",
    tableNumber: "12",
    paymentMethod: 'CREDIT_CARD',
    subtotal: 120.00,
    deliveryFee: 0,
    discount: 0,
    total: 120.00,
    attendantName: "João (Garçom)",
    createdAt: "19:50",
    timestamp: Date.now() - 1000 * 60 * 15,
    items: [
      { id: "i3", name: "Pizza Calabresa Grande", quantity: 1, price: 65.00 },
      { id: "i4", name: "Pizza Marguerita", quantity: 1, price: 55.00 }
    ]
  },
  {
    id: "ord-3",
    orderNumber: 1044,
    status: 'READY',
    origin: 'TAKEAWAY',
    customerName: "Ana Souza",
    phone: "(11) 91234-5678",
    paymentMethod: 'PIX',
    subtotal: 45.00,
    deliveryFee: 0,
    discount: 5.00,
    total: 40.00,
    attendantName: "Maria Atendente",
    createdAt: "19:55",
    timestamp: Date.now() - 1000 * 60 * 20,
    items: [
      { id: "i5", name: "Porção Fritas c/ Cheddar", quantity: 1, price: 45.00 }
    ]
  },
  {
    id: "ord-5",
    orderNumber: 1040,
    status: 'DISPATCHED',
    origin: 'DELIVERY_IFOOD',
    customerName: "Roberto Alves",
    address: "Rua Augusta, 456",
    paymentMethod: 'ONLINE_PAID',
    subtotal: 80.00,
    deliveryFee: 5.00,
    discount: 0,
    total: 85.00,
    attendantName: "Entregador Pedro",
    createdAt: "19:20",
    timestamp: Date.now() - 1000 * 60 * 45,
    items: [
      { id: "i7", name: "Pizza 4 Queijos (G)", quantity: 1, price: 80.00 }
    ]
  }
];

// Configs
const columnsConfig: { id: OrderStatus | 'READY_DISPATCHED'; title: string; statuses: OrderStatus[]; color: string }[] = [
  { id: 'PENDING', title: 'Recebido', statuses: ['PENDING'], color: 'border-amber-500/50 bg-amber-500/5' },
  { id: 'PREPARING', title: 'Em Preparo', statuses: ['PREPARING'], color: 'border-blue-500/50 bg-blue-500/5' },
  { id: 'READY', title: 'Pronto', statuses: ['READY'], color: 'border-emerald-500/50 bg-emerald-500/5' },
  { id: 'DISPATCHED', title: 'Saiu para Entrega', statuses: ['DISPATCHED'], color: 'border-purple-500/50 bg-purple-500/5' },
];

const getNextStatus = (current: OrderStatus): OrderStatus | null => {
  if (current === 'PENDING') return 'PREPARING';
  if (current === 'PREPARING') return 'READY';
  if (current === 'READY') return 'DISPATCHED';
  if (current === 'DISPATCHED') return 'DELIVERED';
  return null;
};

// Mappings
const originIcons: Record<OrderOrigin, any> = {
  SALON: Utensils, DELIVERY_IFOOD: Store, DELIVERY_APP: Smartphone, TAKEAWAY: Store, QR_CODE: Smartphone,
};
const originColors: Record<OrderOrigin, string> = {
  SALON: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  DELIVERY_IFOOD: "bg-red-500/10 text-red-500 border-red-500/20",
  DELIVERY_APP: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
  TAKEAWAY: "bg-amber-500/10 text-amber-500 border-amber-500/20",
  QR_CODE: "bg-purple-500/10 text-purple-500 border-purple-500/20",
};
const originLabels: Record<OrderOrigin, string> = {
  SALON: "Salão", DELIVERY_IFOOD: "iFood", DELIVERY_APP: "App", TAKEAWAY: "Retirada", QR_CODE: "QR Code",
};
const paymentLabels: Record<PaymentMethod, string> = {
  PIX: "PIX", CREDIT_CARD: "Cartão de Crédito", DEBIT_CARD: "Cartão de Débito", CASH: "Dinheiro", ONLINE_PAID: "Pago Online",
};

export default function OmnichannelOrders() {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState('Todos');
  const [draggedOrderId, setDraggedOrderId] = useState<string | null>(null);

  // Auto-refresh counters
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const int = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(int);
  }, []);

  const selectedOrder = useMemo(() => orders.find(o => o.id === selectedOrderId) || null, [orders, selectedOrderId]);

  const [isSimulating, setIsSimulating] = useState(false);



  // Simular recebimento de Pedido (Delivery Próprio)
  const handleSimulateWebhook = async () => {
    setIsSimulating(true);
    
    const newOrderPayload = {
      id: `delivery-${Math.random().toString(36).substr(2, 6)}`,
      orderNumber: 3000 + Math.floor(Math.random() * 900),
      status: 'PENDING' as OrderStatus,
      origin: 'DELIVERY_APP' as OrderOrigin,
      customerName: "Cliente App Próprio (Novo)",
      address: "Rua do Cliente, 123 - Centro",
      paymentMethod: 'ONLINE_PAID' as PaymentMethod,
      subtotal: 55.00,
      deliveryFee: 7.00,
      discount: 0,
      total: 62.00,
      attendantName: "Cardápio Digital Automático",
      createdAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute:'2-digit' }),
      timestamp: Date.now(),
      items: [
        { id: Math.random().toString(), name: "Combo Família Burger", quantity: 1, price: 55.00 }
      ]
    };

    try {
      // Bate na API local de Webhook que criamos
      await fetch('/api/webhooks/ifood', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOrderPayload)
      });
      
      // Simula a recepção instantânea via WebSocket inserindo no estado
      setOrders(prev => [newOrderPayload, ...prev]);
    } catch(err) {
      console.error(err);
    } finally {
      setIsSimulating(false);
    }
  };

  // Actions
  const handleAdvanceOrder = (id: string) => {
    setOrders(prev => {
      return prev.map(o => {
        if (o.id === id) {
          const nextStatusMap: Record<OrderStatus, OrderStatus> = {
            'PENDING': 'PREPARING',
            'PREPARING': 'READY',
            'READY': 'DISPATCHED',
            'DISPATCHED': 'DELIVERED',
            'DELIVERED': 'DELIVERED'
          };
          const newStatus = nextStatusMap[o.status];
          
          // Magia do Tempo Real: Avisa o celular do cliente que o status mudou!
          localStorage.setItem('orderStatusUpdated', JSON.stringify({ id, status: newStatus, timestamp: Date.now() }));
          
          return { ...o, status: newStatus };
        }
        return o;
      });
    });
  };

  const handleFinishOrder = (id: string) => {
    // Entregue / Finalizado (Remove do board principal)
    setOrders(prev => prev.filter(o => o.id !== id));
    if (selectedOrderId === id) setSelectedOrderId(null);
  };

  // Drag and Drop native handlers
  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedOrderId(id);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e: React.DragEvent, targetStatus: OrderStatus) => {
    e.preventDefault();
    if (!draggedOrderId) return;
    setOrders(prev => prev.map(o => o.id === draggedOrderId ? { ...o, status: targetStatus } : o));
    setDraggedOrderId(null);
  };

  const renderCard = (order: Order) => {
    const Icon = originIcons[order.origin];
    const isLate = (now - order.timestamp) > 1000 * 60 * 25; // 25 mins late
    const isSelected = selectedOrderId === order.id;

    return (
      <motion.div
        key={order.id}
        layoutId={`card-${order.id}`}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ type: "spring", stiffness: 400, damping: 25 }}
        draggable
        onDragStart={(e: any) => handleDragStart(e, order.id)}
        onDragEnd={() => setDraggedOrderId(null)}
        onClick={() => setSelectedOrderId(order.id)}
        className={cn(
          "w-full text-left p-3 rounded-xl border transition-all flex flex-col gap-2 cursor-pointer shadow-sm relative overflow-hidden",
          isSelected ? "bg-primary/5 border-primary/50 ring-1 ring-primary/50" : "glass-card hover:bg-muted/40 border-border/60",
          isLate && !isSelected && "border-rose-500/50 bg-rose-500/5",
          draggedOrderId === order.id && "opacity-50 scale-95"
        )}
      >
        {isLate && <div className="absolute top-0 left-0 w-1 h-full bg-rose-500" />}
        
        <div className="flex justify-between items-start pl-1">
          <div className="flex items-center gap-2">
            <span className="font-bold text-base">#{order.orderNumber}</span>
            {isLate && <AlertCircle size={14} className="text-rose-500 animate-pulse" />}
          </div>
          <div className={cn("px-2 py-0.5 rounded text-[10px] uppercase font-bold flex items-center gap-1 border", originColors[order.origin])}>
            <Icon size={10} />
            {originLabels[order.origin]}
          </div>
        </div>
        
        <div className="pl-1">
          <p className="font-semibold text-sm truncate">{order.customerName}</p>
          <div className="flex justify-between items-end mt-1">
            <p className="text-xs text-muted-foreground truncate flex-1 pr-2">
              {order.items.length} itens • R$ {order.total.toFixed(2)}
            </p>
            <span className="text-xs font-medium text-muted-foreground flex items-center gap-1 shrink-0 bg-muted/50 px-1.5 py-0.5 rounded">
              <Clock size={10} />
              {Math.floor((now - order.timestamp) / 60000)} min
            </span>
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header & Filters */}
      <div className="flex items-center justify-between mb-4 shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Gestor de Pedidos</h1>
          <p className="text-muted-foreground text-xs mt-0.5">Operação Omnichannel em Tempo Real</p>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide shrink-0 items-center">
          <button 
            onClick={handleSimulateWebhook}
            disabled={isSimulating}
            className="bg-rose-500 text-white px-4 py-1.5 rounded-full text-xs font-bold hover:bg-rose-600 transition-all flex items-center gap-1.5 shadow-lg shadow-rose-500/25 active:scale-95 disabled:opacity-50 mr-2"
          >
            {isSimulating ? <Clock size={14} className="animate-spin" /> : <Smartphone size={14} />}
            Simular Pedido do App
          </button>
          {['Todos', 'Salão', 'Delivery', 'Retirada'].map(filter => (
            <button 
              key={filter} 
              onClick={() => setActiveFilter(filter)}
              className={cn(
                "glass-card px-4 py-1.5 rounded-full text-xs font-bold hover:bg-muted transition-colors whitespace-nowrap border border-border/50 shadow-sm",
                activeFilter === filter && "bg-primary text-primary-foreground border-primary shadow-primary/20"
              )}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 flex gap-4 min-h-0 relative">
        {/* Kanban Board */}
        <div className="flex-1 flex gap-4 overflow-x-auto pb-2 min-h-0 snap-x">
          {columnsConfig.map(col => {
            const colOrders = orders.filter(o => col.statuses.includes(o.status));
            return (
              <div 
                key={col.id} 
                className={cn(
                  "w-[280px] xl:w-[320px] flex-shrink-0 flex flex-col h-full rounded-2xl border transition-colors snap-center",
                  col.color
                )}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, col.statuses[0])} // Drop into the first status of the column
              >
                <div className="p-3 mb-1 flex items-center justify-between border-b border-border/50 bg-background/50 backdrop-blur-sm rounded-t-2xl">
                  <span className="font-bold text-sm tracking-tight">{col.title}</span>
                  <motion.span 
                    key={colOrders.length}
                    initial={{ scale: 1.5, color: 'var(--color-primary)' }}
                    animate={{ scale: 1, color: 'inherit' }}
                    className="bg-background px-2 py-0.5 rounded-md text-xs border shadow-sm font-bold"
                  >
                    {colOrders.length}
                  </motion.span>
                </div>
                
                <div className="flex-1 overflow-y-auto space-y-2 px-2 pb-2 pt-1">
                  <AnimatePresence mode="popLayout">
                    {colOrders.map(order => renderCard(order))}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </div>

        {/* Panel - Selected Order Detail */}
        <AnimatePresence>
          {selectedOrder && (
            <motion.div 
              key="detail-panel"
              initial={{ opacity: 0, x: 20, width: 0 }}
              animate={{ opacity: 1, x: 0, width: 420 }}
              exit={{ opacity: 0, x: 20, width: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="shrink-0 h-full glass-card rounded-2xl border border-border/50 shadow-2xl flex flex-col overflow-hidden z-20 absolute right-0 md:relative bg-background md:bg-transparent"
            >
              <div className="w-[420px] flex flex-col h-full">
                <div className="p-4 border-b border-border/50 bg-muted/20 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-3">
                    <h2 className="text-xl font-bold">#{selectedOrder.orderNumber}</h2>
                    <div className={cn("px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 border uppercase", originColors[selectedOrder.origin])}>
                      {originLabels[selectedOrder.origin]}
                    </div>
                  </div>
                  <button 
                    onClick={() => setSelectedOrderId(null)}
                    className="p-1.5 bg-background hover:bg-muted border rounded-full transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
                  {/* Status & Time */}
                  <div className="flex gap-2">
                    <div className="flex-1 bg-card border rounded-xl p-3 flex flex-col justify-center items-center shadow-sm">
                      <Clock size={16} className="text-muted-foreground mb-1" />
                      <span className="font-bold text-lg">{Math.floor((now - selectedOrder.timestamp) / 60000)} min</span>
                      <span className="text-[10px] text-muted-foreground uppercase">Tempo Total</span>
                    </div>
                    <div className="flex-[2] bg-card border rounded-xl p-3 flex flex-col justify-center items-center shadow-sm">
                      <span className="text-[10px] text-muted-foreground uppercase mb-1">Status Atual</span>
                      <span className={cn(
                        "font-bold text-sm px-2 py-0.5 rounded bg-muted/50",
                        selectedOrder.status === 'PENDING' ? "text-amber-500" :
                        selectedOrder.status === 'PREPARING' ? "text-blue-500" :
                        selectedOrder.status === 'READY' ? "text-emerald-500" : "text-purple-500"
                      )}>
                        {columnsConfig.find(c => c.statuses.includes(selectedOrder.status))?.title}
                      </span>
                    </div>
                  </div>

                  {/* Customer / Address */}
                  <div className="bg-card border rounded-xl p-3 shadow-sm space-y-2">
                    <div className="flex items-start gap-2">
                      <User size={16} className="text-muted-foreground shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="font-bold">{selectedOrder.customerName}</p>
                        {selectedOrder.phone && <p className="text-xs text-muted-foreground mt-0.5">{selectedOrder.phone}</p>}
                      </div>
                    </div>
                    <div className="border-t border-border/50 pt-2 flex items-start gap-2">
                      <MapPin size={16} className="text-muted-foreground shrink-0 mt-0.5" />
                      <div className="flex-1">
                        {selectedOrder.address ? (
                          <p className="text-xs font-medium leading-relaxed">{selectedOrder.address}</p>
                        ) : selectedOrder.tableNumber ? (
                          <p className="font-bold text-primary">{selectedOrder.tableNumber?.toLowerCase().includes('mesa') ? selectedOrder.tableNumber : `Mesa ${selectedOrder.tableNumber}`}</p>
                        ) : (
                          <p className="text-xs font-medium">Retirada no Balcão</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Notes */}
                  {selectedOrder.notes && (
                    <div className="bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 rounded-xl p-3 flex gap-2 shadow-sm">
                      <MessageSquare size={16} className="shrink-0 mt-0.5" />
                      <p className="text-xs font-bold leading-relaxed">{selectedOrder.notes}</p>
                    </div>
                  )}

                  {/* Items */}
                  <div className="border rounded-xl overflow-hidden shadow-sm bg-card divide-y divide-border/50">
                    <div className="px-3 py-2 bg-muted/30 text-xs font-bold uppercase text-muted-foreground flex items-center gap-1">
                      <FileText size={12} /> Produtos ({selectedOrder.items.length})
                    </div>
                    {selectedOrder.items.map(item => (
                      <div key={item.id} className="p-3 flex justify-between items-start gap-3">
                        <div className="font-bold text-xs text-primary bg-primary/10 px-1.5 py-0.5 rounded shrink-0">
                          {item.quantity}x
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm truncate">{item.name}</p>
                          {item.notes && <p className="text-[10px] text-rose-500 italic mt-0.5 font-bold bg-rose-500/10 px-1.5 py-0.5 rounded inline-block">{item.notes}</p>}
                        </div>
                        <p className="font-semibold text-xs whitespace-nowrap">R$ {(item.price * item.quantity).toFixed(2)}</p>
                      </div>
                    ))}
                  </div>

                  {/* Finances */}
                  <div className="bg-card border rounded-xl p-4 space-y-2 shadow-sm">
                    <div className="flex justify-between text-xs text-muted-foreground font-medium">
                      <span>Subtotal</span><span>R$ {selectedOrder.subtotal.toFixed(2)}</span>
                    </div>
                    {selectedOrder.deliveryFee > 0 && (
                      <div className="flex justify-between text-xs text-muted-foreground font-medium">
                        <span>Taxa de Entrega</span><span>+ R$ {selectedOrder.deliveryFee.toFixed(2)}</span>
                      </div>
                    )}
                    {selectedOrder.discount > 0 && (
                      <div className="flex justify-between text-xs text-emerald-500 font-medium">
                        <span>Descontos</span><span>- R$ {selectedOrder.discount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="pt-2 mt-2 border-t flex justify-between items-center">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold bg-muted px-2 py-1 rounded uppercase text-muted-foreground">
                        <CreditCard size={12} />
                        {selectedOrder.paymentMethod ? paymentLabels[selectedOrder.paymentMethod] : 'A Pagar'}
                      </div>
                      <span className="text-xl font-black text-primary">R$ {selectedOrder.total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="p-4 border-t border-border/50 bg-background/80 backdrop-blur-sm grid grid-cols-2 gap-2 shrink-0">
                  <button className="py-2.5 px-3 rounded-xl border bg-card hover:bg-muted font-bold text-xs transition-colors shadow-sm">
                    Imprimir Comanda
                  </button>
                  {selectedOrder.status !== 'DISPATCHED' && selectedOrder.status !== 'DELIVERED' ? (
                    <button 
                      onClick={() => handleAdvanceOrder(selectedOrder.id)}
                      className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs shadow-lg shadow-primary/25 transition-all"
                    >
                      <CheckCircle2 size={16} />
                      Avançar Status
                    </button>
                  ) : (
                    <button 
                      onClick={() => handleFinishOrder(selectedOrder.id)}
                      className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-500 text-white hover:bg-emerald-600 font-bold text-xs shadow-lg shadow-emerald-500/25 transition-all"
                    >
                      <CheckCircle2 size={16} />
                      Finalizar Pedido
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
