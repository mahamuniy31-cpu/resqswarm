import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import L from 'leaflet';
import {
  AlertOctagon,
  Bot,
  LocateFixed,
  Play,
  Plus,
  Truck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Circle,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { Emergency, Severity } from '../types/api';

const PUNE_CENTER: [number, number] = [18.5204, 73.8567];

function createDivIcon(bg: string, border: string, label: string) {
  return L.divIcon({
    className: 'resq-custom-marker',
    html: `<div style="background:${bg};border:2px solid ${border};color:#fff;width:28px;height:28px;border-radius:9999px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;box-shadow:0 2px 10px rgba(0,0,0,0.6);font-family:JetBrains Mono,monospace;">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

const ICONS = {
  Critical: createDivIcon('#DC2626', '#FCA5A5', 'C'),
  High: createDivIcon('#D97706', '#FDE68A', 'H'),
  Medium: createDivIcon('#0891B2', '#67E8F9', 'M'),
  Low: createDivIcon('#059669', '#6EE7B7', 'L'),
  Warehouse: createDivIcon('#0F172A', '#22D3EE', 'W'),
  Supplier: createDivIcon('#312E81', '#A5B4FC', 'S'),
  Vehicle: createDivIcon('#065F46', '#34D399', 'V'),
  Hazard: createDivIcon('#7F1D1D', '#F87171', '!'),
};

function FlyToTarget({ center }: { center: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo(center, 13, { duration: 0.8 });
    }
  }, [center, map]);
  return null;
}

export function MapPage() {
  const { canManageLogistics, canManageEmergencies } = useAuth();
  const queryClient = useQueryClient();

  const [showEmergencies, setShowEmergencies] = useState(true);
  const [showWarehouses, setShowWarehouses] = useState(true);
  const [showSuppliers, setShowSuppliers] = useState(true);
  const [showVehicles, setShowVehicles] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);
  const [showHazards, setShowHazards] = useState(true);
  const [severityFilter, setSeverityFilter] = useState<'All' | Severity>('All');
  const [flyTarget, setFlyTarget] = useState<[number, number] | null>(null);
  const [selectedEmergency, setSelectedEmergency] = useState<Emergency | null>(null);
  const [hazardModal, setHazardModal] = useState(false);

  const [hazTitle, setHazTitle] = useState('Mutha Riverside Causeway Flooded');
  const [hazLat, setHazLat] = useState(18.5042);
  const [hazLng, setHazLng] = useState(73.8415);
  const [hazSeverity, setHazSeverity] = useState<'Critical' | 'High' | 'Medium'>('High');

  const { data: emData } = useQuery({ queryKey: ['emergencies'], queryFn: api.getEmergencies });
  const { data: whData } = useQuery({ queryKey: ['warehouses'], queryFn: api.getWarehouses });
  const { data: supData } = useQuery({ queryKey: ['suppliers'], queryFn: api.getSuppliers });
  const { data: vehData } = useQuery({ queryKey: ['vehicles'], queryFn: api.getVehicles });
  const { data: delData } = useQuery({ queryKey: ['deliveries'], queryFn: api.getDeliveries });
  const { data: hazData } = useQuery({ queryKey: ['hazards'], queryFn: api.getHazards });

  const advanceSimMut = useMutation({
    mutationFn: api.advanceDeliverySimulation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
    },
  });

  const addHazardMut = useMutation({
    mutationFn: api.createHazard,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hazards'] });
      setHazardModal(false);
    },
  });

  const toggleHazardMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.toggleHazard(id, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['hazards'] }),
  });

  const orchestrateMut = useMutation({
    mutationFn: api.orchestrateEmergency,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agent-runs'] });
      queryClient.invalidateQueries({ queryKey: ['emergencies'] });
    },
  });

  const emergencies = useMemo(
    () =>
      (emData?.emergencies || []).filter(
        (e) => severityFilter === 'All' || e.severity === severityFilter
      ),
    [emData, severityFilter]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Live Pune Disaster &amp; Logistics GIS Map
          </h1>
          <p className="text-xs text-slate-400">
            Seeded Pune demonstration coordinates · Vehicle movement is explicitly simulated telemetry · Road closures reflect manual hazard registry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canManageLogistics || advanceSimMut.isPending}
            onClick={() => advanceSimMut.mutate()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-medium hover:bg-emerald-500/25 disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            Step Simulated Fleet (+25%)
          </button>

          <button
            type="button"
            disabled={!canManageLogistics}
            onClick={() => setHazardModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-medium hover:bg-red-500/25 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            Flag Road Hazard
          </button>
        </div>
      </div>

      {/* Layer Controls */}
      <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: 'Emergencies', state: showEmergencies, set: setShowEmergencies },
            { label: 'Warehouses (W)', state: showWarehouses, set: setShowWarehouses },
            { label: 'Suppliers (S)', state: showSuppliers, set: setShowSuppliers },
            { label: 'Vehicles (V · Sim)', state: showVehicles, set: setShowVehicles },
            { label: 'Delivery Routes', state: showRoutes, set: setShowRoutes },
            { label: 'Road Hazards (!)', state: showHazards, set: setShowHazards },
          ].map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => t.set(!t.state)}
              className={`px-2.5 py-1 rounded-md border transition-colors ${
                t.state
                  ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200'
                  : 'bg-[#070B14] border-slate-800 text-slate-500'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'All' | Severity)}
            className="rounded-md bg-[#070B14] border border-slate-700 px-2.5 py-1 text-xs text-slate-200"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical Only</option>
            <option value="High">High Only</option>
            <option value="Medium">Medium Only</option>
            <option value="Low">Low Only</option>
          </select>

          <select
            aria-label="Zoom to emergency"
            value=""
            onChange={(e) => {
              const em = emergencies.find((item) => item.id === e.target.value);
              if (em) {
                setFlyTarget([em.latitude, em.longitude]);
                setSelectedEmergency(em);
              }
            }}
            className="rounded-md bg-[#070B14] border border-slate-700 px-2.5 py-1 text-xs text-slate-200"
          >
            <option value="">Zoom to Emergency...</option>
            {emergencies.map((em) => (
              <option key={em.id} value={em.id}>
                {em.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Map + Side Inspector */}
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-9 h-[540px] rounded-xl overflow-hidden border border-slate-800 relative z-10">
          <MapContainer center={PUNE_CENTER} zoom={12} className="h-full w-full">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FlyToTarget center={flyTarget} />

            {/* Emergencies + Affected Circles */}
            {showEmergencies &&
              emergencies.map((em) => (
                <div key={em.id}>
                  <Circle
                    center={[em.latitude, em.longitude]}
                    radius={em.severity === 'Critical' ? 1100 : em.severity === 'High' ? 750 : 500}
                    pathOptions={{
                      color:
                        em.severity === 'Critical'
                          ? '#EF4444'
                          : em.severity === 'High'
                          ? '#F59E0B'
                          : '#22D3EE',
                      fillOpacity: 0.16,
                      weight: 1.5,
                    }}
                  />
                  <Marker
                    position={[em.latitude, em.longitude]}
                    icon={ICONS[em.severity]}
                    eventHandlers={{
                      click: () => setSelectedEmergency(em),
                    }}
                  >
                    <Popup>
                      <div className="space-y-1.5 min-w-[200px]">
                        <div className="font-bold text-xs text-white">{em.title}</div>
                        <div className="text-[11px] text-slate-300">
                          {em.severity} {em.type} · {em.status}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Affected: {em.affectedPopulation.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-cyan-300">
                          Needs:{' '}
                          {em.estimatedRequirements
                            .map((r) => `${r.quantity} ${r.category}`)
                            .join(', ') || 'Pending assessment'}
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                </div>
              ))}

            {/* Warehouses */}
            {showWarehouses &&
              (whData?.warehouses || []).map((wh) => (
                <Marker
                  key={wh.id}
                  position={[wh.latitude, wh.longitude]}
                  icon={ICONS.Warehouse}
                >
                  <Popup>
                    <div className="space-y-1 text-xs">
                      <div className="font-bold text-cyan-300">{wh.name}</div>
                      <div className="text-slate-300">Code: {wh.code}</div>
                      <div className="text-slate-400">
                        Stock: {wh.totalUnits?.toLocaleString() ?? 0} units ({wh.reservedUnits ?? 0}{' '}
                        reserved)
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}

            {/* Suppliers */}
            {showSuppliers &&
              (supData?.suppliers || []).map((sup) => (
                <Marker
                  key={sup.id}
                  position={[sup.latitude, sup.longitude]}
                  icon={ICONS.Supplier}
                >
                  <Popup>
                    <div className="space-y-1 text-xs">
                      <div className="font-bold text-indigo-300">{sup.name}</div>
                      <div className="text-slate-300">{sup.availableProducts.join(', ')}</div>
                      <div className="text-slate-400">
                        Reliability: {Math.round(sup.reliabilityScore * 100)}% ·{' '}
                        {sup.availabilityStatus}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}

            {/* Vehicles (Simulated Telemetry) */}
            {showVehicles &&
              (vehData?.vehicles || []).map((v) => (
                <Marker
                  key={v.id}
                  position={[v.latitude, v.longitude]}
                  icon={ICONS.Vehicle}
                >
                  <Popup>
                    <div className="space-y-1 text-xs">
                      <div className="font-bold text-emerald-300">
                        {v.name} ({v.registrationNumber})
                      </div>
                      <div className="text-slate-200">
                        {v.type} · Status: {v.status}
                      </div>
                      <div className="text-amber-300 text-[10px] font-mono">
                        SIMULATED TELEMETRY POSITION
                      </div>
                      <div className="text-slate-400">{v.currentLocation}</div>
                    </div>
                  </Popup>
                </Marker>
              ))}

            {/* Road Hazards */}
            {showHazards &&
              (hazData?.hazards || [])
                .filter((h) => h.isActive)
                .map((haz) => (
                  <div key={haz.id}>
                    <Circle
                      center={[haz.latitude, haz.longitude]}
                      radius={haz.radiusMeters}
                      pathOptions={{ color: '#EF4444', dashArray: '5,5', fillOpacity: 0.2 }}
                    />
                    <Marker position={[haz.latitude, haz.longitude]} icon={ICONS.Hazard}>
                      <Popup>
                        <div className="space-y-1 text-xs">
                          <div className="font-bold text-red-400">{haz.title}</div>
                          <div className="text-slate-300">
                            {haz.hazardType} · Road Closed: {haz.isRoadClosed ? 'YES' : 'NO'}
                          </div>
                          <div className="text-slate-400">Reported by {haz.reportedBy}</div>
                        </div>
                      </Popup>
                    </Marker>
                  </div>
                ))}

            {/* Delivery Route Polylines */}
            {showRoutes &&
              (delData?.deliveries || [])
                .filter((d) => !['Cancelled'].includes(d.status) && d.routePolyline.length >= 2)
                .map((del) => (
                  <Polyline
                    key={del.id}
                    positions={del.routePolyline}
                    pathOptions={{
                      color: del.status === 'Delivered' ? '#10B981' : '#22D3EE',
                      weight: 4,
                      opacity: del.status === 'Delivered' ? 0.55 : 0.9,
                      dashArray: del.status === 'In Transit' ? undefined : '6, 6',
                    }}
                  >
                    <Popup>
                      <div className="space-y-1 text-xs">
                        <div className="font-bold text-cyan-300">{del.dispatchCode}</div>
                        <div className="text-slate-200">
                          {del.originName} → {del.destinationName}
                        </div>
                        <div className="text-slate-300">
                          {del.distanceKm} km · ~{del.estimatedDurationMin} min · Risk{' '}
                          {del.routeRiskScore}/100
                        </div>
                        <div className="text-slate-400">
                          Provider: {del.routingProvider} · Progress: {del.progressPct}%
                        </div>
                      </div>
                    </Popup>
                  </Polyline>
                ))}
          </MapContainer>
        </div>

        {/* Right Inspector Panel */}
        <div className="lg:col-span-3 space-y-4">
          <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
                <LocateFixed className="h-4 w-4 text-cyan-400" />
                Selected Emergency
              </h2>
            </div>

            {selectedEmergency ? (
              <div className="space-y-2.5 text-xs">
                <div className="font-semibold text-white">{selectedEmergency.title}</div>
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge label={selectedEmergency.severity} />
                  <StatusBadge label={selectedEmergency.status} />
                </div>
                <div className="text-slate-400">
                  Population: {selectedEmergency.affectedPopulation.toLocaleString()}
                </div>
                <div className="space-y-1">
                  <div className="text-slate-400 font-medium">Required Resources:</div>
                  {selectedEmergency.estimatedRequirements.map((r, i) => (
                    <div key={i} className="text-cyan-300 font-mono">
                      • {r.quantity} {r.unit} ({r.category})
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!canManageEmergencies || orchestrateMut.isPending}
                  onClick={() => orchestrateMut.mutate(selectedEmergency.id)}
                  className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 disabled:opacity-40"
                >
                  <Bot className="h-3.5 w-3.5" />
                  Run AI Route &amp; Dispatch Plan
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Click any emergency marker on the Pune map to inspect affected population,
                requirements, and status.
              </p>
            )}
          </div>

          <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-4 space-y-2.5">
            <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
              <AlertOctagon className="h-4 w-4 text-red-400" />
              Active Road Closures
            </h2>
            <div className="space-y-2 max-h-44 overflow-y-auto">
              {(hazData?.hazards || []).map((h) => (
                <div
                  key={h.id}
                  className="rounded-lg bg-[#070B14] border border-slate-800 p-2.5 text-xs flex items-start justify-between gap-2"
                >
                  <div>
                    <div className="font-medium text-slate-200">{h.title}</div>
                    <div className="text-[11px] text-slate-400">{h.hazardType}</div>
                  </div>
                  <button
                    type="button"
                    disabled={!canManageLogistics}
                    onClick={() => toggleHazardMut.mutate({ id: h.id, isActive: !h.isActive })}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                      h.isActive
                        ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {h.isActive ? 'ACTIVE' : 'CLEARED'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
              <Truck className="h-4 w-4 text-emerald-400" />
              Active Route Polylines
            </h2>
            {(delData?.deliveries || [])
              .filter((d) => ['Dispatched', 'In Transit'].includes(d.status))
              .map((d) => (
                <div key={d.id} className="text-xs rounded-lg bg-[#070B14] border border-slate-800 p-2.5">
                  <div className="flex justify-between">
                    <span className="font-mono text-cyan-300">{d.dispatchCode}</span>
                    <span className="text-emerald-300">{d.progressPct}%</span>
                  </div>
                  <div className="text-slate-400 mt-0.5 truncate">{d.destinationName}</div>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Add Hazard Modal */}
      {hazardModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addHazardMut.mutate({
                title: hazTitle,
                hazardType: 'Flooded Road',
                severity: hazSeverity,
                latitude: Number(hazLat),
                longitude: Number(hazLng),
                radiusMeters: 600,
                isRoadClosed: true,
              });
            }}
            className="w-full max-w-md rounded-xl bg-[#0D1424] border border-slate-700 p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-display font-bold text-sm text-white">
                Flag Blocked Road / Hazard
              </span>
              <button type="button" onClick={() => setHazardModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Hazard Title</label>
              <input
                required
                value={hazTitle}
                onChange={(e) => setHazTitle(e.target.value)}
                className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-400 mb-1">Latitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={hazLat}
                  onChange={(e) => setHazLat(Number(e.target.value))}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Longitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={hazLng}
                  onChange={(e) => setHazLng(Number(e.target.value))}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Severity</label>
              <select
                value={hazSeverity}
                onChange={(e) => setHazSeverity(e.target.value as 'Critical' | 'High' | 'Medium')}
                className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setHazardModal(false)}
                className="px-3 py-1.5 rounded border border-slate-700 text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-red-500 text-white font-semibold hover:bg-red-400"
              >
                Flag Closure
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
