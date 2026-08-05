"use client";

import React, { useEffect, useRef } from "react";

interface LocationMapProps {
  lat: number | null | undefined;
  lng: number | null | undefined;
  onPositionChange: (lat: number, lng: number) => void;
}

// Default center: Manaus, AM
const DEFAULT_LAT = -3.1019;
const DEFAULT_LNG = -60.025;

export default function LocationMap({ lat, lng, onPositionChange }: LocationMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !mapContainerRef.current) return;

    const container = mapContainerRef.current as any;

    // Guard: Leaflet stamps a _leaflet_id on the DOM element after init.
    // If it already exists (React Strict Mode double-invoke or HMR), skip.
    if (container._leaflet_id) return;

    const initLat = lat && !isNaN(lat) ? lat : DEFAULT_LAT;
    const initLng = lng && !isNaN(lng) ? lng : DEFAULT_LNG;

    import("leaflet").then(L => {
      // Fix default icon paths (common Next.js / webpack issue with Leaflet)
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      // Double-check the container hasn't been initialized while the import was loading
      if (container._leaflet_id) return;

      const map = L.map(container, {
        center: [initLat, initLng],
        zoom: 15,
        zoomControl: true,
        scrollWheelZoom: true,
        attributionControl: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      const marker = L.marker([initLat, initLng], { draggable: true }).addTo(map);

      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        onPositionChange(pos.lat, pos.lng);
      });

      map.on("click", (e: any) => {
        marker.setLatLng(e.latlng);
        onPositionChange(e.latlng.lat, e.latlng.lng);
      });

      mapRef.current = map;
      markerRef.current = marker;
      
      // Ensure the map renders correctly after initialization
      setTimeout(() => {
        map.invalidateSize();
      }, 0);

    }).catch(console.error);

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
        // Clear Leaflet's stamp so a remount can re-initialize cleanly
        delete container._leaflet_id;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update marker when lat/lng props change externally (e.g., after CEP lookup)
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    if (lat == null || lng == null || isNaN(lat) || isNaN(lng)) return;
    markerRef.current.setLatLng([lat, lng]);
    mapRef.current.setView([lat, lng], 16, { animate: true });
  }, [lat, lng]);

  return (
    <>
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <div
        ref={mapContainerRef}
        className="w-full h-[220px] rounded-lg border border-border/40 overflow-hidden shadow-inner"
        style={{ zIndex: 0 }}
      />
    </>
  );
}
