"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Bike, Tag, Clock } from "lucide-react";

// ─── CUSTOM ICONS ────────────────────────────────────────
const storeIcon = typeof window !== "undefined"
  ? L.divIcon({
      className: "",
      html: `<div style="display:flex;align-items:center;justify-content:center;width:48px;height:48px;background:linear-gradient(135deg,#0068ff,#6366f1);border-radius:50%;border:3px solid #fff;box-shadow:0 4px 20px rgba(0,104,255,0.6)">
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/><path d="M9 9h.01"/><path d="M9 13h.01"/><path d="M9 17h.01"/></svg>
      </div>`,
      iconSize: [48, 48],
      iconAnchor: [24, 24],
      popupAnchor: [0, -24]
    })
  : undefined;

const createCourierIcon = (status: string, heading: number = 0, name: string = '') => {
  if (typeof window === "undefined") return undefined;

  const colors: Record<string, { fill: string; shadow: string }> = {
    AVAILABLE: { fill: '#0068ff', shadow: 'rgba(0,104,255,0.8)' },
    DELIVERING: { fill: '#f97316', shadow: 'rgba(249,115,22,0.8)' },
    PARADO: { fill: '#0068ff', shadow: 'rgba(0,104,255,0.8)' },
    OFFLINE: { fill: '#71717a', shadow: 'rgba(113,113,122,0.5)' },
  };

  const c = colors[status] || colors.OFFLINE;
  const displayName = name || '?';

  return L.divIcon({
    className: "",
    html: `<div style="position:relative; width:40px; height:40px; display:flex; align-items:center; justify-content:center; background: ${c.fill}; border-radius: 50%; border: 3px solid white; box-shadow: 0px 4px 8px ${c.shadow};">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm-3 11.5V14l-3-3 4-3 2 3h2"/>
        </svg>
      <div style="position:absolute;top:-12px;left:50%;transform:translateX(-50%);background:#18181b;color:#fff;font-size:10px;font-weight:800;padding:2px 8px;border-radius:8px;border:1px solid #333;white-space:nowrap;letter-spacing:0.3px;z-index:10;box-shadow:0 2px 4px rgba(0,0,0,0.3);">${displayName}</div>
    </div>`,
    iconSize: [40, 48],
    iconAnchor: [20, 24],
    popupAnchor: [0, -24]
  });
};

// ─── ANIMATED MARKER (60fps interpolation) ───────────────
function AnimatedMarker({ courier, isSelected, onSelect }: { courier: any; isSelected: boolean; onSelect: (id: string) => void }) {
  const markerRef = useRef<any>(null);
  const [heading, setHeading] = useState(courier.heading || 0);
  const [isMarkerReady, setIsMarkerReady] = useState(false);

  const prevPos = useRef<[number, number]>([Number(courier.lat), Number(courier.lng)]);
  const animFrameRef = useRef<number>(0);

  useEffect(() => {
    setIsMarkerReady(true);
  }, []);

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;

    const startPos = prevPos.current;
    const endPos: [number, number] = [Number(courier.lat), Number(courier.lng)];

    // Skip if same position
    if (Math.abs(startPos[0] - endPos[0]) < 0.000001 && Math.abs(startPos[1] - endPos[1]) < 0.000001) return;

    // Calculate heading (bearing)
    const dLng = (endPos[1] - startPos[1]) * Math.PI / 180;
    const lat1 = startPos[0] * Math.PI / 180;
    const lat2 = endPos[0] * Math.PI / 180;
    const y = Math.sin(dLng) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    const brng = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    setHeading(brng);

    // Cancel any ongoing animation
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

    // 60fps interpolation with easeOutQuad
    const duration = 1200;
    const startTime = performance.now();

    function animate(time: number) {
      const elapsed = time - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const ease = progress * (2 - progress); // easeOutQuad

      const currentLat = startPos[0] + (endPos[0] - startPos[0]) * ease;
      const currentLng = startPos[1] + (endPos[1] - startPos[1]) * ease;

      marker.setLatLng([currentLat, currentLng]);

      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(animate);
      } else {
        prevPos.current = endPos;
      }
    }

    animFrameRef.current = requestAnimationFrame(animate);

    return () => { if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current); };
  }, [courier.lat, courier.lng]);

  // Determine visual status
  let visualStatus = courier.status;
  if (courier.status === 'AVAILABLE' && (courier.speed === null || courier.speed === 0 || courier.speed === undefined)) {
    visualStatus = 'PARADO';
  }

  const icon = useMemo(
    () => createCourierIcon(visualStatus, heading, courier.name),
    [visualStatus, heading, courier.name]
  );
  if (!icon) return null;

  const speedKmh = courier.speed ? Math.round(courier.speed * 3.6) : 0;
  const lastUpdateStr = courier.lastUpdate
    ? new Date(typeof courier.lastUpdate === 'string' ? courier.lastUpdate : courier.lastUpdate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '—';

  return (
    <Marker
      ref={markerRef}
      position={prevPos.current}
      icon={icon}
      eventHandlers={{ click: () => onSelect(courier.id) }}
    >
      {isMarkerReady && (
        <Popup>
          <div className="p-3 min-w-[200px] font-sans flex flex-col gap-3">
          
          {/* Header */}
          <div className="flex items-center gap-3 border-b border-zinc-200 pb-3">
            <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center border border-blue-100">
              <Bike size={18} className="text-blue-600" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-zinc-900">{courier.name}</h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className={`w-2 h-2 rounded-full ${visualStatus === 'AVAILABLE' ? 'bg-blue-500 shadow-[0_0_6px_rgba(0,104,255,0.4)]' : visualStatus === 'DELIVERING' ? 'bg-orange-500 shadow-[0_0_6px_rgba(249,115,22,0.4)]' : visualStatus === 'OFFLINE' ? 'bg-zinc-500' : 'bg-blue-500'}`} />
                <span className={`text-[10px] font-bold uppercase tracking-wider ${visualStatus === 'AVAILABLE' ? 'text-blue-600' : visualStatus === 'DELIVERING' ? 'text-orange-600' : visualStatus === 'OFFLINE' ? 'text-zinc-600' : 'text-blue-600'}`}>
                  {visualStatus === 'AVAILABLE' ? 'Disponível' : visualStatus === 'DELIVERING' ? 'Em Entrega' : visualStatus === 'OFFLINE' ? 'Offline' : 'Parado'}
                </span>
              </div>
            </div>
          </div>

          {/* Details */}
          <div className="flex flex-col gap-2">
            {courier.licensePlate && (
              <div className="flex items-center gap-2 text-xs text-zinc-600 bg-zinc-50 p-2 rounded-lg border border-zinc-200">
                <Tag size={14} className="text-zinc-400" />
                <span className="font-mono font-medium">{courier.licensePlate}</span>
              </div>
            )}
            <div className="flex items-center gap-2 text-xs text-zinc-600 bg-zinc-50 p-2 rounded-lg border border-zinc-200">
              <Clock size={14} className="text-zinc-400" />
              <span className="font-medium">{lastUpdateStr}</span>
            </div>
          </div>

          </div>
        </Popup>
      )}
    </Marker>
  );
}

// ─── MAP FLY CONTROLLER ──────────────────────────────────
function MapController({ center, selectedCourier }: { center: [number, number]; selectedCourier?: any }) {
  const map = useMap();
  const prevCenter = useRef(center);

  useEffect(() => {
    if (selectedCourier && selectedCourier.lat && selectedCourier.lng) {
      map.flyTo([selectedCourier.lat, selectedCourier.lng], 17, { animate: true, duration: 1 });
    } else if (prevCenter.current[0] !== center[0] || prevCenter.current[1] !== center[1]) {
      map.flyTo(center, 15, { animate: true, duration: 1 });
      prevCenter.current = center;
    }
  }, [center, selectedCourier, map]);

  return null;
}

// ─── MAP LAYERS WRAPPER (Handles Leaflet mount safety) ──
function MapLayersWrapper({ mapCenter, couriers, selectedCourierId, onSelectCourier, storeLocation, selectedCourier, visibleCouriers }: any) {
  const map = useMap();
  const [ready, setReady] = useState(false);
  const [popupsReady, setPopupsReady] = useState(false);

  useEffect(() => {
    if (map) {
      const timer = setTimeout(() => setReady(true), 50);
      return () => clearTimeout(timer);
    }
  }, [map]);

  useEffect(() => {
    if (ready) {
      const timer = setTimeout(() => setPopupsReady(true), 100);
      return () => clearTimeout(timer);
    }
  }, [ready]);

  if (!ready) return null;

  return (
    <>
      <TileLayer
        attribution='&copy; <a href="https://carto.com/attributions">CARTO</a>'
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      />

      <MapController center={mapCenter} selectedCourier={selectedCourier} />

      {/* Store Marker */}
      {storeIcon && (
        <Marker position={storeLocation} icon={storeIcon}>
          {popupsReady && (
            <Popup>
              <div style={{ textAlign: 'center', padding: '6px 0', fontFamily: 'system-ui' }}>
                <strong style={{ fontSize: '14px' }}>🏢 Seu Estabelecimento</strong><br/>
                <span style={{ fontSize: '11px', color: '#888' }}>Ponto central de operações</span>
              </div>
            </Popup>
          )}
        </Marker>
      )}

      {/* Courier Markers */}
      {visibleCouriers.map((courier: any) => (
        <AnimatedMarker
          key={courier.id}
          courier={courier}
          isSelected={selectedCourierId === courier.id}
          onSelect={onSelectCourier || (() => {})}
        />
      ))}

    </>
  );
}

// ─── MAIN MAP COMPONENT ─────────────────────────────────
interface CouriersMapProps {
  mapCenter: [number, number];
  couriers: any[];
  selectedCourierId?: string | null;
  onSelectCourier?: (id: string) => void;
  storeLocation: [number, number];
}

export default function CouriersMap({ mapCenter, couriers, selectedCourierId, onSelectCourier, storeLocation }: CouriersMapProps) {
  const selectedCourier = useMemo(
    () => selectedCourierId ? couriers.find(c => c.id === selectedCourierId) : undefined,
    [selectedCourierId, couriers]
  );

  const visibleCouriers = useMemo(
    () => couriers.filter(c => c.lat != null && c.lng != null),
    [couriers]
  );

  return (
    <MapContainer
      key={`${storeLocation[0]}-${storeLocation[1]}`}
      center={storeLocation}
      zoom={15}
      style={{ height: "100%", width: "100%", zIndex: 0, background: "#09090b" }}
      zoomControl={false}
    >
      <MapLayersWrapper
        mapCenter={mapCenter}
        couriers={couriers}
        selectedCourierId={selectedCourierId}
        onSelectCourier={onSelectCourier}
        storeLocation={storeLocation}
        selectedCourier={selectedCourier}
        visibleCouriers={visibleCouriers}
      />
    </MapContainer>
  );
}
