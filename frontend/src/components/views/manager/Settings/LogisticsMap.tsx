"use client";

import React, { useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle, FeatureGroup, Polygon, Tooltip } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-draw/dist/leaflet.draw.css";
import L from "leaflet";
import { Settings, PolygonRule } from "@/contexts/SettingsContext";
import { EditControl } from "react-leaflet-draw";

// Fix for default marker icons in Next.js
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface LogisticsMapProps {
  formData: Settings;
  setFormData: React.Dispatch<React.SetStateAction<Settings>>;
  mode: 'radius' | 'polygon';
  /** Controls whether newly drawn polygons are 'FEE' or 'BLOCK'. Defaults to 'FEE'. */
  drawType?: 'FEE' | 'BLOCK';
}

export default function LogisticsMap({ formData, setFormData, mode, drawType = 'FEE' }: LogisticsMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  // Keep a ref so the onCreated closure always sees the latest drawType
  const drawTypeRef = useRef(drawType);
  useEffect(() => { drawTypeRef.current = drawType; }, [drawType]);

  const center: [number, number] = formData.storeLat && formData.storeLng
    ? [formData.storeLat, formData.storeLng]
    : [-3.1019, -60.025]; // Default Manaus

  const onCreated = (e: any) => {
    const { layerType, layer } = e;
    if (layerType === 'polygon') {
      const latlngs = layer.getLatLngs()[0].map((ll: any) => [ll.lat, ll.lng]);
      const type = drawTypeRef.current;

      const newRule: PolygonRule = {
        id: Math.random().toString(),
        name: type === 'BLOCK'
          ? `Área Bloqueada ${(formData.polygonRules || []).filter(r => r.type === 'BLOCK').length + 1}`
          : `Nova Área ${(formData.polygonRules || []).filter(r => r.type === 'FEE').length + 1}`,
        type,
        fee: 0,
        coordinates: JSON.stringify(latlngs),
      };

      setFormData(prev => ({
        ...prev,
        polygonRules: [...(prev.polygonRules || []), newRule],
      }));

      // Remove the transient layer — we re-render it from React state
      layer.remove();
    }
  };

  const colors = ["#0068ff", "#f97316", "#eab308", "#22c55e", "#a855f7", "#06b6d4"];

  return (
    <div className="w-full h-full relative z-0">
      <MapContainer
        center={center}
        zoom={13}
        className="w-full h-full"
        ref={mapRef}
        zoomControl={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {formData.storeLat && formData.storeLng && (
          <Marker position={[formData.storeLat, formData.storeLng]}>
            <Popup>Sua Loja</Popup>
          </Marker>
        )}

        {mode === 'radius' && formData.storeLat && formData.storeLng && (
          <>
            {(formData.distanceRules || []).map((rule, idx) => (
              <Circle
                key={rule.id}
                center={[formData.storeLat!, formData.storeLng!]}
                radius={rule.maxDistanceKm * 1000}
                pathOptions={{
                  color: colors[idx % colors.length],
                  fillColor: colors[idx % colors.length],
                  fillOpacity: 0.1,
                  weight: 2,
                }}
              >
                <Tooltip direction="right" permanent={false} opacity={0.9}>
                  <div style={{ fontWeight: 700 }}>Até {rule.maxDistanceKm}km</div>
                  <div>Taxa: R$ {rule.fee?.toFixed(2)}</div>
                </Tooltip>
              </Circle>
            ))}
          </>
        )}

        {mode === 'polygon' && (
          <FeatureGroup>
            <EditControl
              position="topleft"
              onCreated={onCreated}
              draw={{
                rectangle: false,
                circle: false,
                circlemarker: false,
                marker: false,
                polyline: false,
                polygon: {
                  allowIntersection: false,
                  drawError: {
                    color: '#e1e100',
                    message: 'Polígonos não podem cruzar bordas!',
                  },
                  shapeOptions: {
                    color: drawType === 'BLOCK' ? '#ef4444' : '#0068ff',
                    fillColor: drawType === 'BLOCK' ? '#ef4444' : '#0068ff',
                  },
                },
              }}
              edit={{ edit: false, remove: false }}
            />
          </FeatureGroup>
        )}

        {/* Render saved polygons */}
        {(formData.polygonRules || []).map((rule, idx) => {
          let positions: [number, number][] = [];
          try { positions = JSON.parse(rule.coordinates); } catch (e) {}
          if (positions.length === 0) return null;

          const isBlock = rule.type === 'BLOCK';
          const color = isBlock ? '#ef4444' : colors[(idx) % colors.length];

          return (
            <Polygon
              key={rule.id}
              positions={positions}
              pathOptions={{
                color,
                fillColor: color,
                fillOpacity: isBlock ? 0.25 : 0.15,
                weight: isBlock ? 2.5 : 2,
                dashArray: isBlock ? '6 4' : undefined,
              }}
            >
              <Tooltip direction="center" sticky opacity={0.9}>
                <div style={{ fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {isBlock ? '🚫 ' : '💰 '}{rule.name}
                </div>
              </Tooltip>
              <Popup>
                <div style={{ minWidth: 160, fontSize: 13 }}>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>{rule.name}</div>
                  <div style={{ color: '#888', marginBottom: 8 }}>
                    {isBlock ? '🚫 Área Bloqueada' : `💰 Taxa: R$ ${rule.fee?.toFixed(2)}`}
                  </div>
                  <button
                    style={{ display: 'block', width: '100%', marginBottom: 4, padding: '4px 8px', background: '#e4e4e7', color: '#18181b', borderRadius: 4, border: 'none', cursor: 'pointer', fontWeight: 700 }}
                    onClick={e => {
                      e.stopPropagation();
                      setFormData(prev => ({
                        ...prev,
                        polygonRules: prev.polygonRules.map(p =>
                          p.id === rule.id ? { ...p, type: isBlock ? 'FEE' : 'BLOCK' } : p
                        ),
                      }));
                    }}
                  >
                    {isBlock ? '✅ Converter para Taxa' : '🚫 Converter para Bloqueio'}
                  </button>
                  <button
                    style={{ display: 'block', width: '100%', padding: '4px 8px', background: '#ef4444', color: '#fff', borderRadius: 4, border: 'none', cursor: 'pointer', fontWeight: 700 }}
                    onClick={e => {
                      e.stopPropagation();
                      setFormData(prev => ({
                        ...prev,
                        polygonRules: prev.polygonRules.filter(p => p.id !== rule.id),
                      }));
                    }}
                  >
                    🗑 Excluir Área
                  </button>
                </div>
              </Popup>
            </Polygon>
          );
        })}
      </MapContainer>
    </div>
  );
}
