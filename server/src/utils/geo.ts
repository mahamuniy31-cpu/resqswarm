import { env } from '../config/env.js';
import type { RoadHazard, VehicleType } from '../types/domain.js';

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

/**
 * Computes minimum distance (in meters) between a point P and a polyline segment AB.
 */
function pointToSegmentMeters(
  pLat: number,
  pLng: number,
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number
): number {
  const cosLat = Math.cos(toRad(pLat));
  const ax = aLng * cosLat;
  const ay = aLat;
  const bx = bLng * cosLat;
  const by = bLat;
  const px = pLng * cosLat;
  const py = pLat;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));

  const closestLng = (ax + t * dx) / (cosLat || 1);
  const closestLat = ay + t * dy;
  return haversineDistanceKm(pLat, pLng, closestLat, closestLng) * 1000;
}

export function evaluatePolylineHazards(
  polyline: [number, number][],
  hazards: RoadHazard[]
): {
  blockingHazards: RoadHazard[];
  nearbyHazards: RoadHazard[];
  hazardPenalty: number;
} {
  const activeHazards = hazards.filter((h) => h.isActive);
  const blockingHazards: RoadHazard[] = [];
  const nearbyHazards: RoadHazard[] = [];
  let hazardPenalty = 0;

  for (const hazard of activeHazards) {
    let minMeters = Infinity;
    for (let i = 0; i < polyline.length - 1; i++) {
      const [aLat, aLng] = polyline[i];
      const [bLat, bLng] = polyline[i + 1];
      const d = pointToSegmentMeters(hazard.latitude, hazard.longitude, aLat, aLng, bLat, bLng);
      if (d < minMeters) minMeters = d;
    }

    if (minMeters <= hazard.radiusMeters) {
      if (hazard.isRoadClosed) {
        blockingHazards.push(hazard);
        hazardPenalty += hazard.severity === 'Critical' ? 45 : 30;
      } else {
        nearbyHazards.push(hazard);
        hazardPenalty += 18;
      }
    } else if (minMeters <= hazard.radiusMeters * 2.2) {
      nearbyHazards.push(hazard);
      hazardPenalty += 10;
    }
  }

  return { blockingHazards, nearbyHazards, hazardPenalty: Math.min(85, hazardPenalty) };
}

function buildCurvedFallbackPolyline(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
  detourOffsetLat = 0,
  detourOffsetLng = 0
): [number, number][] {
  const steps = 8;
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const arc = Math.sin(t * Math.PI);
    const lat = originLat + (destLat - originLat) * t + detourOffsetLat * arc;
    const lng = originLng + (destLng - originLng) * t + detourOffsetLng * arc;
    points.push([Number(lat.toFixed(5)), Number(lng.toFixed(5))]);
  }
  return points;
}

export interface CalculatedRouteOption {
  polyline: [number, number][];
  distanceKm: number;
  durationMin: number;
  routingProvider: 'OSRM' | 'Haversine-Fallback';
  blockingHazards: RoadHazard[];
  nearbyHazards: RoadHazard[];
  routeRiskScore: number;
  detourApplied: boolean;
}

export async function calculateSafeRoute(params: {
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  hazards: RoadHazard[];
  vehicleType?: VehicleType | null;
  weatherRiskScore?: number;
}): Promise<CalculatedRouteOption> {
  const { originLat, originLng, destLat, destLng, hazards, vehicleType, weatherRiskScore = 25 } = params;

  const candidates: Array<{
    polyline: [number, number][];
    distanceKm: number;
    durationMin: number;
    provider: 'OSRM' | 'Haversine-Fallback';
    detourApplied: boolean;
  }> = [];

  // Attempt live OSRM road route with alternatives
  try {
    const url = `${env.osrmBaseUrl}/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson&alternatives=true`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (res.ok) {
      const json = (await res.json()) as {
        code?: string;
        routes?: Array<{
          distance: number;
          duration: number;
          geometry: { coordinates: [number, number][] };
        }>;
      };
      if (json.code === 'Ok' && Array.isArray(json.routes)) {
        for (const r of json.routes) {
          const polyline: [number, number][] = r.geometry.coordinates.map(([lng, lat]) => [
            Number(lat.toFixed(5)),
            Number(lng.toFixed(5)),
          ]);
          candidates.push({
            polyline,
            distanceKm: Number((r.distance / 1000).toFixed(2)),
            durationMin: Math.max(4, Math.round(r.duration / 60)),
            provider: 'OSRM',
            detourApplied: false,
          });
        }
      }
    }
  } catch {
    // OSRM unreachable or timed out; fall through to Haversine fallback
  }

  // Always build Haversine direct + bypass detour candidates as deterministic fallbacks
  const directKm = haversineDistanceKm(originLat, originLng, destLat, destLng);
  const roadEstimatedKm = Number((directKm * 1.28).toFixed(2));
  const baseMinutes = Math.max(6, Math.round((roadEstimatedKm / 32) * 60));

  if (candidates.length === 0) {
    candidates.push({
      polyline: buildCurvedFallbackPolyline(originLat, originLng, destLat, destLng, 0.004, -0.004),
      distanceKm: roadEstimatedKm,
      durationMin: baseMinutes,
      provider: 'Haversine-Fallback',
      detourApplied: false,
    });
  }

  // Add hazard-avoiding bypass corridors (north-east & south-west arcs) if any hazard hits the primary route
  const primaryCheck = evaluatePolylineHazards(candidates[0].polyline, hazards);
  if (primaryCheck.blockingHazards.length > 0) {
    candidates.push(
      {
        polyline: buildCurvedFallbackPolyline(originLat, originLng, destLat, destLng, 0.022, 0.018),
        distanceKm: Number((roadEstimatedKm * 1.22).toFixed(2)),
        durationMin: Math.round(baseMinutes * 1.25) + 4,
        provider: 'Haversine-Fallback',
        detourApplied: true,
      },
      {
        polyline: buildCurvedFallbackPolyline(originLat, originLng, destLat, destLng, -0.02, -0.022),
        distanceKm: Number((roadEstimatedKm * 1.26).toFixed(2)),
        durationMin: Math.round(baseMinutes * 1.3) + 5,
        provider: 'Haversine-Fallback',
        detourApplied: true,
      }
    );
  }

  // Score every candidate on travel time, distance, hazard proximity, road closure, and vehicle suitability
  const vehiclePenalty =
    vehicleType === 'Heavy truck' && weatherRiskScore > 70
      ? 12
      : vehicleType === 'Utility vehicle'
      ? -6
      : vehicleType === 'Ambulance'
      ? -4
      : 0;

  let best: CalculatedRouteOption | null = null;
  let bestScore = Infinity;

  for (const cand of candidates) {
    const evalResult = evaluatePolylineHazards(cand.polyline, hazards);
    const routeRiskScore = Math.max(
      5,
      Math.min(
        99,
        Math.round(weatherRiskScore * 0.35 + evalResult.hazardPenalty + Math.max(0, vehiclePenalty))
      )
    );
    const compositeCost =
      cand.durationMin * 1.2 +
      cand.distanceKm * 0.8 +
      evalResult.blockingHazards.length * 120 +
      routeRiskScore * 0.9;

    if (compositeCost < bestScore) {
      bestScore = compositeCost;
      best = {
        polyline: cand.polyline,
        distanceKm: cand.distanceKm,
        durationMin: cand.durationMin,
        routingProvider: cand.provider,
        blockingHazards: evalResult.blockingHazards,
        nearbyHazards: evalResult.nearbyHazards,
        routeRiskScore,
        detourApplied: cand.detourApplied,
      };
    }
  }

  return best!;
}
