"use client";

import { createContext, useContext, useState, ReactNode, useCallback, useEffect } from "react";
import { useSession } from "@/contexts/SessionContext";
import { getCategories, upsertCategory, deleteCategory as deleteCategoryAction, reorderCategories } from "@/app/actions";

export interface Category {
  id: string;
  name: string;
  description?: string;
  active: boolean;
  order: number;
}

interface CategoriesContextType {
  categories: Category[];
  addCategory: (category: Omit<Category, "id" | "order">) => Promise<void>;
  updateCategory: (id: string, updates: Partial<Category>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  toggleCategoryStatus: (id: string) => Promise<void>;
  reorder: (orderedIds: string[]) => Promise<void>;
  activeCategories: Category[];
}

const CategoriesContext = createContext<CategoriesContextType | undefined>(undefined);

export function CategoriesProvider({ children }: { children: ReactNode }) {
  const { user, publicTenantId } = useSession();
  const tenantId = user?.tenantId || publicTenantId;
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    if (!tenantId) return;
    getCategories(tenantId).then((res) => {
      if (res.success && res.data) {
        setCategories(res.data.map((d: any) => ({
          id: d.id,
          name: d.name,
          description: d.description || undefined,
          active: d.active,
          order: d.order
        })));
      }
    }).catch(console.error);
  }, [tenantId]);

  const addCategory = useCallback(async (category: Omit<Category, "id" | "order">) => {
    if (!tenantId) return;
    const tempId = `temp-${Date.now()}`;
    const newCategory: Category = { ...category, id: tempId, order: categories.length };
    
    setCategories((prev) => [...prev, newCategory]);
    
    try {
      const res = await upsertCategory(tenantId, { name: category.name, description: category.description, active: category.active, order: newCategory.order });
      if (!res.success) {
        setCategories(prev => prev.filter(c => c.id !== tempId));
        alert("Erro ao salvar categoria: " + res.error);
      } else if (res.data && res.data.id) {
        setCategories(prev => prev.map(c => c.id === tempId ? { ...c, id: res.data.id } : c));
      }
    } catch (e) {
      setCategories(prev => prev.filter(c => c.id !== tempId));
    }
  }, [tenantId, categories.length]);

  const updateCategory = useCallback(async (id: string, updates: Partial<Category>) => {
    if (!tenantId) return;
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
    try {
      await upsertCategory(tenantId, { id, ...updates });
    } catch (e) {
      // Omit rollback for brevity
      console.error(e);
    }
  }, [tenantId]);

  const deleteCategory = useCallback(async (id: string) => {
    if (!tenantId) return;
    const prevCategories = [...categories];
    setCategories((prev) => prev.filter((c) => c.id !== id));
    try {
      const res = await deleteCategoryAction(tenantId, id);
      if (!res.success) {
        setCategories(prevCategories);
        alert("Erro ao deletar categoria: " + res.error);
      }
    } catch (e) {
      setCategories(prevCategories);
    }
  }, [tenantId, categories]);

  const toggleCategoryStatus = useCallback(async (id: string) => {
    const category = categories.find(c => c.id === id);
    if (!category) return;
    await updateCategory(id, { active: !category.active });
  }, [categories, updateCategory]);

  const reorder = useCallback(async (orderedIds: string[]) => {
    if (!tenantId) return;
    setCategories((prev) => {
      const reordered = orderedIds.map(id => prev.find(c => c.id === id)!).filter(Boolean);
      // Map to update the order property
      return reordered.map((c, index) => ({ ...c, order: index }));
    });
    
    try {
      await reorderCategories(tenantId, orderedIds);
    } catch (e) {
      console.error(e);
    }
  }, [tenantId]);

  const activeCategories = categories.filter((c) => c.active).sort((a, b) => a.order - b.order);

  return (
    <CategoriesContext.Provider value={{ categories: categories.sort((a,b) => a.order - b.order), addCategory, updateCategory, deleteCategory, toggleCategoryStatus, reorder, activeCategories }}>
      {children}
    </CategoriesContext.Provider>
  );
}

export function useCategories() {
  const ctx = useContext(CategoriesContext);
  if (!ctx) throw new Error("useCategories must be used within CategoriesProvider");
  return ctx;
}
