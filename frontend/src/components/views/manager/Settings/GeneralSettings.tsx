"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Settings } from "@/contexts/SettingsContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  Store, MapPin, Printer, Clock, Image as ImageIcon, Upload,
  Save, Copy, CheckCircle2, Link2, Search, Loader2, Bike, CreditCard,
  DollarSign, Pizza, ToggleLeft, ToggleRight, Trash2
} from "lucide-react";
import { cn } from "@/lib/utils";
import dynamic from "next/dynamic";

const LocationMap = dynamic(() => import("./LocationMap"), { ssr: false, loading: () => <div className="w-full h-[220px] bg-muted/20 animate-pulse rounded-lg flex items-center justify-center text-xs text-muted-foreground">Carregando mapa...</div> });

interface GeneralSettingsProps {
  formData: Settings;
  setFormData: React.Dispatch<React.SetStateAction<Settings>>;
  onSave: () => void;
  isSaving: boolean;
  slug: string;
  setSlug: (val: string) => void;
}

// ─── Reusable sub-components ───────────────────────────────────────────────
function SectionHeader({ icon, title }: { icon?: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-3 px-6 py-4 border-b border-border/30 bg-muted/10">
      {icon && <div className="text-blue-500">{icon}</div>}
      <h3 className="font-semibold text-[13px] uppercase tracking-widest text-foreground">{title}</h3>
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block">{children}</label>;
}

function InputBase({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        "w-full bg-muted/10 border border-border/40 rounded-md px-3 py-2 text-sm text-foreground font-medium outline-none transition-all focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 focus:bg-background placeholder:text-muted-foreground/50",
        className
      )}
    />
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────
export default function GeneralSettings({ formData, setFormData, onSave, isSaving, slug, setSlug }: GeneralSettingsProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSearchingCep, setIsSearchingCep] = useState(false);
  const [cepError, setCepError] = useState("");
  // Controls visibility of the Pix Fixo field; initialized from saved data
  const [pixFixoEnabled, setPixFixoEnabled] = useState(() => !!formData.pixKey);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target as HTMLInputElement;
    const checked = (e.target as HTMLInputElement).checked;
    setFormData(prev => ({
      ...prev,
      [name]: type === "checkbox" ? checked : type === "number" ? (parseFloat(value) || 0) : value,
    }));
  }, [setFormData]);

  const copyToClipboard = async (type: 'menu' | 'courier' = 'menu') => {
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://gestorjet.com.br';
    const url = type === 'menu' ? `${baseUrl}/r/${slug}` : `${baseUrl}/entregador/${slug}`;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        const el = document.createElement("textarea");
        el.value = url;
        el.style.position = "fixed";
        document.body.appendChild(el);
        el.focus(); el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch (e) { console.error(e); }
  };

  const compressImage = (file: File, maxSize: number): Promise<string> =>
    new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          let w = img.width, h = img.height;
          if (w > h && w > maxSize) { h *= maxSize / w; w = maxSize; }
          else if (h > maxSize) { w *= maxSize / h; h = maxSize; }
          canvas.width = w; canvas.height = h;
          canvas.getContext("2d")?.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/webp", 0.82));
        };
        if (ev.target?.result) img.src = ev.target.result as string;
      };
      reader.readAsDataURL(file);
    });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: keyof Settings, maxSize: number) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return;
    const compressed = await compressImage(file, maxSize);
    setFormData(prev => ({ ...prev, [field]: compressed }));
  };

  const handleSearchCep = async () => {
    setCepError("");
    const raw = (formData.storeCep || "").replace(/\D/g, "");
    if (raw.length !== 8) { setCepError("CEP inválido."); return; }
    setIsSearchingCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${raw}/json/`);
      const data = await res.json();
      if (data.erro) { setCepError("CEP não encontrado."); return; }

      // Geocode address
      const address = `${data.logradouro}, ${data.bairro}, ${data.localidade}, ${data.uf}, Brasil`;
      let lat: number | null = null, lng: number | null = null;
      try {
        const geo = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`, {
          headers: { "User-Agent": "GestorJet/1.0 contact@gestorjet.com.br" },
        });
        const geoData = await geo.json();
        if (geoData.length > 0) {
          lat = parseFloat(geoData[0].lat);
          lng = parseFloat(geoData[0].lon);
        }
      } catch { /* ignore geo error */ }

      setFormData(prev => ({
        ...prev,
        storeAddress: data.logradouro || prev.storeAddress,
        storeNeighborhood: data.bairro,
        storeCityState: `${data.localidade} / ${data.uf}`,
        ...(lat !== null && { storeLat: lat, storeLng: lng }),
      }));
    } catch {
      setCepError("Erro ao consultar CEP. Tente novamente.");
    } finally {
      setIsSearchingCep(false);
    }
  };

  const handleScheduleChange = (dayIndex: number, field: "isOpen" | "openTime" | "closeTime", value: boolean | string) => {
    setFormData(prev => {
      const exists = prev.schedule.some(d => d.dayOfWeek === dayIndex);
      if (!exists) return { ...prev, schedule: [...prev.schedule, { dayOfWeek: dayIndex, isOpen: false, openTime: "18:00", closeTime: "23:00", [field]: value }] };
      return { ...prev, schedule: prev.schedule.map(d => d.dayOfWeek === dayIndex ? { ...d, [field]: value } : d) };
    });
  };

  const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const DAYS_SHORT = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SAB"];

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="w-full space-y-4 pb-24">

      {/* ── Top Bar: Salvar ── */}
      <div className="flex items-center justify-end gap-3 w-full">
        <span className="text-[11px] text-muted-foreground">Lembre-se de salvar após qualquer alteração.</span>
        <button onClick={onSave} disabled={isSaving}
          className="bg-foreground text-background hover:bg-foreground/90 px-7 py-2.5 rounded-md font-bold text-[13px] flex items-center gap-2 transition-all disabled:opacity-70 shadow-sm">
          <Save size={16} /> {isSaving ? "Salvando..." : "Salvar Configurações"}
        </button>
      </div>

      {/* ── Row 1: Dados + Identidade Visual ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">

        {/* Dados da Loja */}
        <section className="bg-card border border-border/30 rounded-xl overflow-hidden shadow-sm">
          <SectionHeader icon={<Store size={16} />} title="Dados da Loja" />
          <div className="p-6 space-y-5">

            {/* Links Oficiais da Plataforma */}
            <div className="space-y-4">
              {/* Link Cardápio */}
              <div>
                <FieldLabel>Link do Cardápio Digital</FieldLabel>
                <div className="flex gap-2">
                  <div className="flex flex-1 bg-muted/10 border border-border/40 rounded-md overflow-hidden">
                    <span className="px-3 py-2 text-[11px] text-muted-foreground font-medium border-r border-border/40 bg-muted/20 flex items-center whitespace-nowrap">
                      {typeof window !== 'undefined' ? window.location.host : 'gestorjet.com.br'}/r/
                    </span>
                    <input
                      type="text" value={slug}
                      onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-"))}
                      className="flex-1 bg-transparent px-3 text-sm font-bold outline-none text-foreground"
                      placeholder="sua-loja"
                    />
                  </div>
                  <button onClick={() => copyToClipboard('menu')} className="shrink-0 bg-primary/10 text-primary hover:bg-primary/20 border border-primary/30 px-3 rounded-md transition-colors flex items-center gap-1.5 text-[12px] font-bold">
                    {copiedLink ? <CheckCircle2 size={14} /> : <Copy size={14} />}
                    Copiar
                  </button>
                </div>
              </div>

              {/* Link App do Entregador */}
              <div>
                <FieldLabel>Link do App do Entregador</FieldLabel>
                <div className="flex gap-2">
                  <div className="flex flex-1 bg-muted/10 border border-border/40 rounded-md overflow-hidden">
                    <span className="px-3 py-2 text-[11px] text-muted-foreground font-medium border-r border-border/40 bg-muted/20 flex items-center whitespace-nowrap overflow-hidden text-ellipsis">
                      {typeof window !== 'undefined' ? window.location.host : 'gestorjet.com.br'}/entregador/{slug || 'sua-loja'}
                    </span>
                  </div>
                  <button onClick={() => copyToClipboard('courier')} className="shrink-0 bg-primary/10 text-primary hover:bg-primary/20 border border-primary/30 px-3 rounded-md transition-colors flex items-center gap-1.5 text-[12px] font-bold">
                    <Copy size={14} />
                    Copiar
                  </button>
                </div>
              </div>
            </div>

            {/* Status Manual */}
            <div>
              <FieldLabel>Status da Loja (Manual)</FieldLabel>
              <div className="flex rounded-md border border-border/40 overflow-hidden">
                <button
                  onClick={() => setFormData(p => ({ ...p, manualOverride: true, manualStatus: "OPEN" }))}
                  className={cn("flex-1 py-2.5 text-[12px] font-bold flex items-center justify-center gap-2 transition-colors",
                    formData.manualOverride && formData.manualStatus === "OPEN"
                      ? "bg-blue-600/15 text-blue-600 border-r border-border/40"
                      : "text-muted-foreground hover:bg-muted/30 border-r border-border/40")}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600" /> Aberta
                </button>
                <button
                  onClick={() => setFormData(p => ({ ...p, manualOverride: true, manualStatus: "CLOSED" }))}
                  className={cn("flex-1 py-2.5 text-[12px] font-bold flex items-center justify-center gap-2 transition-colors",
                    formData.manualOverride && formData.manualStatus === "CLOSED"
                      ? "bg-rose-500/15 text-rose-600"
                      : "text-muted-foreground hover:bg-muted/30")}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Fechada
                </button>
              </div>
              {formData.manualOverride && (
                <button onClick={() => setFormData(p => ({ ...p, manualOverride: false }))} className="text-[10px] text-muted-foreground hover:text-foreground mt-1.5 underline">
                  Remover controle manual (seguir horários)
                </button>
              )}
            </div>

            {/* Nome e CNPJ */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel>Nome Fantasia</FieldLabel>
                <InputBase type="text" name="storeName" value={formData.storeName} onChange={handleChange} placeholder="Restaurante Exemplo" />
              </div>
              <div>
                <FieldLabel>CNPJ</FieldLabel>
                <InputBase type="text" name="cnpj" value={formData.cnpj || ""} onChange={handleChange} placeholder="00.000.000/0000-00" />
              </div>
            </div>

            {/* Telefone */}
            <div>
              <FieldLabel>Telefone de Atendimento</FieldLabel>
              <InputBase type="text" name="storePhone" value={formData.storePhone} onChange={handleChange} placeholder="(00) 00000-0000" />
            </div>

            {/* Impressão */}
            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-border/30">
              <div>
                <FieldLabel>Impressão de Pedidos</FieldLabel>
                <select name="printCopies" value={formData.printCopies} onChange={handleChange}
                  className="w-full bg-muted/10 border border-border/40 rounded-md px-3 py-2 text-sm font-medium outline-none focus:border-primary text-foreground">
                  <option value={0}>Não imprimir</option>
                  <option value={1}>1 via (Padrão)</option>
                  <option value={2}>2 vias</option>
                  <option value={3}>3 vias</option>
                </select>
              </div>
              <div>
                <FieldLabel>Logo no Cupom</FieldLabel>
                <select value={formData.printLogo ? "true" : "false"} onChange={e => setFormData(p => ({ ...p, printLogo: e.target.value === "true" }))}
                  className="w-full bg-muted/10 border border-border/40 rounded-md px-3 py-2 text-sm font-medium outline-none focus:border-primary text-foreground">
                  <option value="true">Imprimir logo</option>
                  <option value="false">Não imprimir</option>
                </select>
              </div>
            </div>

          </div>
        </section>

        {/* Identidade Visual */}
        <section className="bg-card border border-border/30 rounded-xl overflow-hidden shadow-sm">
          <SectionHeader icon={<ImageIcon size={16} />} title="Identidade Visual" />
          <div className="p-6 space-y-5">

            {/* Logo */}
            <div>
              <FieldLabel>Logomarca</FieldLabel>
              <div className="flex items-center gap-5">
                <div className="w-20 h-20 rounded-xl border border-border/50 bg-muted/10 overflow-hidden shrink-0 flex items-center justify-center shadow-inner relative">
                  {formData.storeLogo ? (
                    <>
                      <img src={formData.storeLogo} alt="Logo" className="w-full h-full object-contain filter grayscale opacity-45" />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                        <CheckCircle2 size={24} className="text-primary bg-zinc-950/80 rounded-full p-0.5 shadow-md" />
                      </div>
                    </>
                  ) : (
                    <ImageIcon className="text-muted-foreground/30" size={28} />
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <label className="inline-flex items-center gap-2 bg-muted/20 hover:bg-muted/40 border border-border/40 px-4 py-2 rounded-md cursor-pointer text-[12px] font-bold text-foreground transition-colors">
                    <Upload size={14} /> Enviar Imagem
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => handleImageUpload(e, "storeLogo", 400)} className="hidden" />
                  </label>
                  {formData.storeLogo && (
                    <button onClick={() => setFormData(p => ({ ...p, storeLogo: "" }))} className="inline-flex items-center gap-1.5 text-[11px] text-rose-500 hover:underline">
                      <Trash2 size={12} /> Remover logo
                    </button>
                  )}
                  <p className="text-[10px] text-muted-foreground">PNG, JPG ou WebP. Recomendado: 400×400px</p>
                </div>
              </div>
            </div>

            {/* Banner */}
            <div>
              <FieldLabel>Banner de Capa</FieldLabel>
              <div className="w-full h-28 rounded-lg border border-border/40 bg-muted/10 overflow-hidden relative group shadow-inner mb-2">
                {formData.storeBanner ? (
                  <>
                    <img src={formData.storeBanner} alt="Banner" className="w-full h-full object-cover filter grayscale opacity-45" />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <CheckCircle2 size={28} className="text-primary bg-zinc-950/80 rounded-full p-0.5 shadow-md" />
                    </div>
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-muted-foreground/40">
                    <ImageIcon size={28} />
                    <span className="text-[11px] font-medium">Sem banner</span>
                  </div>
                )}
                <label className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer z-10">
                  <span className="text-white flex items-center gap-2 text-[12px] font-bold"><Upload size={16} /> Alterar Banner</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => handleImageUpload(e, "storeBanner", 1000)} className="hidden" />
                </label>
              </div>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 bg-muted/20 hover:bg-muted/40 border border-border/40 px-3 py-1.5 rounded-md cursor-pointer text-[11px] font-bold text-foreground transition-colors">
                  <Upload size={12} /> Enviar Banner
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => handleImageUpload(e, "storeBanner", 1000)} className="hidden" />
                </label>
                {formData.storeBanner && (
                  <button onClick={() => setFormData(p => ({ ...p, storeBanner: "" }))} className="inline-flex items-center gap-1.5 text-[11px] text-rose-500 hover:underline">
                    <Trash2 size={12} /> Remover
                  </button>
                )}
              </div>

              {/* Background image */}
              <div className="mt-4 pt-4 border-t border-border/30">
                <FieldLabel>Imagem de Fundo (Banner secundário)</FieldLabel>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-10 rounded border border-border/40 bg-muted/10 overflow-hidden shrink-0 relative">
                    {formData.bannerBgColor ? (
                      <>
                        <img src={formData.bannerBgColor} alt="Fundo" className="w-full h-full object-cover filter grayscale opacity-45" />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                          <CheckCircle2 size={16} className="text-primary bg-zinc-950/80 rounded-full p-0.5 shadow-md" />
                        </div>
                      </>
                    ) : (
                      <div className="w-full h-full bg-muted/20 flex items-center justify-center"><ImageIcon size={14} className="text-muted-foreground/30" /></div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-2 bg-muted/20 hover:bg-muted/40 border border-border/40 px-3 py-1.5 rounded-md cursor-pointer text-[11px] font-bold text-foreground transition-colors">
                      <Upload size={12} /> Enviar Fundo
                      <input type="file" accept="image/png,image/jpeg,image/webp"
                        onChange={async e => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const compressed = await compressImage(file, 1200);
                          setFormData(p => ({ ...p, bannerBgColor: compressed }));
                        }}
                        className="hidden" />
                    </label>
                    {formData.bannerBgColor && (
                      <button onClick={() => setFormData(p => ({ ...p, bannerBgColor: "" }))} className="inline-flex items-center gap-1.5 text-[11px] text-rose-500 hover:underline">
                        <Trash2 size={12} /> Remover
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

          </div>
        </section>
      </div>

      {/* ── Row 2: Localização com Mapa ── */}
      <section className="bg-card border border-border/30 rounded-xl overflow-hidden shadow-sm">
        <SectionHeader icon={<MapPin size={16} />} title="Localização" />
        <div className="p-6">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

            {/* Left column: address fields */}
            <div className="space-y-4">
              <div>
                <FieldLabel>Busca por CEP</FieldLabel>
                <div className="flex gap-2">
                  <InputBase
                    type="text" name="storeCep"
                    value={formData.storeCep || ""}
                    onChange={e => {
                      setCepError("");
                      setFormData(p => ({ ...p, storeCep: e.target.value }));
                    }}
                    onKeyDown={e => e.key === "Enter" && handleSearchCep()}
                    placeholder="00000-000"
                    maxLength={9}
                    className="flex-1"
                  />
                  <button
                    onClick={handleSearchCep} disabled={isSearchingCep}
                    className="shrink-0 bg-blue-600 text-white hover:bg-blue-700 px-4 rounded-md text-[12px] font-bold transition-colors flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {isSearchingCep ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                    {isSearchingCep ? "..." : "Buscar"}
                  </button>
                </div>
                {cepError && <p className="text-[11px] text-rose-500 mt-1 font-medium">{cepError}</p>}
                <p className="text-[10px] text-muted-foreground mt-1">Digite o CEP para preencher o endereço automaticamente e posicionar no mapa.</p>
              </div>

              <div>
                <FieldLabel>Logradouro</FieldLabel>
                <InputBase type="text" name="storeAddress" value={formData.storeAddress} onChange={handleChange} placeholder="Rua / Av. / Travessa..." />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel>Bairro</FieldLabel>
                  <InputBase type="text" name="storeNeighborhood" value={formData.storeNeighborhood || ""} onChange={handleChange} placeholder="Centro" />
                </div>
                <div>
                  <FieldLabel>Cidade / UF</FieldLabel>
                  <InputBase type="text" name="storeCityState" value={formData.storeCityState || ""} onChange={handleChange} placeholder="Manaus / AM" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel>Latitude</FieldLabel>
                  <InputBase
                    type="number" step="any"
                    value={formData.storeLat ?? ""}
                    onChange={e => setFormData(p => ({ ...p, storeLat: parseFloat(e.target.value) || null }))}
                    placeholder="-3.1019"
                  />
                </div>
                <div>
                  <FieldLabel>Longitude</FieldLabel>
                  <InputBase
                    type="number" step="any"
                    value={formData.storeLng ?? ""}
                    onChange={e => setFormData(p => ({ ...p, storeLng: parseFloat(e.target.value) || null }))}
                    placeholder="-60.0250"
                  />
                </div>
              </div>
            </div>

            {/* Right column: Map */}
            <div>
              <FieldLabel>Posição no Mapa (arraste o marcador)</FieldLabel>
              <LocationMap
                lat={formData.storeLat}
                lng={formData.storeLng}
                onPositionChange={(lat, lng) => setFormData(p => ({ ...p, storeLat: lat, storeLng: lng }))}
              />
              <p className="text-[10px] text-muted-foreground mt-1.5">Arraste o marcador no mapa para ajustar a posição exata da loja.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Row 3: Horários + Operações ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">

        {/* Horários */}
        <section className="bg-card border border-border/30 rounded-xl overflow-hidden shadow-sm">
          <SectionHeader icon={<Clock size={16} />} title="Horários de Funcionamento" />
          <div className="p-6 space-y-5">
            {/* Dias rápidos */}
            <div>
              <FieldLabel>Dias Ativos Online</FieldLabel>
              <div className="flex gap-1.5 flex-wrap">
                {DAYS_SHORT.map((d, idx) => {
                  const cfg = formData.schedule.find(s => s.dayOfWeek === idx);
                  const active = cfg?.isOpen || false;
                  return (
                    <button key={idx} onClick={() => handleScheduleChange(idx, "isOpen", !active)}
                      className={cn("px-3 py-1.5 rounded-md text-[11px] font-bold transition-all",
                        active ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted/30 text-muted-foreground border border-border/40 hover:bg-muted/60")}>
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Fuso + Tempos */}
            <div className="space-y-3">
              <div>
                <FieldLabel>Região / Fuso Horário</FieldLabel>
                <select name="timezone" value={formData.timezone} onChange={handleChange}
                  className="w-full bg-muted/10 border border-border/40 rounded-md px-3 py-2 text-sm font-medium outline-none focus:border-primary text-foreground">
                  <option value="America/Sao_Paulo">Horário de Brasília (Sudeste, Sul, Nordeste)</option>
                  <option value="America/Manaus">Horário do Amazonas (AM, RR, RO)</option>
                  <option value="America/Rio_Branco">Horário do Acre</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel>Tempo Mín. Entrega (min)</FieldLabel>
                  <InputBase type="number" name="minDeliveryTime" value={formData.minDeliveryTime} onChange={handleChange} />
                </div>
                <div>
                  <FieldLabel>Tempo Máx. Entrega (min)</FieldLabel>
                  <InputBase type="number" name="maxDeliveryTime" value={formData.maxDeliveryTime} onChange={handleChange} />
                </div>
              </div>
            </div>

            {/* Tabela horária */}
            <div>
              <FieldLabel>Janela de Atendimento por Dia</FieldLabel>
              <div className="space-y-1.5">
                {DAYS.map((dayName, idx) => {
                  const cfg = formData.schedule.find(s => s.dayOfWeek === idx) || { dayOfWeek: idx, isOpen: false, openTime: "18:00", closeTime: "23:00" };
                  return (
                    <div key={idx} className={cn("flex items-center gap-3 px-3 py-2 rounded-md border transition-colors text-sm",
                      cfg.isOpen ? "border-border/40 bg-muted/5" : "border-border/20 bg-transparent opacity-50")}>
                      <span className="w-16 text-[11px] font-bold text-muted-foreground uppercase">{dayName.slice(0, 3)}</span>
                      <input type="time" value={cfg.openTime} disabled={!cfg.isOpen}
                        onChange={e => handleScheduleChange(idx, "openTime", e.target.value)}
                        className="bg-background border border-border/40 rounded px-2 py-1 text-xs font-medium outline-none focus:border-primary disabled:opacity-40" />
                      <span className="text-muted-foreground text-xs">–</span>
                      <input type="time" value={cfg.closeTime} disabled={!cfg.isOpen}
                        onChange={e => handleScheduleChange(idx, "closeTime", e.target.value)}
                        className="bg-background border border-border/40 rounded px-2 py-1 text-xs font-medium outline-none focus:border-primary disabled:opacity-40" />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Operações */}
        <section className="bg-card border border-border/30 rounded-xl overflow-hidden shadow-sm">
          <SectionHeader title="Operações & Pagamentos" />
          <div className="p-6 space-y-6">

            {/* Tipos de Pedido */}
            <div>
              <FieldLabel>Tipos de Pedido Ativos</FieldLabel>
              <div className="space-y-1.5">
                {[
                  { name: "autoAcceptOrders", label: "Aceitar pedidos automaticamente (Cardápio Digital)", value: formData.autoAcceptOrders },
                  { name: "activeOrderTypeDelivery", label: "Entrega (Delivery)", value: formData.activeOrderTypeDelivery },
                  { name: "activeOrderTypeTakeaway", label: "Retirada na Loja", value: formData.activeOrderTypeTakeaway },
                  { name: "activeOrderTypeLocal", label: "Consumir no Local", value: formData.activeOrderTypeLocal },
                ].map(item => (
                  <label key={item.name} className="flex items-center justify-between p-3 border border-border/30 rounded-md cursor-pointer hover:bg-muted/10 transition-colors group">
                    <span className="text-[13px] font-medium text-foreground">{item.label}</span>
                    <div className={cn("w-11 h-6 rounded-full relative transition-colors shrink-0 ml-3 shadow-inner border border-transparent", item.value ? "bg-blue-600" : "bg-gray-400 dark:bg-gray-600")}>
                      <div className={cn("absolute top-[2px] w-[18px] h-[18px] bg-white rounded-full shadow-md transition-transform", item.value ? "translate-x-[22px]" : "translate-x-[2px]")} />
                      <input type="checkbox" name={item.name} checked={item.value} onChange={handleChange} className="sr-only" />
                    </div>
                  </label>
                ))}
              </div>
            </div>


            {/* Pagamentos */}
            <div>
              <FieldLabel>Formas de Pagamento Aceitas</FieldLabel>
              <div className="space-y-1.5">
                {[
                  { name: "acceptedPaymentCredit", label: "Cartão de Crédito", value: formData.acceptedPaymentCredit },
                  { name: "acceptedPaymentDebit", label: "Cartão de Débito", value: formData.acceptedPaymentDebit },
                  { name: "acceptedPaymentCash", label: "Dinheiro", value: formData.acceptedPaymentCash },
                  { name: "acceptedPaymentPixMachine", label: "Pix (Maquininha)", value: formData.acceptedPaymentPixMachine },
                ].map(item => (
                  <label key={item.name} className="flex items-center justify-between p-3 border border-border/30 rounded-md cursor-pointer hover:bg-muted/10 transition-colors">
                    <span className="text-[13px] font-medium text-foreground">{item.label}</span>
                    <div className={cn("w-11 h-6 rounded-full relative transition-colors shrink-0 ml-3 shadow-inner border border-transparent", item.value ? "bg-blue-600" : "bg-gray-400 dark:bg-gray-600")}>
                      <div className={cn("absolute top-[2px] w-[18px] h-[18px] bg-white rounded-full shadow-md transition-transform", item.value ? "translate-x-[22px]" : "translate-x-[2px]")} />
                      <input type="checkbox" name={item.name} checked={item.value} onChange={handleChange} className="sr-only" />
                    </div>
                  </label>
                ))}

                {/* Pix Fixo */}
                <label
                  className="flex items-center justify-between p-3 border border-border/30 rounded-md cursor-pointer hover:bg-muted/10 transition-colors"
                  onClick={() => {
                    const next = !pixFixoEnabled;
                    setPixFixoEnabled(next);
                    if (!next) setFormData(p => ({ ...p, pixKey: "" }));
                  }}
                >
                  <span className="text-[13px] font-medium text-foreground">Pix (Chave Fixa)</span>
                  <div className={cn("w-11 h-6 rounded-full relative transition-colors shrink-0 ml-3 shadow-inner border border-transparent", pixFixoEnabled ? "bg-blue-600" : "bg-gray-400 dark:bg-gray-600")}>
                    <div className={cn("absolute top-[2px] w-[18px] h-[18px] bg-white rounded-full shadow-md transition-transform", pixFixoEnabled ? "translate-x-[22px]" : "translate-x-[2px]")} />
                  </div>
                </label>
                <AnimatePresence initial={false}>
                  {pixFixoEnabled && (
                    <motion.div
                      key="pix-fixo-field"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="px-1 pb-2 pt-1">
                        <InputBase
                          type="text"
                          name="pixKey"
                          value={formData.pixKey}
                          onChange={handleChange}
                          placeholder="Chave PIX fixa (CPF, CNPJ, telefone, e-mail ou aleatória)"
                          autoFocus
                        />
                        <p className="text-[10px] text-muted-foreground mt-1">Essa chave será exibida no checkout para o cliente pagar manualmente.</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Pix Online */}
                <label className="flex items-center justify-between p-3 border border-border/30 rounded-md cursor-pointer hover:bg-muted/10 transition-colors">
                  <span className="text-[13px] font-medium text-foreground">Pix Online (Gerado pelo Sistema)</span>
                  <div className={cn("w-11 h-6 rounded-full relative transition-colors shrink-0 ml-3 shadow-inner border border-transparent", formData.acceptedPaymentPixOnline ? "bg-blue-600" : "bg-gray-400 dark:bg-gray-600")}>
                    <div className={cn("absolute top-[2px] w-[18px] h-[18px] bg-white rounded-full shadow-md transition-transform", formData.acceptedPaymentPixOnline ? "translate-x-[22px]" : "translate-x-[2px]")} />
                    <input type="checkbox" name="acceptedPaymentPixOnline" checked={formData.acceptedPaymentPixOnline} onChange={handleChange} className="sr-only" />
                  </div>
                </label>
              </div>

              {/* Pix Online — expanded */}
              <AnimatePresence>
                {formData.acceptedPaymentPixOnline && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <div className="mt-2 p-4 border border-border/40 rounded-md bg-muted/5 space-y-3">
                      <p className="text-[11px] text-muted-foreground font-medium">Dados da conta PIX para geração automática de QR Code</p>
                      <div className="grid grid-cols-3 gap-2">
                        <InputBase type="text" name="bankName" value={formData.bankName} onChange={handleChange} placeholder="Banco" />
                        <InputBase type="text" name="bankAgency" value={formData.bankAgency} onChange={handleChange} placeholder="Agência" />
                        <InputBase type="text" name="bankAccount" value={formData.bankAccount} onChange={handleChange} placeholder="Conta" />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

          </div>
        </section>
      </div>



    </motion.div>
  );
}
