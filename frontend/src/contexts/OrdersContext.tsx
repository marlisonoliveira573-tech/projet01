"use client";

import { createContext, useContext, useState, ReactNode, useCallback, useRef } from "react";
export type OrderOrigin = 'SALON' | 'DELIVERY_APP' | 'DELIVERY_MANUAL' | 'DELIVERY_IFOOD' | 'DELIVERY_WHATSAPP' | 'TAKEAWAY' | 'QR_CODE' | 'TOTEM';
export type OrderStatus = 'PENDING' | 'PREPARING' | 'READY' | 'OUT_FOR_DELIVERY' | 'COMPLETED' | 'CANCELLED';
export type PaymentMethod = 'PIX' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'CASH' | 'ONLINE_PAID';

interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  notes?: string;
}

export interface Order {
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
  timestamp: number;
  courierId?: string | null;
  courier?: any;
}

export type { OrderItem };

interface OrdersContextType {
  orders: Order[];
  addOrder: (order: Order) => Promise<{ success: boolean; id?: string; error?: string }>;
  advanceOrder: (id: string) => Promise<void>;
  removeOrder: (id: string) => void;
  editOrder: (id: string, updatedData: Partial<Order>) => Promise<{ success: boolean; error?: string }>;
  getOrderById: (id: string) => Order | undefined;
  clearOrders: () => void;
  orderToPrint: Order | null;
  triggerPrint: (order: Order) => void;
  clearPrint: () => void;
  editingOrder: Order | null;
  setEditingOrder: (order: Order | null) => void;
  focusedOrderId: string | null;
  setFocusedOrderId: (id: string | null) => void;
  assignCourier: (orderId: string, courierId: string | null) => Promise<{ success: boolean; error?: string }>;
}

const OrdersContext = createContext<OrdersContextType | undefined>(undefined);

import { getOrders, createOrder as createOrderAction, updateOrderStatus, updateOrderDetails, assignOrderCourier } from "@/app/actions";
import { useEffect } from "react";
import { useSession } from "@/contexts/SessionContext";
import { useSettings } from "@/contexts/SettingsContext";

function parseOrders(data: any[]): Order[] {
  return data.map((d: any) => ({
    ...d,
    status: d.status as OrderStatus,
    origin: d.origin as OrderOrigin,
    paymentMethod: d.paymentMethod as PaymentMethod,
    createdAt: d.createdAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    timestamp: d.createdAt.getTime(),
    items: d.items.map((i: any) => ({ id: i.id, name: i.name, quantity: i.quantity, price: i.price, notes: i.notes }))
  }));
}

const playBeep = () => {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    const playNote = (freq: number, startTime: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.5, startTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    // Ding-Dong (C6 -> E6)
    playNote(1046.50, ctx.currentTime, 0.4); 
    playNote(1318.51, ctx.currentTime + 0.15, 0.6); 
  } catch(e) {
    console.error('Audio beep failed', e);
  }
};

export function OrdersProvider({ children }: { children: ReactNode }) {
  const { user, publicTenantId } = useSession();
  const { settings } = useSettings();
  const tenantId = user?.tenantId || publicTenantId;

  const [orders, setOrders] = useState<Order[]>([]);
  const [orderToPrint, setOrderToPrint] = useState<Order | null>(null);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(null);
  const ordersRef = useRef<Order[]>([]);
  const savingIds = useRef<Set<string>>(new Set());

  const setOrdersSynced = useCallback((updater: Order[] | ((prev: Order[]) => Order[])) => {
    setOrders(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      ordersRef.current = next;
      return next;
    });
  }, []);

  const triggerPrint = useCallback((order: Order) => setOrderToPrint(order), []);
  const clearPrint = useCallback(() => setOrderToPrint(null), []);

  const fetchOrders = useCallback(async () => {
    if (!tenantId || savingIds.current.size > 0) return;
    try {
      const res = await getOrders(tenantId);
      if (res.success && res.data) {
        if (savingIds.current.size > 0) return;
        setOrdersSynced(parseOrders(res.data));
      }
    } catch (e) {
      console.error(e);
    }
  }, [tenantId, setOrdersSynced]);

  useEffect(() => {
    if (!tenantId) return;
    fetchOrders();
    const interval = setInterval(fetchOrders, 3000);
    return () => clearInterval(interval);
  }, [tenantId, fetchOrders]);

  // Escutar novos pedidos vindos do Cardápio Digital (Cliente) via LocalStorage de forma centralizada
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'newOrderFromMenu' && e.newValue) {
        try {
          const newOrder = JSON.parse(e.newValue);
          
          setOrdersSynced(prev => {
            if (prev.some(o => o.id === newOrder.id)) return prev;
            return [newOrder, ...prev];
          });
          
          if (settings.audioAlerts !== false) {
            playBeep();
          }
          
          if (settings.printAutomatically) {
            triggerPrint(newOrder);
          }
          
          localStorage.removeItem('newOrderFromMenu');
        } catch (err) {
          console.error('Erro ao processar novo pedido:', err);
        }
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [settings.audioAlerts, settings.printAutomatically, setOrdersSynced, triggerPrint]);

  const addOrder = useCallback(async (order: Order): Promise<{ success: boolean; id?: string; error?: string }> => {
    if (!tenantId) return { success: false, error: 'Sessão inválida' };
    setOrdersSynced(prev => [order, ...prev]);
    const { id, createdAt, timestamp, items, ...orderData } = order;
    const itemsData = items.map(i => ({ name: i.name, quantity: i.quantity, price: i.price, notes: i.notes }));
    try {
      const res = await createOrderAction(tenantId, { ...orderData, items: itemsData });
      if (!res.success) {
        setOrdersSynced(prev => prev.filter(o => o.id !== order.id));
        return { success: false, error: res.error };
      }
      if (res.data?.id) {
        setOrdersSynced(prev => prev.map(o => o.id === order.id ? { ...o, id: res.data.id } : o));
      }
      return { success: true, id: res.data?.id };
    } catch (e) {
      setOrdersSynced(prev => prev.filter(o => o.id !== order.id));
      return { success: false, error: "Erro ao comunicar com o servidor." };
    }
  }, [tenantId, setOrdersSynced]);

  const editOrder = useCallback(async (id: string, updatedData: Partial<Order>): Promise<{ success: boolean; error?: string }> => {
    if (!tenantId) return { success: false, error: 'Sessão inválida' };
    
    // Preparar payload para a Action
    const { id: _, createdAt, timestamp, items, ...orderData } = updatedData;
    const itemsData = items?.map((i: any) => ({ name: i.name, quantity: i.quantity, price: i.price, notes: i.notes })) || [];
    
    try {
      const res = await updateOrderDetails(tenantId, id, { ...orderData, items: itemsData });
      if (res.success) {
        // Atualiza a UI localmente de forma otimista ou pós-sucesso
        setOrdersSynced(prev => prev.map(o => o.id === id ? { ...o, ...updatedData, items: updatedData.items || o.items } : o));
        return { success: true };
      }
      return { success: false, error: res.error };
    } catch (e: any) {
      return { success: false, error: e.message || "Erro ao atualizar pedido." };
    }
  }, [tenantId, setOrdersSynced]);

  const advanceOrder = useCallback(async (id: string) => {
    if (!tenantId) return;
    savingIds.current.add(id);
    const currentOrder = ordersRef.current.find(o => o.id === id);
    if (!currentOrder) { savingIds.current.delete(id); return; }

    const isDelivery = currentOrder.origin.startsWith('DELIVERY_');
    const nextStatusMap: Record<OrderStatus, OrderStatus> = {
      'PENDING': 'PREPARING',
      'PREPARING': 'READY',
      'READY': isDelivery ? 'OUT_FOR_DELIVERY' : 'COMPLETED',
      'OUT_FOR_DELIVERY': 'COMPLETED',
      'COMPLETED': 'COMPLETED',
      'CANCELLED': 'CANCELLED'
    };

    const oldStatus = currentOrder.status;
    const newStatus = nextStatusMap[oldStatus];
    if (newStatus === oldStatus) { savingIds.current.delete(id); return; }
    try {
      const res = await updateOrderStatus(tenantId, id, newStatus);
      if (res.success) {
        setOrdersSynced(prev => prev.map(o => o.id === id ? { ...o, status: newStatus } : o));
      }
    } catch (e) {
      console.error("Exceção ao avançar pedido:", e);
    } finally {
      savingIds.current.delete(id);
    }
  }, [tenantId, setOrdersSynced]);

  const assignCourier = useCallback(async (orderId: string, courierId: string | null): Promise<{ success: boolean; error?: string }> => {
    if (!tenantId) return { success: false, error: 'Sessão inválida' };
    try {
      const res = await assignOrderCourier(tenantId, orderId, courierId);
      if (res.success && res.data) {
        setOrdersSynced(prev => prev.map(o => o.id === orderId ? { ...o, courierId, courier: res.data.courier } : o));
        return { success: true };
      }
      return { success: false, error: (res as any).error || 'Erro desconhecido' };
    } catch (e: any) {
      console.error("Exceção ao atribuir entregador:", e);
      return { success: false, error: e.message || 'Erro ao atribuir entregador.' };
    }
  }, [tenantId, setOrdersSynced]);

  const removeOrder = useCallback((id: string) => {
    setOrdersSynced(prev => prev.filter(o => o.id !== id));
  }, [setOrdersSynced]);

  const getOrderById = useCallback((id: string) => orders.find(o => o.id === id), [orders]);
  const clearOrders = useCallback(() => setOrdersSynced([]), [setOrdersSynced]);

  return (
    <OrdersContext.Provider value={{ orders, addOrder, advanceOrder, removeOrder, editOrder, getOrderById, clearOrders, orderToPrint, triggerPrint, clearPrint, editingOrder, setEditingOrder, focusedOrderId, setFocusedOrderId, assignCourier }}>
      {children}
    </OrdersContext.Provider>
  );
}

export function useOrders() {
  const ctx = useContext(OrdersContext);
  if (!ctx) throw new Error("useOrders must be used within OrdersProvider");
  return ctx;
}
