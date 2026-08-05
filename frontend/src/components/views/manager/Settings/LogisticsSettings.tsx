"use client";

import React, { useState } from "react";
import { Settings, Neighborhood, DistanceRule, PolygonRule } from "@/contexts/SettingsContext";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Trash2, MapPin, Ruler, Map as MapIcon, Save, Info } from "lucide-react";
import dynamic from "next/dynamic";

const LogisticsMap = dynamic(() => import("./LogisticsMap"), {
  ssr: false,
  loading: () => <div className="w-full h-full min-h-[400px] bg-muted/20 animate-pulse flex items-center justify-center text-muted-foreground">Carregando mapa...</div>
});

interface LogisticsSettingsProps {
  formData: Settings;
  setFormData: React.Dispatch<React.SetStateAction<Settings>>;
  onSave: () => void;
  isSaving: boolean;
}

type TabId = 'neighborhoods' | 'radius' | 'map';

export default function LogisticsSettings({ formData, setFormData, onSave, isSaving }: LogisticsSettingsProps) {
  const [activeTab, setActiveTab] = useState<TabId>('neighborhoods');

  const handleAddNeighborhood = () => {
    setFormData(prev => ({
      ...prev,
      neighborhoods: [...prev.neighborhoods, { id: Math.random().toString(), name: "", fee: 0 }]
    }));
  };

  const handleRemoveNeighborhood = (id: string) => {
    setFormData(prev => ({
      ...prev,
      neighborhoods: prev.neighborhoods.filter(n => n.id !== id)
    }));
  };

  const handleNeighborhoodChange = (id: string, field: 'name' | 'fee', value: string | number) => {
    setFormData(prev => ({
      ...prev,
      neighborhoods: prev.neighborhoods.map(n => n.id === id ? { ...n, [field]: value } : n)
    }));
  };

  const handleAddDistanceRule = () => {
    setFormData(prev => ({
      ...prev,
      distanceRules: [...(prev.distanceRules || []), { id: Math.random().toString(), maxDistanceKm: 0, fee: 0 }].sort((a,b) => a.maxDistanceKm - b.maxDistanceKm)
    }));
  };

  const handleRemoveDistanceRule = (id: string) => {
    setFormData(prev => ({
      ...prev,
      distanceRules: prev.distanceRules.filter(d => d.id !== id)
    }));
  };

  const handleDistanceRuleChange = (id: string, field: 'maxDistanceKm' | 'fee', value: number) => {
    setFormData(prev => ({
      ...prev,
      distanceRules: prev.distanceRules.map(d => d.id === id ? { ...d, [field]: value } : d).sort((a,b) => a.maxDistanceKm - b.maxDistanceKm)
    }));
  };

  return (
    <motion.div key="logistics" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} className="w-full max-w-[1600px] mx-auto transform-gpu flex flex-col h-[calc(100vh-140px)]">
      <div className="flex justify-between items-start mb-4 shrink-0">
        <div>
          <h3 className="text-[15px] font-extrabold text-foreground uppercase tracking-wide mb-2">Logística e Taxas</h3>
          <p className="text-muted-foreground text-sm">Gerencie como você cobra a entrega dos seus clientes.</p>
        </div>
        <div className="flex gap-4 items-center">
          {(!formData.storeLat || !formData.storeLng) && (
            <div className="text-xs text-rose-500 bg-rose-500/10 px-3 py-1.5 rounded-md border border-rose-500/20 font-semibold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              Configure a Latitude/Longitude na aba Geral.
            </div>
          )}
          <button onClick={onSave} disabled={isSaving} className="bg-foreground text-background px-8 py-2 min-h-[44px] rounded-md text-sm font-bold uppercase tracking-wider hover:bg-foreground/90 transition-colors disabled:opacity-70 flex items-center gap-2">
            <Save size={18} />
            {isSaving ? "Salvando..." : "Salvar Configurações"}
          </button>
        </div>
      </div>

      <div className="flex border-b border-border/50 mb-4 shrink-0">
        <button
          onClick={() => setActiveTab('neighborhoods')}
          className={`flex-1 py-3 text-sm font-bold flex items-center justify-center gap-2 transition-colors border-b-2 ${activeTab === 'neighborhoods' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'}`}
        >
          <MapPin size={18} />
          Bairros (Específico)
        </button>
        <button
          onClick={() => setActiveTab('radius')}
          className={`flex-1 py-3 text-sm font-bold flex items-center justify-center gap-2 transition-colors border-b-2 ${activeTab === 'radius' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'}`}
        >
          <Ruler size={18} />
          Raio em KM (Geral)
        </button>
        <button
          onClick={() => setActiveTab('map')}
          className={`flex-1 py-3 text-sm font-bold flex items-center justify-center gap-2 transition-colors border-b-2 ${activeTab === 'map' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'}`}
        >
          <MapIcon size={18} />
          Mapa (Áreas / Bloqueios)
        </button>
      </div>

      <div className="flex-1 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {activeTab === 'neighborhoods' && (
            <motion.div key="tab-bairros" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="h-full flex flex-col">
              <div className="flex items-center justify-between mb-3 shrink-0">
                <h4 className="text-[14px] font-bold text-foreground">Regiões Atendidas</h4>
                <button onClick={handleAddNeighborhood} className="text-[12px] font-bold text-primary flex items-center gap-1 hover:text-primary/80 transition-colors bg-primary/10 px-4 py-2 rounded-md">
                  <Plus size={14} strokeWidth={3} /> Adicionar Bairro
                </button>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4 overflow-y-auto pb-4 pr-2">
                {formData.neighborhoods.map((n) => (
                  <div key={n.id} className="flex gap-3 bg-muted/20 p-4 rounded-md border border-border/50">
                    <input 
                      type="text" 
                      placeholder="Nome do Bairro" 
                      value={n.name} 
                      onChange={(e) => handleNeighborhoodChange(n.id, 'name', e.target.value)}
                      className="flex-1 bg-muted/10 border border-border/30 rounded-md px-4 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-foreground font-medium" 
                    />
                    <div className="relative w-28 shrink-0">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-muted-foreground">R$</span>
                      <input 
                        type="number" 
                        step="0.50"
                        value={n.fee} 
                        onChange={(e) => handleNeighborhoodChange(n.id, 'fee', parseFloat(e.target.value) || 0)}
                        className="w-full pl-8 pr-3 py-2 bg-muted/10 border border-border/30 rounded-md text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-foreground font-bold" 
                      />
                    </div>
                    <button onClick={() => handleRemoveNeighborhood(n.id)} className="px-3 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 rounded-md transition-colors flex items-center justify-center shrink-0">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                {formData.neighborhoods.length === 0 && (
                  <div className="col-span-full">
                    <p className="text-sm text-muted-foreground italic">Nenhum bairro cadastrado.</p>
                  </div>
                )}
              </div>
              
              <div className="mt-4 pt-4 border-t border-border/50 shrink-0 grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 block">
                    Taxa Padrão (Fallback caso não encontre regra)
                  </label>
                  <div className="relative w-full max-w-[200px]">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[13px] font-bold text-muted-foreground">R$</span>
                    <input type="number" step="0.50" value={formData.defaultDeliveryFee} onChange={(e) => setFormData(prev => ({...prev, defaultDeliveryFee: parseFloat(e.target.value)||0}))} className="w-full bg-muted/10 border border-border/30 rounded-md pl-10 pr-4 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-foreground font-bold" />
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-2 font-medium">Aplicada se o endereço não estiver em nenhum raio, polígono ou bairro listado.</p>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'radius' && (
            <motion.div key="tab-radius" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="h-full flex gap-6">
              <div className="w-[380px] shrink-0 flex flex-col bg-card border border-border/50 rounded-xl p-5 overflow-hidden shadow-sm">
                <div className="mb-5 shrink-0">
                  <h4 className="font-bold text-[14px] text-foreground">Cadastrar Faixa de KM</h4>
                  <p className="text-[12px] text-muted-foreground mt-1 leading-snug font-medium">
                    Crie regras automáticas baseadas na distância (linha reta) da sua loja. O mapa mostrará um preview.
                  </p>
                </div>
                
                <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                  {(formData.distanceRules || []).map((rule, idx) => {
                    const prevDistance = idx === 0 ? 0 : formData.distanceRules[idx - 1].maxDistanceKm;
                    return (
                      <div key={rule.id} className="bg-muted/10 p-3 rounded-lg border border-border/40 relative group flex items-center justify-between gap-3">
                        <div className="flex-1 flex items-center gap-2">
                          <span className="text-[12px] font-medium text-muted-foreground whitespace-nowrap">De {prevDistance} até</span>
                          <input 
                            type="number" 
                            step="0.5"
                            value={rule.maxDistanceKm} 
                            onChange={(e) => handleDistanceRuleChange(rule.id, 'maxDistanceKm', parseFloat(e.target.value) || 0)}
                            className="w-14 bg-background border border-border/50 rounded px-2 py-1 text-xs text-center focus:border-primary focus:outline-none font-bold" 
                          />
                          <span className="text-[12px] font-medium text-muted-foreground">km</span>
                        </div>
                        <div className="relative w-24 shrink-0">
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-muted-foreground">R$</span>
                          <input 
                            type="number" 
                            step="0.5"
                            value={rule.fee} 
                            onChange={(e) => handleDistanceRuleChange(rule.id, 'fee', parseFloat(e.target.value) || 0)}
                            className="w-full bg-background border border-border/50 rounded pl-7 pr-2 py-1 text-sm font-bold focus:border-primary focus:outline-none" 
                          />
                        </div>
                        <button onClick={() => handleRemoveDistanceRule(rule.id)} className="text-rose-500 hover:bg-rose-500/10 p-1.5 rounded-md transition-colors shrink-0">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )
                  })}
                  {(!formData.distanceRules || formData.distanceRules.length === 0) && (
                    <div className="text-center py-8 text-sm text-muted-foreground italic border border-dashed border-border/50 rounded-lg bg-muted/5">
                      Nenhuma regra de KM configurada.
                    </div>
                  )}
                </div>
                
                <button onClick={handleAddDistanceRule} className="w-full mt-4 bg-primary text-primary-foreground py-2.5 rounded-md text-sm font-bold shadow-sm hover:bg-primary/90 transition-colors shrink-0 flex items-center justify-center gap-2">
                  <Plus size={16} /> Adicionar Faixa
                </button>
              </div>

              <div className="flex-1 rounded-xl overflow-hidden border border-border/50 relative shadow-sm">
                 <LogisticsMap formData={formData} setFormData={setFormData} mode="radius" />
              </div>
            </motion.div>
          )}

          {activeTab === 'map' && (
            <motion.div key="tab-map" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="h-full flex gap-6">
              <div className="w-[380px] shrink-0 flex flex-col bg-card border border-border/50 rounded-xl p-5 overflow-hidden shadow-sm">
                <div className="mb-5 shrink-0">
                  <h4 className="font-bold text-[14px] text-foreground">Áreas e Bloqueios</h4>
                  <p className="text-[12px] text-muted-foreground mt-1 leading-snug font-medium">
                    Desenhe no mapa as regiões com taxas específicas ou bloqueie áreas onde você não atende.
                  </p>
                </div>
                
                <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                  {(formData.polygonRules || []).map((rule) => (
                    <div key={rule.id} className={`p-3 rounded-lg border relative ${rule.type === 'BLOCK' ? 'bg-rose-500/5 border-rose-500/20' : 'bg-primary/5 border-primary/20'}`}>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${rule.type === 'BLOCK' ? 'bg-rose-500 text-white' : 'bg-primary text-primary-foreground'}`}>
                            {rule.type === 'BLOCK' ? 'Bloqueio' : 'Taxa Específica'}
                          </span>
                          <button onClick={() => {
                            setFormData(prev => ({
                              ...prev,
                              polygonRules: prev.polygonRules.filter(p => p.id !== rule.id)
                            }))
                          }} className="text-rose-500 hover:bg-rose-500/10 p-1 rounded-md transition-colors">
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <input 
                          type="text" 
                          value={rule.name}
                          placeholder="Nome da área"
                          onChange={(e) => {
                            setFormData(prev => ({
                              ...prev,
                              polygonRules: prev.polygonRules.map(p => p.id === rule.id ? { ...p, name: e.target.value } : p)
                            }))
                          }}
                          className="w-full bg-background border border-border/50 rounded px-3 py-1.5 text-sm focus:border-primary focus:outline-none font-medium"
                        />
                        {rule.type === 'FEE' && (
                          <div className="relative w-full">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-muted-foreground">R$</span>
                            <input 
                              type="number" 
                              step="0.5"
                              value={rule.fee || 0} 
                              onChange={(e) => {
                                setFormData(prev => ({
                                  ...prev,
                                  polygonRules: prev.polygonRules.map(p => p.id === rule.id ? { ...p, fee: parseFloat(e.target.value)||0 } : p)
                                }))
                              }}
                              className="w-full bg-background border border-border/50 rounded pl-8 pr-3 py-1.5 text-sm font-bold focus:border-primary focus:outline-none" 
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {(!formData.polygonRules || formData.polygonRules.length === 0) && (
                    <div className="text-center py-8 text-sm text-muted-foreground italic border border-dashed border-border/50 rounded-lg bg-muted/5">
                      Nenhuma área desenhada. <br/>Use o mapa para desenhar.
                    </div>
                  )}
                </div>
                
                <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg text-[11px] text-blue-600 dark:text-blue-400 font-medium flex gap-2 shrink-0">
                  <Info size={16} className="shrink-0 mt-0.5" />
                  <p>Para adicionar, use os botões de desenho na lateral esquerda do mapa.</p>
                </div>
              </div>

              <div className="flex-1 rounded-xl overflow-hidden border border-border/50 relative shadow-sm">
                 <LogisticsMap formData={formData} setFormData={setFormData} mode="polygon" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
