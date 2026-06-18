"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Search, Image as ImageIcon, CheckCircle2, XCircle, Trash2, Edit, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useProducts, Product, ProductCategory } from "@/contexts/ProductsContext";

const categories: ProductCategory[] = ["Pratos Principais", "Bebidas", "Sobremesas", "Adicionais"];

export default function ProductsView() {
  const { products, addProduct, updateProduct, deleteProduct, toggleProductStatus } = useProducts();
  
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<ProductCategory | "Todos">("Todos");

  // Custom Toast State
  const [toastMessage, setToastMessage] = useState<{title: string, error: boolean} | null>(null);
  const showToast = (title: string, error: boolean = false) => {
    setToastMessage({title, error});
    setTimeout(() => setToastMessage(null), 3500);
  };
  
  // Formulário State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<ProductCategory>("Pratos Principais");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState(""); // base64 string

  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setPrice("");
    setCategory("Pratos Principais");
    setDescription("");
    setImage("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleEdit = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setPrice(p.price.toString());
    setCategory(p.category);
    setDescription(p.description);
    setImage(p.image);
  };

  const compressImage = (file: File, maxSize: number): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          
          if (width > height && width > maxSize) {
            height *= maxSize / width;
            width = maxSize;
          } else if (height > maxSize) {
            width *= maxSize / height;
            height = maxSize;
          }
          
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/webp', 0.8));
        };
        if (e.target?.result) img.src = e.target.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && (file.type === "image/png" || file.type === "image/jpeg" || file.type === "image/webp")) {
      const compressed = await compressImage(file, 600);
      setImage(compressed);
    } else if (file) {
      showToast("Por favor, selecione apenas imagens (PNG, JPG, WEBP).", true);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !price) return;

    const priceNumber = parseFloat(price.replace(',', '.'));
    if (isNaN(priceNumber) || priceNumber < 0) {
      showToast("Por favor, insira um preço numérico válido e positivo.", true);
      return;
    }

    const productData: Partial<Product> = {
      name,
      price: priceNumber,
      category,
      description,
      image: image || "", // Remove fallback do unsplash
    };

    if (editingId) {
      updateProduct(editingId, productData);
      showToast("Produto atualizado com sucesso!");
    } else {
      addProduct({
        ...productData,
        id: `prod-${Math.random().toString(36).substr(2, 6)}`,
        isActive: true
      } as Product);
      showToast("Produto adicionado com sucesso!");
    }
    resetForm();
  };

  const filteredProducts = products.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchCat = activeCategoryFilter === "Todos" || p.category === activeCategoryFilter;
    return matchSearch && matchCat;
  });

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full pb-2 flex gap-6 overflow-hidden" style={{ height: 'calc(100vh - 145px)' }}>
      
      {/* ─── Coluna Esquerda: Formulário (Novo/Editar Produto) ─── */}
      <div className="w-[420px] shrink-0 flex flex-col h-full bg-card border border-border/40 rounded-xl overflow-hidden shadow-sm">
        <div className="p-6 border-b border-border/40 bg-muted/10">
          <h2 className="font-semibold text-lg">{editingId ? "Editar Produto" : "Novo Produto"}</h2>
          <p className="text-xs text-muted-foreground mt-1">Preencha as informações do item para o cardápio</p>
        </div>

        <div className="flex-1 overflow-y-auto p-5 scrollbar-hide">
          <form id="product-form" onSubmit={handleSave} className="space-y-4">
            
            {/* Upload de Imagem */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Foto do Produto</label>
              <div 
                className="border-2 border-dashed border-border/60 rounded-xl overflow-hidden relative flex flex-col items-center justify-center text-muted-foreground gap-2 cursor-pointer hover:bg-muted/30 transition-colors group h-32"
                onClick={() => fileInputRef.current?.click()}
              >
                {image ? (
                  <>
                    <img src={image} alt="Preview" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-sm font-medium">
                      Alterar Foto
                    </div>
                  </>
                ) : (
                  <>
                    <ImageIcon size={24} className="text-muted-foreground/50" />
                    <span className="text-[11px] font-medium text-center leading-tight">Clique para fazer upload<br/>PNG ou JPG</span>
                  </>
                )}
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  accept="image/png, image/jpeg" 
                  className="hidden" 
                  onChange={handleImageUpload} 
                />
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-[2]">
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Nome do Produto</label>
                <input type="text" required value={name} onChange={e => setName(e.target.value)} className="w-full bg-background border border-border/60 rounded-lg px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-all" />
              </div>
              <div className="flex-1">
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Preço (R$)</label>
                <input type="number" step="0.01" required value={price} onChange={e => setPrice(e.target.value)} className="w-full bg-background border border-border/60 rounded-lg px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-all" />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Categoria</label>
              <select value={category} onChange={e => setCategory(e.target.value as ProductCategory)} className="w-full bg-background border border-border/60 rounded-lg px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-all">
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Descrição</label>
              <textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} className="w-full bg-background border border-border/60 rounded-lg px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-all resize-none" />
            </div>
          </form>
        </div>

        <div className="p-4 border-t border-border/40 bg-card shrink-0 flex gap-3">
          {editingId && (
            <button type="button" onClick={resetForm} className="flex-1 bg-muted/50 text-foreground py-2.5 rounded-lg text-sm font-semibold hover:bg-muted transition-colors">
              Cancelar
            </button>
          )}
          <button type="submit" form="product-form" className="flex-[2] bg-primary text-primary-foreground py-2.5 rounded-lg text-sm font-semibold shadow-sm hover:bg-primary/90 transition-colors">
            {editingId ? "Atualizar Produto" : "Salvar Produto"}
          </button>
        </div>
      </div>

      {/* ─── Coluna Direita: Cardápio / Lista ─── */}
      <div className="flex-1 flex flex-col min-w-0 h-full bg-card border border-border/40 rounded-xl overflow-hidden shadow-sm">
        
        {/* Header Lista */}
        <div className="p-6 border-b border-border/40 flex items-center justify-between gap-4 bg-muted/5 shrink-0">
          <div>
            <h2 className="font-semibold text-lg">Cardápio</h2>
            <p className="text-xs text-muted-foreground mt-1">Gerencie a disponibilidade do restaurante</p>
          </div>
          
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4" />
            <input 
              type="text" 
              placeholder="Buscar produto..." 
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full bg-background border border-border/60 rounded-lg pl-9 pr-4 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-all"
            />
          </div>
        </div>

        {/* Filtro Categorias */}
        <div className="px-6 py-3 border-b border-border/30 flex gap-2 overflow-x-auto scrollbar-hide shrink-0 bg-background/50">
          <button onClick={() => setActiveCategoryFilter("Todos")} className={cn("px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap", activeCategoryFilter === "Todos" ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted/50 text-muted-foreground hover:bg-muted")}>
            Todos
          </button>
          {categories.map(c => (
            <button key={c} onClick={() => setActiveCategoryFilter(c)} className={cn("px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap", activeCategoryFilter === c ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted/50 text-muted-foreground hover:bg-muted")}>
              {c}
            </button>
          ))}
        </div>

        {/* Lista Scrollável */}
        <div className="flex-1 overflow-y-auto p-6">
          <AnimatePresence>
            {categories.map(cat => {
              const catProducts = filteredProducts.filter(p => p.category === cat);
              if (catProducts.length === 0) return null;

              return (
                <div key={cat} className="mb-8 last:mb-0">
                  <div className="border-b border-border/40 pb-2 mb-4">
                    <h3 className="font-semibold text-sm text-foreground/80">{cat}</h3>
                  </div>
                  <div className="space-y-3">
                    {catProducts.map(product => (
                      <motion.div 
                        key={product.id}
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className={cn(
                          "flex items-center gap-4 p-3 rounded-lg border transition-all",
                          product.isActive ? "bg-background border-border/50 hover:border-primary/30" : "bg-muted/10 border-dashed border-border/40 opacity-70 grayscale-[0.3]"
                        )}
                      >
                        <div className="w-16 h-16 bg-muted rounded-md overflow-hidden shrink-0 border border-border/50">
                          {product.image && <img src={product.image} alt={product.name} className="w-full h-full object-cover" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="font-semibold text-sm truncate">{product.name}</h4>
                            {!product.isActive && <span className="bg-rose-500/10 text-rose-500 text-[10px] font-semibold px-2 py-0.5 rounded uppercase tracking-wider">Inativo</span>}
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5 font-medium">R$ {product.price.toFixed(2)}</p>
                        </div>
                        
                        <div className="flex items-center gap-1 shrink-0">
                          <button 
                            onClick={() => toggleProductStatus(product.id)}
                            className={cn("p-2 rounded-md transition-colors flex items-center justify-center", product.isActive ? "text-emerald-500 hover:bg-emerald-500/10" : "text-muted-foreground hover:bg-muted")}
                            title={product.isActive ? "Desativar" : "Ativar"}
                          >
                            {product.isActive ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                          </button>
                          
                          <div className="w-px h-6 bg-border/60 mx-2" />
                          
                          <button onClick={() => handleEdit(product)} className="p-2 text-blue-500 hover:bg-blue-500/10 rounded-md transition-colors" title="Editar">
                            <Edit size={16} />
                          </button>
                          <button onClick={() => { if (confirm("Tem certeza que deseja excluir este produto?")) deleteProduct(product.id) }} className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-md transition-colors" title="Excluir">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              );
            })}
          </AnimatePresence>
          
          {filteredProducts.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground space-y-3 pb-10">
              <Search size={40} className="opacity-20" />
              <p className="text-sm">Nenhum produto encontrado</p>
            </div>
          )}
        </div>
      </div>

      {/* ─── TOAST NOTIFICATION ─── */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.9 }} 
            animate={{ opacity: 1, y: 0, scale: 1 }} 
            exit={{ opacity: 0, scale: 0.9, y: 20 }} 
            className={`fixed bottom-10 right-10 z-[300] px-5 py-3 rounded-xl shadow-2xl font-bold text-sm flex items-center gap-3 w-fit ${toastMessage.error ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'}`}
          >
            {toastMessage.error ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            <span className="truncate">{toastMessage.title}</span>
            <button onClick={() => setToastMessage(null)} className="p-1 hover:bg-black/20 rounded-full transition-colors ml-2 shrink-0">
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

    </motion.div>
  );
}
