"use client";

import { createContext, useContext, useState, ReactNode, useCallback, useRef, useEffect } from "react";
import { getCouriers } from "@/app/actions";
import { useSession } from "@/contexts/SessionContext";
import { io, Socket } from "socket.io-client";

export interface Courier {
  id: string;
  tenantId: string;
  name: string;
  phone: string;
  vehicle: string;
  status: string;
  active: boolean;
  lat?: number | null;
  lng?: number | null;
  speed?: number | null;
  heading?: number | null;
  accuracy?: number | null;
  battery?: number | null;
  licensePlate?: string | null;
  photoUrl?: string | null;
  token?: string;
  login?: string | null;
  password?: string | null;
  lastUpdate?: string | number | null;
  createdAt?: string;
  _count?: { orders: number };
}

interface CouriersContextType {
  couriers: Courier[];
  loadingCouriers: boolean;
  refreshCouriers: (silent?: boolean) => Promise<void>;
  updateCourierLocalState: (id: string, data: Partial<Courier>) => void;
  socketConnected: boolean;
}

const CouriersContext = createContext<CouriersContextType | undefined>(undefined);

export function CouriersProvider({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const tenantId = user?.tenantId;
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [loadingCouriers, setLoadingCouriers] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  const refreshCouriers = useCallback(async (silent = false) => {
    if (!tenantId) return;
    if (!silent) setLoadingCouriers(true);
    try {
      const res = await getCouriers(tenantId);
      if (res.success && res.data) {
        setCouriers(prev => {
          return res.data.map((dbCourier: Courier) => {
            const existing = prev.find(p => p.id === dbCourier.id);
            if (existing && existing.lat != null && existing.lng != null) {
              return {
                ...dbCourier,
                lat: existing.lat,
                lng: existing.lng,
                speed: existing.speed,
                heading: existing.heading,
                status: dbCourier.status,
                lastUpdate: existing.lastUpdate || dbCourier.lastUpdate
              };
            }
            return dbCourier;
          });
        });
      }
    } catch (err) {
      console.error("[CouriersContext] Erro ao buscar entregadores:", err);
    }
    if (!silent) setLoadingCouriers(false);
  }, [tenantId]);

  const updateCourierLocalState = useCallback((id: string, data: Partial<Courier>) => {
    setCouriers(prev => prev.map(c => c.id === id ? { ...c, ...data } : c));
  }, []);

  // WebSocket Connection
  useEffect(() => {
    if (!tenantId) return;
    let active = true;

    refreshCouriers().then(() => {
      if (!active) return;

      try {
        const socketUrl = typeof window !== 'undefined' ? window.location.origin : "http://localhost:3002";
        const socket = io(socketUrl, {
          reconnection: true,
          reconnectionAttempts: Infinity,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 5000,
          timeout: 10000
        });
        socketRef.current = socket;

        socket.on("connect", () => {
          console.log("[CouriersContext] Socket conectado:", socket.id);
          setSocketConnected(true);
          socket.emit("join_tenant", tenantId);
        });

        socket.on("disconnect", () => {
          console.log("[CouriersContext] Socket desconectado");
          setSocketConnected(false);
        });

        socket.on("initial_locations", (locations: any[]) => {
          if (!active) return;
          setCouriers(prev => prev.map(c => {
            const loc = locations.find((l: any) => l.id === c.id);
            if (loc) {
              return {
                ...c,
                lat: loc.lat,
                lng: loc.lng,
                speed: loc.speed,
                heading: loc.heading,
                status: loc.status || c.status,
                lastUpdate: loc.lastUpdate
              };
            }
            return c;
          }));
        });

        socket.on("courier_location_updated", (data: any) => {
          if (!active) return;
          setCouriers(prev => prev.map(c =>
            c.id === data.courierId ? {
              ...c,
              lat: data.lat,
              lng: data.lng,
              speed: data.speed,
              heading: data.heading,
              accuracy: data.accuracy,
              battery: data.battery,
              status: data.status || c.status,
              lastUpdate: data.lastUpdate || Date.now()
            } : c
          ));
        });

        socket.on("courier_status_updated", (data: any) => {
          if (!active) return;
          setCouriers(prev => prev.map(c =>
            c.id === data.courierId ? { ...c, status: data.status } : c
          ));
        });

      } catch (e) {
        console.warn("[CouriersContext] Falha ao conectar ao Socket.IO:", e);
      }
    });

    // Poll every 30s as fallback only
    const pollInterval = setInterval(() => {
      if (active) refreshCouriers(true);
    }, 30000);

    return () => {
      active = false;
      clearInterval(pollInterval);
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [tenantId, refreshCouriers]);

  return (
    <CouriersContext.Provider value={{ couriers, loadingCouriers, refreshCouriers, updateCourierLocalState, socketConnected }}>
      {children}
    </CouriersContext.Provider>
  );
}

export function useCouriers() {
  const context = useContext(CouriersContext);
  if (!context) {
    throw new Error("useCouriers must be used within a CouriersProvider");
  }
  return context;
}
