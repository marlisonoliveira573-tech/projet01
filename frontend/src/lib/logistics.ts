import { Settings, DistanceRule, PolygonRule } from "@/contexts/SettingsContext";

function deg2rad(deg: number) {
  return deg * (Math.PI / 180);
}

function getDistanceFromLatLonInKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371; // Radius of the earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function isPointInPolygon(point: [number, number], vs: [number, number][]) {
  const x = point[0], y = point[1];
  let inside = false;
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    const xi = vs[i][0], yi = vs[i][1];
    const xj = vs[j][0], yj = vs[j][1];
    const intersect = ((yi > y) != (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

export type LogisticsResult = 
  | { success: true; fee: number; method: 'POLYGON' | 'DISTANCE' | 'NEIGHBORHOOD' | 'DEFAULT'; message: string }
  | { success: false; reason: 'BLOCKED' | 'NOT_FOUND' | 'ERROR'; message: string };

export async function calculateDelivery(
  address: string,
  settings: Settings,
  neighborhoodName?: string
): Promise<LogisticsResult> {
  // 1. Try to geocode
  try {
    if (!settings.storeLat || !settings.storeLng) {
      // Fallback to text matching if no lat/lng configured
      if (neighborhoodName) {
        const n = settings.neighborhoods.find(x => x.name.toLowerCase() === neighborhoodName.toLowerCase());
        if (n) return { success: true, fee: n.fee, method: 'NEIGHBORHOOD', message: `Taxa do Bairro: ${n.name}` };
      }
      return { success: true, fee: settings.defaultDeliveryFee, method: 'DEFAULT', message: "Taxa Padrão Aplicada" };
    }

    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=br&limit=1&q=${encodeURIComponent(address)}`, {
      headers: { 'User-Agent': 'GestorJet/1.0' }
    });
    const data = await res.json();
    
    if (!data || data.length === 0) {
      if (neighborhoodName) {
        const n = settings.neighborhoods.find(x => x.name.toLowerCase() === neighborhoodName.toLowerCase());
        if (n) return { success: true, fee: n.fee, method: 'NEIGHBORHOOD', message: `Bairro (Sem Mapa): ${n.name}` };
      }
      return { success: false, reason: 'NOT_FOUND', message: "Endereço não localizado pelo mapa e sem bairro correspondente." };
    }

    const targetLat = parseFloat(data[0].lat);
    const targetLng = parseFloat(data[0].lon);

    // 2. Check BLOCK polygons (Highest Priority)
    for (const rule of settings.polygonRules || []) {
      if (rule.type === 'BLOCK') {
        let coords: [number, number][] = [];
        try { coords = JSON.parse(rule.coordinates); } catch(e) {}
        if (coords.length > 0 && isPointInPolygon([targetLat, targetLng], coords)) {
          return { success: false, reason: 'BLOCKED', message: `Área de Bloqueio: ${rule.name}` };
        }
      }
    }

    // 3. Check FEE polygons
    for (const rule of settings.polygonRules || []) {
      if (rule.type === 'FEE') {
        let coords: [number, number][] = [];
        try { coords = JSON.parse(rule.coordinates); } catch(e) {}
        if (coords.length > 0 && isPointInPolygon([targetLat, targetLng], coords)) {
          return { success: true, fee: rule.fee || 0, method: 'POLYGON', message: `Área: ${rule.name}` };
        }
      }
    }

    // 4. Check Neighborhood Text Match
    if (neighborhoodName) {
      const n = settings.neighborhoods.find(x => x.name.toLowerCase() === neighborhoodName.toLowerCase());
      if (n) return { success: true, fee: n.fee, method: 'NEIGHBORHOOD', message: `Bairro: ${n.name}` };
    }

    // 5. Check Distance Radius
    const distanceKm = getDistanceFromLatLonInKm(settings.storeLat, settings.storeLng, targetLat, targetLng);
    const rules = [...(settings.distanceRules || [])].sort((a,b) => a.maxDistanceKm - b.maxDistanceKm);
    for (const rule of rules) {
      if (distanceKm <= rule.maxDistanceKm) {
        return { success: true, fee: rule.fee, method: 'DISTANCE', message: `Distância: ${distanceKm.toFixed(1)}km (Até ${rule.maxDistanceKm}km)` };
      }
    }

    // 6. Default
    return { success: true, fee: settings.defaultDeliveryFee, method: 'DEFAULT', message: `Taxa Padrão Aplicada (${distanceKm.toFixed(1)}km)` };

  } catch (e) {
    return { success: false, reason: 'ERROR', message: "Erro de conexão ao calcular taxa." };
  }
}
