"use client";

import { createContext, useContext, useState, ReactNode, useCallback } from "react";
import { useSession } from "@/contexts/SessionContext";
import { getProducts, upsertProduct, deleteProduct as deleteProductAction } from "@/app/actions";
import { useEffect } from "react";

export type ProductCategory = "Pratos Principais" | "Bebidas" | "Sobremesas" | "Adicionais";

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: ProductCategory;
  isActive: boolean;
}

interface ProductsContextType {
  products: Product[];
  addProduct: (product: Product) => void;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  toggleProductStatus: (id: string) => void;
  activeProducts: Product[];
}

const ProductsContext = createContext<ProductsContextType | undefined>(undefined);

export function ProductsProvider({ children }: { children: ReactNode }) {
  const { user, publicTenantId } = useSession();
  const tenantId = user?.tenantId || publicTenantId;
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    if (!tenantId) return;
    getProducts(tenantId).then((res) => {
      if (res.success && res.data) {
        setProducts(res.data.map((d: any) => ({
          id: d.id, name: d.name, description: d.description,
          price: d.price, category: d.category as ProductCategory,
          image: d.image || '', isActive: d.active
        })));
      }
    }).catch(console.error);
  }, [tenantId]);

  const addProduct = useCallback(async (product: Product) => {
    if (!tenantId) return;
    setProducts((prev) => [...prev, product]);
    const { id, isActive, image, ...rest } = product;
    try {
      const res = await upsertProduct(tenantId, { ...rest, image, active: isActive });
      if (!res.success) {
        setProducts(prev => prev.filter(p => p.id !== product.id));
        alert("Erro ao salvar produto: " + res.error);
      } else if (res.data && res.data.id) {
        setProducts(prev => prev.map(p => p.id === product.id ? { ...p, id: res.data.id } : p));
      }
    } catch (e) {
      setProducts(prev => prev.filter(p => p.id !== product.id));
    }
  }, [tenantId]);

  const updateProduct = useCallback(async (id: string, updates: Partial<Product>) => {
    if (!tenantId) return;
    const productToUpdate = products.find(p => p.id === id);
    if (productToUpdate) {
      setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...updates } : p)));
      const merged = { ...productToUpdate, ...updates };
      const { isActive, image, ...rest } = merged;
      try {
        const res = await upsertProduct(tenantId, { ...rest, image, active: isActive });
        if (!res.success) {
          setProducts((prev) => prev.map((p) => (p.id === id ? productToUpdate : p)));
          alert("Erro ao atualizar produto: " + res.error);
        }
      } catch (e) {
        setProducts((prev) => prev.map((p) => (p.id === id ? productToUpdate : p)));
      }
    }
  }, [products, tenantId]);

  const deleteProduct = useCallback(async (id: string) => {
    if (!tenantId) return;
    const productToDelete = products.find(p => p.id === id);
    if (!productToDelete) return;
    setProducts((prev) => prev.filter((p) => p.id !== id));
    try {
      const res = await deleteProductAction(tenantId, id);
      if (!res.success) {
        setProducts(prev => [...prev, productToDelete]);
        alert("Erro ao deletar produto: " + res.error);
      }
    } catch (e) {
      setProducts(prev => [...prev, productToDelete]);
    }
  }, [products, tenantId]);

  const toggleProductStatus = useCallback(async (id: string) => {
    if (!tenantId) return;
    const productToUpdate = products.find(p => p.id === id);
    if (!productToUpdate) return;
    const newStatus = !productToUpdate.isActive;
    setProducts((prev) => prev.map((p) => p.id === id ? { ...p, isActive: newStatus } : p));
    const { isActive, image, ...rest } = productToUpdate;
    try {
      const res = await upsertProduct(tenantId, { ...rest, image, active: newStatus });
      if (!res.success) {
        setProducts((prev) => prev.map((p) => p.id === id ? { ...p, isActive: productToUpdate.isActive } : p));
        alert("Erro ao alterar status: " + res.error);
      }
    } catch (e) {
      setProducts((prev) => prev.map((p) => p.id === id ? { ...p, isActive: productToUpdate.isActive } : p));
    }
  }, [products, tenantId]);

  const activeProducts = products.filter((p) => p.isActive);

  return (
    <ProductsContext.Provider value={{ products, addProduct, updateProduct, deleteProduct, toggleProductStatus, activeProducts }}>
      {children}
    </ProductsContext.Provider>
  );
}

export function useProducts() {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error("useProducts must be used within ProductsProvider");
  return ctx;
}
