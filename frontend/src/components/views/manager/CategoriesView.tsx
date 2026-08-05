"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence, Reorder } from "framer-motion";
import { Plus, Search, CheckCircle2, XCircle, Trash2, Edit, X, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCategories, Category } from "@/contexts/CategoriesContext";
import { useUnsaved } from "@/contexts/UnsavedContext";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export default function CategoriesView() {
  const { categories, addCategory, updateCategory, deleteCategory, toggleCategoryStatus, reorder } = useCategories();
  const { setHasUnsavedChanges, setSaveChangesFn } = useUnsaved();
  
  const [searchTerm, setSearchTerm] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Custom Toast State
  const [toastMessage, setToastMessage] = useState<{title: string, error: boolean} | null>(null);
  const showToast = (title: string, error: boolean = false) => {
    setToastMessage({title, error});
    setTimeout(() => setToastMessage(null), 3500);
  };
  
  // Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    const isDirty = name !== "" || description !== "" || editingId !== null;
    setHasUnsavedChanges(isDirty);
    return () => setHasUnsavedChanges(false);
  }, [name, description, editingId, setHasUnsavedChanges]);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!name) {
      showToast("Preencha o nome da categoria antes de salvar.", true);
      return false;
    }
    
    try {
      if (editingId) {
        await updateCategory(editingId, { name, description });
        showToast("Categoria atualizada com sucesso!");
      } else {
        await addCategory({ name, description, active: true });
        showToast("Categoria adicionada com sucesso!");
      }
      resetForm();
      return true;
    } catch (err) {
      showToast("Erro ao salvar a categoria.", true);
      return false;
    }
  };

  useEffect(() => {
    setSaveChangesFn(() => async () => await handleSave());
    return () => setSaveChangesFn(null);
  }, [name, description, editingId, updateCategory, addCategory, setSaveChangesFn]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setDescription("");
  };

  const handleEdit = (c: Category) => {
    setEditingId(c.id);
    setName(c.name);
    setDescription(c.description || "");
  };

  const [localCategories, setLocalCategories] = useState<Category[]>(categories);

  useEffect(() => {
    setLocalCategories(categories);
  }, [categories]);

  const filteredCategories = localCategories.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleReorder = async (newOrder: Category[]) => {
    setLocalCategories(newOrder);
    const orderedIds = newOrder.map(c => c.id);
    await reorder(orderedIds);
  };

  return (
    <div className="flex-1 flex flex-col h-full relative">
      <AnimatePresence>
        {toastMessage && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className={cn("absolute top-4 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-full shadow-lg font-medium text-sm flex items-center gap-2", toastMessage.error ? "bg-rose-500 text-white" : "bg-blue-600 text-white")}>
            {toastMessage.error ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            {toastMessage.title}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full pb-2 flex gap-2 overflow-hidden" style={{ height: 'calc(100vh - 145px)' }}>
        
        {/* ─── Coluna Esquerda: Formulário ─── */}
        <div className="w-[420px] shrink-0 flex flex-col h-full bg-card border border-border/40 rounded-xl overflow-hidden shadow-sm">
          <div className="p-6 border-b border-border/40 bg-muted/10 shrink-0">
            <h2 className="font-semibold text-lg">{editingId ? "Editar Categoria" : "Nova Categoria"}</h2>
            <p className="text-xs text-muted-foreground mt-1">Organize seu cardápio com categorias</p>
          </div>

          <div className="flex-1 overflow-y-auto p-5 scrollbar-hide">
            <form id="category-form" className="space-y-4" onSubmit={handleSave}>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground block">Nome da Categoria *</label>
                <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Bebidas Frias" className="w-full bg-background border border-border/60 rounded-lg px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-all placeholder:text-muted-foreground" />
              </div>
              
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground block">Descrição <span className="text-muted-foreground/60 font-normal">(Opcional)</span></label>
                <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Breve descrição da categoria..." rows={3} className="w-full bg-background border border-border/60 rounded-lg px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-all resize-none placeholder:text-muted-foreground" />
              </div>
            </form>
          </div>

          <div className="p-4 border-t border-border/40 bg-card shrink-0 flex gap-3">
            {editingId && (
              <button type="button" onClick={resetForm} className="flex-1 bg-muted/50 text-foreground py-3 md:py-2.5 min-h-[44px] rounded-lg text-sm font-semibold hover:bg-muted transition-colors">
                Cancelar
              </button>
            )}
            <button type="submit" form="category-form" className="flex-[2] bg-primary text-primary-foreground py-3 md:py-2.5 min-h-[44px] rounded-lg text-sm font-semibold shadow-sm hover:bg-primary/90 transition-colors">
              {editingId ? "Atualizar Categoria" : "Salvar Categoria"}
            </button>
          </div>
        </div>

        {/* ─── Coluna Direita: Lista ─── */}
        <div className="flex-1 flex flex-col min-w-0 h-full bg-card border border-border/40 rounded-xl overflow-hidden shadow-sm">
          
          <div className="p-6 border-b border-border/40 flex items-center justify-between gap-4 bg-muted/5 shrink-0">
            <div>
              <h2 className="font-semibold text-lg">Lista de Categorias</h2>
              <p className="text-xs text-muted-foreground mt-1">Gerencie a organização dos produtos do seu estabelecimento</p>
            </div>
            
            <div className="relative w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4" />
              <input 
                type="text" 
                placeholder="Buscar categoria..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-background border border-border/60 rounded-lg pl-9 pr-4 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-all"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 bg-muted/5">
            <div className="space-y-3">
              <AnimatePresence>
                {filteredCategories.length === 0 ? (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-12 text-muted-foreground text-sm font-medium">
                    Nenhuma categoria encontrada.
                  </motion.div>
                ) : searchTerm ? (
                  filteredCategories.map((c) => (
                    <motion.div key={c.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className={cn("bg-background p-4 border rounded-xl flex items-center justify-between gap-4 transition-all group shadow-sm", c.active ? "border-border/50 hover:border-primary/30" : "border-dashed border-border/40 opacity-70 grayscale-[0.3]")}>
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className="text-muted-foreground/30 cursor-move hover:text-muted-foreground/80 transition-colors">
                          <GripVertical size={20} />
                        </div>
                        <div>
                          <h3 className={cn("font-bold text-sm truncate", !c.active && "text-muted-foreground")}>{c.name}</h3>
                          {c.description && <p className="text-xs text-muted-foreground truncate mt-0.5 font-medium">{c.description}</p>}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0" onPointerDown={e => e.stopPropagation()}>
                        <button onClick={() => toggleCategoryStatus(c.id)} className={cn("p-2 md:p-2 min-h-[44px] min-w-[44px] rounded-md transition-colors flex items-center justify-center", c.active ? "text-emerald-500 hover:bg-emerald-500/10" : "text-muted-foreground hover:bg-muted")} title={c.active ? "Desativar" : "Ativar"}>
                          {c.active ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                        </button>
                        
                        <div className="w-px h-6 bg-border/60 mx-2" />
                        
                        <button onClick={() => handleEdit(c)} className="p-3 md:p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-blue-500 hover:bg-blue-500/10 rounded-md transition-colors" title="Editar">
                          <Edit size={16} />
                        </button>
                        <button onClick={() => setDeleteConfirmId(c.id)} className="p-3 md:p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-rose-500 hover:bg-rose-500/10 rounded-md transition-colors" title="Excluir">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <Reorder.Group axis="y" values={localCategories} onReorder={handleReorder} className="space-y-3">
                    {localCategories.map((c) => (
                      <Reorder.Item key={c.id} value={c} className="block cursor-grab active:cursor-grabbing">
                        <div className={cn("bg-background p-4 border rounded-xl flex items-center justify-between gap-4 transition-all group shadow-sm", c.active ? "border-border/50 hover:border-primary/30" : "border-dashed border-border/40 opacity-70 grayscale-[0.3]")}>
                          <div className="flex items-center gap-4 flex-1 min-w-0">
                            <div className="text-muted-foreground/30 hover:text-muted-foreground/80 transition-colors pointer-events-none">
                              <GripVertical size={20} />
                            </div>
                            <div>
                              <h3 className={cn("font-bold text-sm truncate", !c.active && "text-muted-foreground")}>{c.name}</h3>
                              {c.description && <p className="text-xs text-muted-foreground truncate mt-0.5 font-medium">{c.description}</p>}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0" onPointerDown={e => e.stopPropagation()}>
                            <button onClick={() => toggleCategoryStatus(c.id)} className={cn("p-2 md:p-2 min-h-[44px] min-w-[44px] rounded-md transition-colors flex items-center justify-center", c.active ? "text-emerald-500 hover:bg-emerald-500/10" : "text-muted-foreground hover:bg-muted")} title={c.active ? "Desativar" : "Ativar"}>
                              {c.active ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                            </button>
                            
                            <div className="w-px h-6 bg-border/60 mx-2" />
                            
                            <button onClick={() => handleEdit(c)} className="p-3 md:p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-blue-500 hover:bg-blue-500/10 rounded-md transition-colors" title="Editar">
                              <Edit size={16} />
                            </button>
                            <button onClick={() => setDeleteConfirmId(c.id)} className="p-3 md:p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-rose-500 hover:bg-rose-500/10 rounded-md transition-colors" title="Excluir">
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </Reorder.Item>
                    ))}
                  </Reorder.Group>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </motion.div>

      <ConfirmModal
        isOpen={!!deleteConfirmId}
        title="Excluir Categoria"
        message="Tem certeza que deseja excluir esta categoria? Esta ação não pode ser desfeita."
        onConfirm={() => {
          if (deleteConfirmId) deleteCategory(deleteConfirmId);
        }}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}
