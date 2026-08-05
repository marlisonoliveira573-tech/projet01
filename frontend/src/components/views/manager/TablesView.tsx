"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Settings, X, Search, MonitorSmartphone, LayoutGrid, AlertCircle, ShoppingBag, Store, MapPin, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSettings } from "@/contexts/SettingsContext";
import { useOrders } from "@/contexts/OrdersContext";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export default function TablesView({ navigateTo }: { navigateTo?: (page: any, params?: any) => void }) {
  const { settings, updateSettings } = useSettings();
  const { orders } = useOrders();
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newTableName, setNewTableName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  
  const [searchTerm, setSearchTerm] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const tables = settings.tables || [];

  const handleAddTable = async () => {
    if (!newTableName.trim()) return;
    setIsSaving(true);
    
    const newTable = {
      id: `table-${Math.random().toString(36).substring(2, 9)}`,
      name: newTableName.trim()
    };
    
    updateSettings({
      tables: [...tables, newTable]
    });
    
    setNewTableName("");
    setIsAddModalOpen(false);
    setIsSaving(false);
  };

  const handleRemoveTable = (id: string) => {
    setDeleteConfirmId(id);
  };

  const confirmRemoveTable = () => {
    if (deleteConfirmId) {
      updateSettings({
        tables: tables.filter(t => t.id !== deleteConfirmId)
      });
      setDeleteConfirmId(null);
    }
  };

  const filteredTables = tables.filter(t => t.name.toLowerCase().includes(searchTerm.toLowerCase()));

  // Process table statuses based on active orders
  const activeOrders = orders.filter(o => o.status !== 'COMPLETED' && o.status !== 'CANCELLED');
  
  const enrichedTables = filteredTables.map(table => {
    const tableOrders = activeOrders.filter(o => o.tableNumber === table.name);
    const isOccupied = tableOrders.length > 0;
    const totalSpent = tableOrders.reduce((sum, o) => sum + o.total, 0);
    const primaryStatus = isOccupied 
      ? (tableOrders.some(o => o.status === 'READY') ? 'READY' 
        : tableOrders.some(o => o.status === 'PREPARING') ? 'PREPARING' 
        : 'PENDING')
      : null;
    
    return {
      ...table,
      isOccupied,
      ordersCount: tableOrders.length,
      totalSpent,
      primaryStatus
    };
  });

  return (
    <div className="flex flex-col h-full font-sans">
      <header className="px-6 py-5 border-b border-border/50 bg-card flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-xl font-black text-foreground tracking-tight">Painel de Mesas</h1>
          <p className="text-sm font-medium text-muted-foreground mt-0.5">Gerencie o status e pedidos das mesas.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setIsAddModalOpen(true)}
            className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Plus size={16} /> Nova Mesa
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6 bg-muted/10">
        {tables.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full max-w-md mx-auto text-center">
            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
              <LayoutGrid size={32} className="text-primary" />
            </div>
            <h2 className="text-xl font-black text-foreground mb-2">Nenhuma mesa cadastrada</h2>
            <p className="text-sm text-muted-foreground mb-8">Comece cadastrando as mesas do seu estabelecimento para organizar seus atendimentos locais.</p>
            <button 
              onClick={() => setIsAddModalOpen(true)}
              className="bg-primary text-primary-foreground px-6 py-3 rounded-lg font-bold shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all w-full flex items-center justify-center gap-2"
            >
              <Plus size={20} /> Cadastrar Primeira Mesa
            </button>
          </div>
        ) : (
          <div className="max-w-[1600px] mx-auto">
            <div className="flex justify-between items-center mb-6">
              <div className="relative w-72">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input 
                  type="text" 
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Buscar mesa..." 
                  className="w-full bg-card border border-border/50 rounded-lg pl-10 pr-4 py-2.5 text-sm focus:border-primary outline-none transition-colors"
                />
              </div>
              <div className="flex gap-4 text-sm font-medium">
                <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-zinc-600"></span> Livre</div>
                <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-blue-600"></span> Ocupada</div>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
              {enrichedTables.map(table => (
                <motion.div 
                  key={table.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  whileHover={{ y: -2 }}
                  className={cn(
                    "group relative flex flex-col bg-card rounded-xl border shadow-sm transition-all overflow-hidden",
                    table.isOccupied ? "border-blue-500/30 ring-1 ring-blue-500/20" : "border-border/50 hover:border-border/80"
                  )}
                >
                  <button onClick={() => handleRemoveTable(table.id)} className="absolute top-2 right-2 p-1.5 text-muted-foreground/50 hover:text-rose-500 hover:bg-rose-500/10 rounded-md transition-colors z-10 opacity-0 group-hover:opacity-100">
                    <X size={14} />
                  </button>
                  
                  <div className={cn(
                    "p-4 text-center border-b flex-1 flex flex-col items-center justify-center min-h-[120px]",
                    table.isOccupied ? "bg-blue-500/5 border-border" : "bg-card border-border"
                  )}>
                    <h3 className="text-2xl font-black text-foreground">{table.name}</h3>
                    <p className={cn("text-xs font-bold uppercase tracking-wider mt-1", table.isOccupied ? "text-blue-500" : "text-muted-foreground")}>
                      {table.isOccupied && table.primaryStatus === 'PENDING' ? 'Pendente' : 
                       table.isOccupied && table.primaryStatus === 'PREPARING' ? 'Preparando' :
                       table.isOccupied && table.primaryStatus === 'READY' ? 'Pronto' :
                       table.isOccupied ? 'Ocupada' : 'Livre'}
                    </p>
                  </div>

                  <div className={cn("p-3", table.isOccupied ? "bg-background" : "bg-black/20")}>
                    {table.isOccupied ? (
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-muted-foreground">{table.ordersCount} {table.ordersCount === 1 ? 'Pedido' : 'Pedidos'}</span>
                        <span className="text-foreground">R$ {table.totalSpent.toFixed(2)}</span>
                      </div>
                    ) : (
                      <div className="text-center text-xs text-muted-foreground font-medium">Nenhum pedido</div>
                    )}
                  </div>

                  <button 
                    onClick={() => {
                      if (navigateTo) {
                        if (table.isOccupied) {
                          navigateTo('ORDER_DETAILS', { tableNumber: table.name });
                        } else {
                          navigateTo('SALON', { tableNumber: table.name });
                        }
                      }
                    }}
                    className={cn(
                      "w-full py-2.5 text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2",
                      table.isOccupied ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-white text-black hover:bg-gray-100"
                    )}
                  >
                    {table.isOccupied ? 'Ver Pedidos' : 'Abrir Mesa'}
                  </button>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* MODAL NOVA MESA */}
      <AnimatePresence>
        {isAddModalOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50" onClick={() => setIsAddModalOpen(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-md bg-card rounded-2xl shadow-2xl border border-border z-50 overflow-hidden">
              <div className="px-6 py-4 border-b border-border/50 flex justify-between items-center">
                <h3 className="font-bold text-lg text-foreground">Nova Mesa</h3>
                <button onClick={() => setIsAddModalOpen(false)} className="text-muted-foreground hover:bg-muted p-1.5 rounded-md transition-colors"><X size={18} /></button>
              </div>
              <div className="p-6">
                <label className="block text-sm font-bold text-muted-foreground mb-2">Nome ou Número da Mesa</label>
                <input 
                  type="text" 
                  value={newTableName} 
                  onChange={e => setNewTableName(e.target.value)} 
                  autoFocus
                  placeholder="Ex: 01, Mesa 05, Mesa Jardim..." 
                  className="w-full bg-background border border-border rounded-lg px-4 py-3 text-sm focus:border-primary outline-none transition-colors"
                />
              </div>
              <div className="px-6 py-4 bg-muted/30 border-t border-border/50 flex justify-end gap-3">
                <button onClick={() => setIsAddModalOpen(false)} className="px-4 py-2 font-semibold text-sm hover:bg-muted rounded-lg transition-colors">Cancelar</button>
                <button onClick={handleAddTable} disabled={!newTableName.trim() || isSaving} className="bg-primary text-primary-foreground px-6 py-2 rounded-lg font-bold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50">
                  {isSaving ? 'Salvando...' : 'Cadastrar'}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={!!deleteConfirmId}
        title="Remover Mesa"
        message="Tem certeza que deseja remover esta mesa?"
        onConfirm={confirmRemoveTable}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}
