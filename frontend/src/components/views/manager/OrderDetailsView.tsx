"use client";

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Printer, ArrowLeft, List, Plus, MapPin, 
  CreditCard, Settings, CheckCircle2, DollarSign, 
  Trash2, AlertCircle, ChevronDown, MessageCircle, X
} from 'lucide-react';
import { useOrders } from '@/contexts/OrdersContext';
import { useSession } from '@/contexts/SessionContext';
import { cn } from '@/lib/utils';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { cancelOrderWithRefund } from '@/app/financeActions';

interface OrderDetailsViewProps {
  navigateTo: (page: any, params?: any) => void;
  tableNumber: string | null;
}

export default function OrderDetailsView({ navigateTo, tableNumber }: OrderDetailsViewProps) {
  const { user } = useSession();
  const { orders, editOrder } = useOrders();
  const [showConfirm, setShowConfirm] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [isPaymentDropdownOpen, setIsPaymentDropdownOpen] = useState(false);
  
  // States for cancellation flow
  const [cancelReason, setCancelReason] = useState("");
  const [refundMethod, setRefundMethod] = useState("MANUAL_REFUND");
  const [isCanceling, setIsCanceling] = useState(false);

  // Find the most recent active order for this table
  const activeOrder = useMemo(() => {
    if (!tableNumber) return null;
    const tableOrders = orders.filter(o => 
      o.tableNumber === tableNumber && 
      o.status !== 'COMPLETED' && 
      (o.status as string) !== 'CANCELLED'
    );
    // Sort by most recent
    tableOrders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return tableOrders[0] || null;
  }, [orders, tableNumber]);

  if (!tableNumber) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-background text-muted-foreground">
        <AlertCircle size={48} className="mb-4 opacity-50" />
        <h2 className="text-xl font-bold">Nenhuma mesa selecionada</h2>
        <button onClick={() => navigateTo('TABLES')} className="mt-4 px-6 py-2 bg-primary text-primary-foreground rounded-lg font-bold">Voltar para Mesas</button>
      </div>
    );
  }

  if (!activeOrder) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-background text-muted-foreground">
        <div className="bg-card p-8 rounded-2xl border border-border/50 text-center shadow-sm max-w-md w-full mx-4">
          <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
            <List size={24} className="text-muted-foreground" />
          </div>
          <h2 className="text-xl font-black text-foreground mb-2">{tableNumber?.toLowerCase().includes('mesa') ? tableNumber : `Mesa ${tableNumber}`} Livre</h2>
          <p className="text-sm mb-6">Não há pedidos ativos nesta mesa no momento.</p>
          <div className="flex gap-3 justify-center">
            <button onClick={() => navigateTo('TABLES')} className="px-5 py-2.5 bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80 rounded-xl font-bold text-sm transition-colors">Voltar</button>
            <button onClick={() => navigateTo('SALON', { tableNumber })} className="px-5 py-2.5 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl font-bold text-sm transition-colors">Abrir Mesa</button>
          </div>
        </div>
      </div>
    );
  }

  const handlePrint = () => {
    window.print();
  };

  const handleFinalize = async () => {
    setShowConfirm(true);
  };

  const confirmFinalize = async () => {
    setShowConfirm(false);
    await editOrder(activeOrder.id, { status: 'COMPLETED' });
    navigateTo('TABLES');
  };

  const handleCancel = () => {
    setShowCancelConfirm(true);
    setCancelReason("");
    setRefundMethod("MANUAL_REFUND");
  };

  const confirmCancelWithRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.tenantId || !activeOrder) return;
    
    setIsCanceling(true);
    
    // Attempt the backend cancellation and refund
    const res = await cancelOrderWithRefund(
      user.tenantId,
      activeOrder.id,
      cancelReason,
      refundMethod,
      user.name || "Sistema"
    );
    
    setIsCanceling(false);
    
    if (res.success) {
      setShowCancelConfirm(false);
      // Let context know it's cancelled to remove from current view
      await editOrder(activeOrder.id, { status: 'CANCELLED' });
      navigateTo('TABLES');
    } else {
      alert("Erro ao cancelar: " + res.error);
    }
  };

  const formatPaymentMethod = (method: string | undefined | null) => {
    if (!method) return "NÃO INFORMADO";
    const map: any = {
      'CREDIT': 'Cartão de Crédito',
      'DEBIT': 'Cartão de Débito',
      'PIX': 'Pix (Maquininha)',
      'CASH': 'Dinheiro',
      'ONLINE_PAID': 'Pago Online'
    };
    return map[method] || method;
  };

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case 'PENDING': return { label: 'Pendente', color: 'bg-amber-500/10 text-amber-600 border-amber-500/20' };
      case 'PREPARING': return { label: 'Em Preparo', color: 'bg-blue-500/10 text-blue-600 border-blue-500/20' };
      case 'READY': return { label: 'Pronto', color: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' };
      default: return { label: status, color: 'bg-muted text-muted-foreground border-border' };
    }
  };

  const statusDisplay = getStatusDisplay(activeOrder.status);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }} className="h-full flex flex-col bg-muted/10 overflow-hidden">
      {/* HEADER */}
      <header className="flex items-center justify-between px-8 py-5 bg-card border-b border-border shadow-sm shrink-0">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black tracking-tight text-foreground">Pedido #{activeOrder.orderNumber}</h1>
            <span className={cn("px-3 py-1 text-[10px] font-black uppercase tracking-wider rounded-full border", statusDisplay.color)}>
              {statusDisplay.label}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleCancel} className="px-4 py-2 bg-card border border-rose-500/30 text-rose-500 rounded-xl font-bold text-sm hover:bg-rose-500/10 transition-all flex items-center justify-center gap-2 shadow-sm">
            <Trash2 size={16} /> Cancelar / Estornar
          </button>
          <button onClick={() => navigateTo('TABLES')} className="px-4 py-2 bg-card border border-border/80 text-muted-foreground rounded-xl font-bold text-sm hover:bg-muted hover:text-foreground transition-all flex items-center justify-center gap-2 shadow-sm">
            <ArrowLeft size={16} /> Voltar
          </button>
        </div>
      </header>

      {/* CONTENT */}
      <div className="flex-1 overflow-hidden p-6">
        <div className="h-full w-full max-w-[1400px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* LEFT COLUMN: ITEMS (Span 8) */}
          <div className="lg:col-span-8 h-full min-h-0 flex flex-col">
            <div className="bg-card rounded-2xl border border-border/60 shadow-sm flex flex-col h-full overflow-hidden">
              {/* Card Header */}
              <div className="px-6 py-4 border-b border-border/50 flex items-center justify-between bg-muted/5">
                <div className="flex items-center gap-2.5 text-primary font-black uppercase tracking-wide text-sm">
                  <List size={18} /> Itens do Pedido
                </div>
                <button onClick={() => navigateTo('SALON', { tableNumber })} className="px-4 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-lg flex items-center gap-2 text-xs transition-colors">
                  <Plus size={14} /> Adicionar
                </button>
              </div>
              
              {/* Items Table */}
              <div className="flex-1 overflow-y-auto min-h-0 relative">
                <table className="w-full text-sm">
                  <thead className="bg-muted/30 text-muted-foreground text-[10px] font-black uppercase tracking-wider sticky top-0 z-10">
                    <tr>
                      <th className="px-6 py-3 text-left w-20">Qtd</th>
                      <th className="px-6 py-3 text-left">Item</th>
                      <th className="px-6 py-3 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {activeOrder.items.map((item: any) => (
                      <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-6 py-4 font-black text-muted-foreground">{item.quantity}x</td>
                        <td className="px-6 py-4 font-bold text-foreground">
                          {item.productName || item.name}
                          {item.notes && <p className="text-xs text-muted-foreground font-medium mt-1 uppercase">Obs: {item.notes}</p>}
                        </td>
                        <td className="px-6 py-4 text-right font-bold text-foreground">R$ {(item.price * item.quantity).toFixed(2)}</td>
                      </tr>
                    ))}
                    {activeOrder.items.length === 0 && (
                      <tr>
                        <td colSpan={3} className="px-6 py-12 text-center text-muted-foreground font-medium">Nenhum item lançado neste pedido.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Totals Footer */}
              <div className="shrink-0 px-6 py-5 border-t border-border/60 bg-muted/10 flex flex-col gap-3">
                {activeOrder.deliveryFee > 0 && (
                  <div className="flex items-center justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    <span>Taxa</span>
                    <span>R$ {activeOrder.deliveryFee.toFixed(2)}</span>
                  </div>
                )}
                {activeOrder.discount > 0 && (
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-600 uppercase tracking-wider">
                    <span>Desconto</span>
                    <span>- R$ {activeOrder.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-xl font-black mt-2 pt-3 border-t border-border/40 text-foreground">
                  <span className="tracking-tight">TOTAL FINAL</span>
                  <span className="text-primary">R$ {activeOrder.total.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: INFO & ACTIONS (Span 4) */}
          <div className="lg:col-span-4 h-full min-h-0 flex flex-col">
            <div className="bg-card rounded-2xl border border-border/60 shadow-sm flex flex-col h-full overflow-hidden">
              {/* Content */}
              <div className="p-6 flex-1 flex flex-col gap-6 overflow-y-auto">
                {activeOrder.notes && (
                  <div className="space-y-3">
                    <label className="text-[11px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                      <MessageCircle size={14} /> Observações do Pedido
                    </label>
                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4">
                      <p className="text-sm font-medium text-amber-600">{activeOrder.notes}</p>
                    </div>
                  </div>
                )}
                
                <div className="space-y-3">
                  <label className="text-[11px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                    <CreditCard size={14} /> Forma de Pagamento
                  </label>
                  <div className="relative">
                    <button 
                      onClick={() => setIsPaymentDropdownOpen(!isPaymentDropdownOpen)}
                      className="w-full bg-background border border-border/60 rounded-xl px-4 py-3.5 text-sm font-bold flex items-center justify-between hover:border-primary/50 transition-colors focus:outline-none focus:ring-1 focus:ring-primary shadow-sm"
                    >
                      <span className={!activeOrder.paymentMethod ? "text-muted-foreground" : "text-foreground"}>
                        {activeOrder.paymentMethod === 'PIX' ? 'Pix (Maquininha)' : activeOrder.paymentMethod === 'CASH' ? 'DINHEIRO' : activeOrder.paymentMethod === 'CREDIT_CARD' ? 'CARTÃO DE CRÉDITO' : activeOrder.paymentMethod === 'DEBIT_CARD' ? 'CARTÃO DE DÉBITO' : 'SELECIONAR...'}
                      </span>
                      <CreditCard size={18} className="text-muted-foreground shrink-0" />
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
                            className="absolute z-50 w-full mt-2 bg-background border border-border/80 rounded-xl shadow-lg overflow-hidden py-1 top-full"
                          >
                            {[
                              { value: '', label: 'SELECIONAR...' },
                              { value: 'CASH', label: 'DINHEIRO' },
                              { value: 'PIX', label: 'Pix (Maquininha)' },
                              { value: 'CREDIT_CARD', label: 'CARTÃO DE CRÉDITO' },
                              { value: 'DEBIT_CARD', label: 'CARTÃO DE DÉBITO' },
                            ].map(opt => (
                              <button
                                key={opt.value}
                                onClick={() => { 
                                  if (opt.value) {
                                    editOrder(activeOrder.id, { paymentMethod: opt.value as import("@/contexts/OrdersContext").PaymentMethod });
                                  }
                                  setIsPaymentDropdownOpen(false); 
                                }}
                                className={`w-full text-left px-4 py-3 text-sm transition-colors ${activeOrder.paymentMethod === opt.value ? 'bg-primary/10 text-primary font-bold' : 'text-foreground font-semibold hover:bg-muted/80'}`}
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
              </div>

              {/* Footer Actions */}
              <div className="p-6 border-t border-border/50 bg-muted/10 shrink-0">
                <button 
                  onClick={handleFinalize} 
                  className="w-full py-4 bg-primary hover:bg-primary/90 text-primary-foreground font-black rounded-xl flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] uppercase text-sm tracking-wide"
                >
                  <DollarSign size={18} /> Cobrar Cliente
                </button>
              </div>

            </div>
          </div>

        </div>
      </div>

      <AnimatePresence>
        {showConfirm && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="bg-card w-full max-w-sm rounded-2xl shadow-xl overflow-hidden border border-border/50"
            >
              <div className="p-5 text-center">
                <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-primary/20">
                  <DollarSign size={24} className="text-primary" />
                </div>
                <h3 className="font-bold text-lg mb-2 text-foreground">Cobrar Cliente</h3>
                <p className="text-sm text-muted-foreground mb-6">
                  Tem certeza que deseja fechar a conta da <strong>{tableNumber?.toLowerCase().includes('mesa') ? tableNumber : `Mesa ${tableNumber}`}</strong>? Esta ação marcará o pedido como finalizado e pago.
                </p>
                <div className="flex flex-col gap-2 w-full">
                  <button 
                    onClick={confirmFinalize}
                    className="w-full py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl transition-all shadow-md"
                  >
                    Confirmar e Cobrar
                  </button>
                  <button 
                    onClick={() => setShowConfirm(false)}
                    className="w-full py-2.5 bg-muted text-muted-foreground hover:text-foreground font-bold rounded-xl transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCancelConfirm && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
              onClick={() => !isCanceling && setShowCancelConfirm(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-card border border-border shadow-2xl rounded-3xl p-6 z-50"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-rose-500/10 flex items-center justify-center border border-rose-500/20">
                    <Trash2 size={20} className="text-rose-500" />
                  </div>
                  <h3 className="font-bold text-xl text-foreground">Cancelar e Estornar</h3>
                </div>
                <button onClick={() => !isCanceling && setShowCancelConfirm(false)} className="p-2 hover:bg-muted rounded-full transition-colors">
                  <X size={20} className="text-muted-foreground" />
                </button>
              </div>

              <form onSubmit={confirmCancelWithRefund} className="space-y-4">
                <div className="bg-rose-500/5 border border-rose-500/20 rounded-xl p-4 mb-2">
                  <p className="text-xs font-semibold text-rose-500/90 leading-relaxed">
                    Você está cancelando um pedido. Por favor, forneça o motivo do cancelamento e indique se haverá estorno financeiro (se o cliente já houver pago).
                  </p>
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase mb-1 block">Motivo do Cancelamento</label>
                  <input 
                    type="text" 
                    required
                    value={cancelReason}
                    onChange={e => setCancelReason(e.target.value)}
                    placeholder="Ex: Cliente desistiu" 
                    className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-rose-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase mb-1 block">Estorno Financeiro</label>
                  <select 
                    value={refundMethod}
                    onChange={e => setRefundMethod(e.target.value)}
                    className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-rose-500 transition-colors"
                  >
                    <option value="NONE">Não houve pagamento (Sem Estorno)</option>
                    <option value="MERCADO_PAGO">Estorno Automático (Mercado Pago)</option>
                    <option value="MANUAL_REFUND">Devolução Manual (Dinheiro / Pix por fora)</option>
                  </select>
                  <p className="text-[10px] font-medium text-muted-foreground mt-1.5 ml-1">
                    Isso gerará um registro de despesa no financeiro caso opte por estorno.
                  </p>
                </div>

                <div className="flex gap-3 pt-4">
                  <button type="button" onClick={() => setShowCancelConfirm(false)} disabled={isCanceling} className="flex-1 py-3 bg-muted text-foreground font-bold rounded-xl hover:bg-border/60 transition-colors">Voltar</button>
                  <button type="submit" disabled={!cancelReason || isCanceling} className="flex-1 py-3 bg-rose-500 text-white font-bold rounded-xl hover:bg-rose-600 transition-colors disabled:opacity-50 flex items-center justify-center">
                    {isCanceling ? "Processando..." : "Confirmar"}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
