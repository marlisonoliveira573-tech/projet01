"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Clock, CheckCircle2, Play, AlertCircle } from "lucide-react";

interface Order {
  id: string;
  orderNumber: string;
  time: string;
  items: { name: string; qty: number; notes?: string }[];
  status: 'pending' | 'preparing' | 'ready';
  isUrgent?: boolean;
}

const mockOrders: Order[] = [
  {
    id: "1",
    orderNumber: "#1042",
    time: "10 min",
    status: "pending",
    items: [
      { name: "Smash Burger Duplo", qty: 2, notes: "Sem cebola" },
      { name: "Coca-Cola 2L", qty: 1 }
    ],
    isUrgent: true
  },
  {
    id: "2",
    orderNumber: "#1043",
    time: "5 min",
    status: "pending",
    items: [
      { name: "Pizza Calabresa Grande", qty: 1 }
    ]
  },
  {
    id: "3",
    orderNumber: "#1041",
    time: "15 min",
    status: "preparing",
    items: [
      { name: "X-Bacon Artesanal", qty: 1 },
      { name: "Batata Frita Média", qty: 1 }
    ]
  }
];

export default function KDS() {
  const [orders, setOrders] = useState<Order[]>(mockOrders);

  const moveOrder = (id: string, newStatus: Order['status']) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status: newStatus } : o));
  };

  const columns = [
    { id: 'pending', title: 'Pendentes', color: 'border-amber-500/50', bg: 'bg-amber-500/5', headerColor: 'text-amber-500' },
    { id: 'preparing', title: 'Em Preparo', color: 'border-blue-500/50', bg: 'bg-blue-500/5', headerColor: 'text-blue-500' },
    { id: 'ready', title: 'Prontos (Expedição)', color: 'border-emerald-500/50', bg: 'bg-emerald-500/5', headerColor: 'text-emerald-500' },
  ];

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-6 shrink-0">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">KDS (Kitchen Display System)</h1>
          <p className="text-muted-foreground mt-1">Gestão visual da produção na cozinha em tempo real.</p>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-0">
        {columns.map(col => (
          <div key={col.id} className={`glass-card rounded-2xl flex flex-col border ${col.color} overflow-hidden`}>
            <div className={`p-4 border-b ${col.color} ${col.bg} font-bold flex justify-between items-center`}>
              <span className={col.headerColor}>{col.title}</span>
              <span className="bg-card px-2 py-0.5 rounded-full text-xs border border-border">
                {orders.filter(o => o.status === col.id).length}
              </span>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {orders.filter(o => o.status === col.id).map(order => (
                <motion.div 
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  key={order.id} 
                  className={`bg-card border rounded-xl p-4 shadow-sm relative overflow-hidden ${order.isUrgent ? 'border-rose-500/50' : 'border-border'}`}
                >
                  {order.isUrgent && <div className="absolute top-0 left-0 w-full h-1 bg-rose-500" />}
                  
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="font-bold text-lg">{order.orderNumber}</h3>
                    <div className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md ${order.isUrgent ? 'bg-rose-500/10 text-rose-500' : 'bg-muted text-muted-foreground'}`}>
                      <Clock size={12} />
                      {order.time}
                    </div>
                  </div>

                  <ul className="space-y-2 mb-4">
                    {order.items.map((item, i) => (
                      <li key={i} className="text-sm">
                        <span className="font-bold mr-2">{item.qty}x</span>
                        {item.name}
                        {item.notes && <p className="text-xs text-rose-400 mt-0.5 ml-6 italic">{item.notes}</p>}
                      </li>
                    ))}
                  </ul>

                  <div className="flex gap-2 mt-auto">
                    {col.id === 'pending' && (
                      <button 
                        onClick={() => moveOrder(order.id, 'preparing')}
                        className="flex-1 py-2 bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 rounded-lg flex items-center justify-center gap-2 font-medium text-sm transition-colors"
                      >
                        <Play size={16} /> Preparar
                      </button>
                    )}
                    {col.id === 'preparing' && (
                      <button 
                        onClick={() => moveOrder(order.id, 'ready')}
                        className="flex-1 py-2 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 rounded-lg flex items-center justify-center gap-2 font-medium text-sm transition-colors"
                      >
                        <CheckCircle2 size={16} /> Pronto
                      </button>
                    )}
                    {col.id === 'ready' && (
                      <button 
                        onClick={() => setOrders(prev => prev.filter(o => o.id !== order.id))}
                        className="flex-1 py-2 bg-muted hover:bg-muted/80 rounded-lg flex items-center justify-center gap-2 font-medium text-sm transition-colors"
                      >
                        Despachar
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
