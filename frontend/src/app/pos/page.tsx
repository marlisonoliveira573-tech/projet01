"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Search, Plus, Minus, Trash2, CreditCard, Banknote, Coffee, Utensils, Pizza } from "lucide-react";
import { cn } from "@/lib/utils";

const categories = [
  { id: 1, name: "Lanches", icon: Utensils },
  { id: 2, name: "Pizzas", icon: Pizza },
  { id: 3, name: "Bebidas", icon: Coffee },
];

const mockProducts = [
  { id: 1, name: "Smash Burger Duplo", price: 34.90, categoryId: 1, image: "🍔" },
  { id: 2, name: "X-Bacon Artesanal", price: 38.50, categoryId: 1, image: "🍔" },
  { id: 3, name: "Pizza Calabresa Grande", price: 65.00, categoryId: 2, image: "🍕" },
  { id: 4, name: "Pizza Marguerita Média", price: 55.00, categoryId: 2, image: "🍕" },
  { id: 5, name: "Coca-Cola 2L", price: 14.00, categoryId: 3, image: "🥤" },
  { id: 6, name: "Suco Natural Laranja", price: 12.00, categoryId: 3, image: "🧃" },
];

export default function POS() {
  const [activeCategory, setActiveCategory] = useState(1);
  const [cart, setCart] = useState<{product: any, qty: number}[]>([]);

  const filteredProducts = mockProducts.filter(p => p.categoryId === activeCategory);

  const addToCart = (product: any) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item => item.product.id === product.id ? { ...item, qty: item.qty + 1 } : item);
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const removeFromCart = (productId: number) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const total = cart.reduce((acc, item) => acc + (item.product.price * item.qty), 0);

  return (
    <div className="flex h-full gap-6">
      {/* Catálogo */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold tracking-tight">PDV (Salão)</h1>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4" />
            <input 
              type="text" 
              placeholder="Buscar produto..." 
              className="w-full bg-muted/50 border border-border/50 rounded-full pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
        </div>

        {/* Categorias */}
        <div className="flex gap-4 mb-6 overflow-x-auto pb-2 scrollbar-hide">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                "flex items-center gap-2 px-6 py-3 rounded-2xl whitespace-nowrap font-medium transition-all",
                activeCategory === cat.id 
                  ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25 scale-105" 
                  : "glass-card hover:bg-muted/50"
              )}
            >
              <cat.icon size={18} />
              {cat.name}
            </button>
          ))}
        </div>

        {/* Grade de Produtos */}
        <div className="flex-1 overflow-y-auto pr-2 min-h-0">
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredProducts.map((product) => (
              <motion.button
                key={product.id}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => addToCart(product)}
                className="glass-card p-4 rounded-2xl flex flex-col text-left aspect-square justify-between group"
              >
                <div className="text-4xl group-hover:scale-110 transition-transform">{product.image}</div>
                <div>
                  <h3 className="font-semibold text-sm leading-tight mb-1">{product.name}</h3>
                  <p className="text-primary font-bold">R$ {product.price.toFixed(2)}</p>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      {/* Carrinho (Comanda) */}
      <div className="w-[400px] glass-card rounded-2xl flex flex-col border-l border-border/50 shadow-2xl overflow-hidden shrink-0">
        <div className="p-6 border-b border-border/50 bg-muted/10">
          <h2 className="text-xl font-bold">Comanda Atual</h2>
          <p className="text-sm text-muted-foreground">Mesa 12</p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
              Nenhum item na comanda
            </div>
          ) : (
            cart.map((item) => (
              <motion.div 
                key={item.product.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center justify-between p-3 glass rounded-xl gap-4"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">{item.product.name}</p>
                  <p className="text-xs text-muted-foreground">R$ {item.product.price.toFixed(2)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-sm bg-muted px-2 py-1 rounded-md">x{item.qty}</span>
                  <button onClick={() => removeFromCart(item.product.id)} className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors">
                    <Trash2 size={16} />
                  </button>
                </div>
              </motion.div>
            ))
          )}
        </div>

        <div className="p-6 border-t border-border/50 bg-card/90 backdrop-blur-xl">
          <div className="flex justify-between items-end mb-6">
            <span className="text-muted-foreground">Total</span>
            <span className="text-3xl font-bold text-primary">R$ {total.toFixed(2)}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-border hover:bg-muted transition-colors font-medium">
              <Banknote size={18} />
              Dinheiro
            </button>
            <button className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-lg shadow-primary/25 font-medium">
              <CreditCard size={18} />
              Cartão / Pix
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
