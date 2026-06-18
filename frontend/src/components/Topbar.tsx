"use client";

import { Bell, Search, Sun, Moon } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export default function Topbar() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <header className="h-20 px-6 flex items-center justify-between glass-card rounded-none border-x-0 border-t-0 z-10 sticky top-0">
      <div className="flex items-center gap-4 w-1/3">
        <div className="relative w-full max-w-md group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4 group-focus-within:text-primary transition-colors" />
          <input 
            type="text" 
            placeholder="Buscar pedidos, clientes, produtos..." 
            className="w-full bg-muted/30 border border-border/50 rounded-full pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
          />
        </div>
      </div>

      <div className="flex items-center gap-4">
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="relative p-2 rounded-full hover:bg-muted/50 transition-colors"
        >
          <Bell className="size-5 text-muted-foreground" />
          <span className="absolute top-2 right-2 size-2 bg-red-500 rounded-full border border-card" />
        </motion.button>

        {mounted && (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="p-2 rounded-full hover:bg-muted/50 transition-colors"
          >
            {theme === "dark" ? <Sun className="size-5 text-muted-foreground" /> : <Moon className="size-5 text-muted-foreground" />}
          </motion.button>
        )}

        <div className="flex items-center gap-3 ml-4 border-l border-border/50 pl-4">
          <div className="flex flex-col items-end">
            <span className="text-sm font-medium">Administrador</span>
            <span className="text-xs text-muted-foreground">Loja Matriz</span>
          </div>
          <div className="size-10 rounded-full bg-gradient-to-tr from-primary to-accent p-[2px]">
            <div className="w-full h-full rounded-full border-2 border-card overflow-hidden bg-muted">
              <img src="https://api.dicebear.com/7.x/notionists/svg?seed=Admin" alt="Avatar" className="w-full h-full object-cover" />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
