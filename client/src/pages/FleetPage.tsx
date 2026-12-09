import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Play, Plus, Radio, Truck, X } from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { VehicleStatus, VehicleType } from '../types/api';

const VEHICLE_TYPES: VehicleType[] = [
  'Mini truck',
  'Heavy truck',
  'Ambulance',
  'Relief van',
  'Utility vehicle',
];
const VEHICLE_STATUSES: VehicleStatus[] = [
  'Available',
  'Assigned',
  'In Transit',
  'Maintenance',
  'Unavailable',
];

export function FleetPage() {
  const { canManageLogistics } = useAuth();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);

  const [registrationNumber, setRegistrationNumber] = useState('MH-12-RS-109');
  const [name, setName] = useState('');
  const [type, setType] = useState<VehicleType>('Relief van');
  const [carryingCapacityKg, setCarryingCapacityKg] = useState(3000);
  const [carryingCapacityUnits, setCarryingCapacityUnits] = useState(1400);
  const [assignedWarehouseId, setAssignedWarehouseId] = useState(
    '11111111-1111-4111-8111-111111111101'
  );

  const { data: vehData } = useQuery({
    queryKey: ['vehicles'],
    queryFn: api.getVehicles,
    refetchInterval: 8_000,
  });
  const { data: whData } = useQuery({ queryKey: ['warehouses'], queryFn: api.getWarehouses });

  const createMut = useMutation({
    mutationFn: api.createVehicle,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      setModalOpen(false);
      setName('');
    },
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: VehicleStatus }) =>
      api.updateVehicle(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
    },
  });

  const advanceMut = useMutation({
    mutationFn: api.advanceDeliverySimulation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Truck className="h-6 w-6 text-cyan-400" />
            Fleet &amp; Vehicle Telemetry
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Demo fleet registrations around Pune hubs · Vehicle coordinates reflect simulated route telemetry when live GPS is absent.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canManageLogistics || advanceMut.isPending}
            onClick={() => advanceMut.mutate()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-medium hover:bg-emerald-500/25 disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            Simulate Transit Step
          </button>
          <button
            type="button"
            disabled={!canManageLogistics}
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-cyan-400 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            Register Vehicle
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {(vehData?.vehicles || []).map((v) => (
          <div
            key={v.id}
            className="rounded-xl bg-[#0D1424] border border-slate-800 p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-mono text-cyan-400">{v.registrationNumber}</div>
                <div className="font-display font-bold text-base text-white">{v.name}</div>
                <div className="text-xs text-slate-400">{v.type}</div>
              </div>
              <StatusBadge label={v.status} />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-[#070B14] border border-slate-800 p-2.5">
                <div className="text-slate-400">Payload Cap</div>
                <div className="font-mono text-slate-100 mt-0.5">
                  {v.carryingCapacityKg.toLocaleString()} kg / {v.carryingCapacityUnits} u
                </div>
              </div>
              <div className="rounded-lg bg-[#070B14] border border-slate-800 p-2.5">
                <div className="text-slate-400">ETA / Telemetry</div>
                <div className="font-mono text-amber-300 mt-0.5 inline-flex items-center gap-1">
                  <Radio className="h-3 w-3" />
                  {v.etaMinutes !== null && v.etaMinutes !== undefined
                    ? `${v.etaMinutes} min (Sim)`
                    : 'Sim Standby'}
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-400">
              Location: <span className="text-slate-200">{v.currentLocation}</span>
              <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                {v.latitude.toFixed(4)}° N, {v.longitude.toFixed(4)}° E (Simulated GPS)
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-400">Set Status:</span>
              <select
                disabled={!canManageLogistics || Boolean(v.currentDeliveryId)}
                value={v.status}
                onChange={(e) =>
                  statusMut.mutate({ id: v.id, status: e.target.value as VehicleStatus })
                }
                className="rounded bg-[#070B14] border border-slate-700 px-2.5 py-1 text-xs text-slate-100 disabled:opacity-50"
              >
                {VEHICLE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const wh = (whData?.warehouses || []).find((w) => w.id === assignedWarehouseId);
              createMut.mutate({
                registrationNumber,
                name,
                type,
                carryingCapacityKg: Number(carryingCapacityKg),
                carryingCapacityUnits: Number(carryingCapacityUnits),
                assignedWarehouseId,
                currentLocation: wh?.name || 'Warehouse Pune North',
                latitude: wh?.latitude || 18.6298,
                longitude: wh?.longitude || 73.8475,
                status: 'Available',
              });
            }}
            className="w-full max-w-md rounded-xl bg-[#0D1424] border border-slate-700 p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <span className="font-display font-bold text-sm text-white">
                Register Relief Vehicle
              </span>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-400 mb-1">Demo Reg ID</label>
                <input
                  required
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Vehicle Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as VehicleType)}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
                >
                  {VEHICLE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Vehicle Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Shivajinagar Swift Van 09"
                className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-400 mb-1">Capacity (kg)</label>
                <input
                  type="number"
                  min={200}
                  value={carryingCapacityKg}
                  onChange={(e) => setCarryingCapacityKg(Number(e.target.value))}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Capacity (units)</label>
                <input
                  type="number"
                  min={50}
                  value={carryingCapacityUnits}
                  onChange={(e) => setCarryingCapacityUnits(Number(e.target.value))}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Assigned Base Warehouse</label>
              <select
                value={assignedWarehouseId}
                onChange={(e) => setAssignedWarehouseId(e.target.value)}
                className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
              >
                {(whData?.warehouses || []).map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-3 py-1.5 rounded border border-slate-700 text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-cyan-500 text-slate-950 font-semibold"
              >
                Register Vehicle
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
