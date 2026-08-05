"use client";

import { createContext, useContext, useState, ReactNode, useCallback } from "react";
import { getSettings, updateSettingsData } from "@/app/actions";
import { useEffect } from "react";
import { useSession } from "@/contexts/SessionContext";

export interface Neighborhood {
  id: string;
  name: string;
  fee: number;
}

export interface TableInfo {
  id: string;
  name: string; // e.g., "01", "02", "Mesa Jardim"
}

export interface DistanceRule {
  id: string;
  maxDistanceKm: number;
  fee: number;
}

export interface PolygonRule {
  id: string;
  name: string;
  type: 'FEE' | 'BLOCK';
  fee?: number;
  coordinates: string; // JSON string of [lat, lng] array
}

export interface DailySchedule {
  dayOfWeek: number;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export interface Settings {
  storeName: string;
  storeLogo: string;
  storeBanner: string;
  storeAddress: string;
  storePhone: string;
  pixKey: string;
  bankName: string;
  bankAgency: string;
  bankAccount: string;
  mpAccessToken?: string;
  mpPublicKey?: string;
  neighborhoods: Neighborhood[];
  defaultDeliveryFee: number;
  autoAcceptOrders: boolean;
  printAutomatically: boolean;
  activePrinter: string;
  schedule: DailySchedule[];
  manualOverride: boolean;
  manualStatus: 'OPEN' | 'CLOSED';
  audioAlerts: boolean;
  whatsapp?: {
    whatsappStatus: string;
    whatsappNumber: string | null;
    whatsappQrCode: string | null;
  };
  tables?: TableInfo[];
  storeLat?: number | null;
  storeLng?: number | null;
  distanceRules: DistanceRule[];
  polygonRules: PolygonRule[];
  cnpj?: string | null;
  courierNotice?: string | null;
  printCopies: number;
  printLogo: boolean;
  storeCep?: string | null;
  storeNeighborhood?: string | null;
  storeCityState?: string | null;
  bannerBgColor?: string | null;
  timezone: string;
  minDeliveryTime: number;
  maxDeliveryTime: number;
  activeOrderTypeDelivery: boolean;
  activeOrderTypeTakeaway: boolean;
  activeOrderTypeLocal: boolean;
  halfHalfPricing: string;
  acceptedPaymentCredit: boolean;
  acceptedPaymentDebit: boolean;
  acceptedPaymentCash: boolean;
  acceptedPaymentPixMachine: boolean;
  acceptedPaymentPixOnline: boolean;
}

interface SettingsContextType {
  settings: Settings;
  updateSettings: (updates: Partial<Settings>, skipDb?: boolean) => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

const DEFAULT_SETTINGS: Settings = {
  storeName: '', storeLogo: '', storeBanner: '', storeAddress: '',
  storePhone: '', pixKey: '', bankName: '', bankAgency: '', bankAccount: '',
  neighborhoods: [], defaultDeliveryFee: 0, autoAcceptOrders: false,
  printAutomatically: false, activePrinter: '', schedule: [],
  manualOverride: false, manualStatus: 'OPEN', audioAlerts: true,
  distanceRules: [], polygonRules: [],
  printCopies: 1, printLogo: false, timezone: 'America/Manaus',
  minDeliveryTime: 40, maxDeliveryTime: 60,
  activeOrderTypeDelivery: true, activeOrderTypeTakeaway: true, activeOrderTypeLocal: true,
  halfHalfPricing: 'HIGHEST',
  acceptedPaymentCredit: true, acceptedPaymentDebit: true, acceptedPaymentCash: true,
  acceptedPaymentPixMachine: true, acceptedPaymentPixOnline: false
};

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { user, publicTenantId } = useSession();
  const tenantId = user?.tenantId || publicTenantId;
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  useEffect(() => {
    if (!tenantId) {
      setSettings(DEFAULT_SETTINGS);
      return;
    }
    getSettings(tenantId).then((res) => {
      const localAudio = typeof window !== 'undefined' ? localStorage.getItem('audioAlerts') : null;
      const audioAlerts = localAudio !== null ? localAudio === 'true' : true;
      
      if (res.success && res.data) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...res.data,
          manualStatus: res.data.manualStatus as 'OPEN' | 'CLOSED',
          storeLogo: res.data.storeLogo || '',
          storeBanner: res.data.storeBanner || '',
          neighborhoods: res.data.neighborhoods?.map((n: any) => ({ id: n.id, name: n.name, fee: n.fee })) ?? [],
          schedule: res.data.schedule?.map((s: any) => ({ dayOfWeek: s.dayOfWeek, isOpen: s.isOpen, openTime: s.openTime, closeTime: s.closeTime })) ?? [],
          distanceRules: res.data.distanceRules?.map((d: any) => ({ id: d.id, maxDistanceKm: d.maxDistanceKm, fee: d.fee })) ?? [],
          polygonRules: res.data.polygonRules?.map((p: any) => ({ id: p.id, name: p.name, type: p.type, fee: p.fee, coordinates: p.coordinates })) ?? [],
          storeLat: res.data.storeLat,
          storeLng: res.data.storeLng,
          audioAlerts,
          whatsapp: res.data.whatsapp
        });
      } else {
        setSettings({ ...DEFAULT_SETTINGS, audioAlerts, whatsapp: undefined });
      }
    }).catch(console.error);
  }, [tenantId]);

  const updateSettings = useCallback(async (updates: Partial<Settings>, skipDb: boolean = false) => {
    if (!settings || !tenantId) return;
    
    if (updates.audioAlerts !== undefined && typeof window !== 'undefined') {
      localStorage.setItem('audioAlerts', String(updates.audioAlerts));
    }
    
    setSettings(prev => ({ ...prev, ...updates }));
    
    if (skipDb) return; // Se for atualização puramente visual (ex: status do whatsapp), ignora o DB

    const merged = { ...settings, ...updates };
    try {
      const res = await updateSettingsData(tenantId, merged);
      if (!res.success) {
        setSettings(settings);
        alert("Erro ao salvar configurações: " + res.error);
      }
    } catch (e) {
      setSettings(settings);
    }
  }, [settings, tenantId]);

  return (
    <SettingsContext.Provider value={{ settings, updateSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
