import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ClipboardList,
  Plus,
  Send,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { DeliveryStatus, Severity, SupplyCategory } from '../types/api';

const CATEGORIES: SupplyCategory[] = [
  'Food packets',
  'Drinking water',
  'Medical kits',
  'Medicines',
  'Blankets',
  'Rescue equipment',
  'Hygiene kits',
];

export function RequestsDispatchPage() {
  const { canApproveDispatch, canManageLogistics } = useAuth();
  const queryClient = useQueryClient();

  const [feedback, setFeedback] = useState<string | null>(null);
  const [requestModal, setRequestModal] = useState(false);

  const [emergencyId, setEmergencyId] = useState('');
  const [destination, setDestination] = useState('');
  const [priority, setPriority] = useState<Severity>('High');
  const [itemCategory, setItemCategory] = useState<SupplyCategory>('Food packets');
  const [itemQuantity, setItemQuantity] = useState(300);

  const { data: reqData } = useQuery({ queryKey: ['requests'], queryFn: api.getRequests });
  const { data: delData } = useQuery({
    queryKey: ['deliveries'],
    queryFn: api.getDeliveries,
    refetchInterval: 8_000,
  });
  const { data: emData } = useQuery({ queryKey: ['emergencies'], queryFn: api.getEmergencies });

  const emergencies = emData?.emergencies || [];
  const selectedEmergency =
    emergencies.find((e) => e.id === emergencyId) || emergencies[0];

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['requests'] });
    queryClient.invalidateQueries({ queryKey: ['deliveries'] });
    queryClient.invalidateQueries({ queryKey: ['inventory'] });
    queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    queryClient.invalidateQueries({ queryKey: ['overview'] });
  };

  const createReqMut = useMutation({
    mutationFn: api.createRequest,
    onSuccess: (res) => {
      invalidateAll();
      setRequestModal(false);
      setFeedback(
        `Created request ${res.request.requestCode} (${res.request.availabilityAssessment}).`
      );
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const approveReqMut = useMutation({
    mutationFn: (id: string) => api.approveRequest(id),
    onSuccess: (res) => {
      invalidateAll();
      setFeedback(
        `Human approval verified. Transactional dispatch ${res.delivery.dispatchCode} launched (${res.delivery.distanceKm} km).`
      );
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const cancelReqMut = useMutation({
    mutationFn: api.cancelRequest,
    onSuccess: () => {
      invalidateAll();
      setFeedback('Emergency request cancelled.');
    },
  });

  const deliveryStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: DeliveryStatus }) =>
      api.updateDeliveryStatus(id, status),
    onSuccess: (res) => {
      invalidateAll();
      setFeedback(`Dispatch ${res.delivery.dispatchCode} updated to ${res.delivery.status}.`);
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <ClipboardList className="h-6 w-6 text-cyan-400" />
            Emergency Requests &amp; Automated Relief Dispatch
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Requests automatically compare against warehouse inventory · Approval triggers 10-step atomic dispatch.
          </p>
        </div>

        <button
          type="button"
          disabled={!canManageLogistics}
          onClick={() => {
            setEmergencyId(emergencies[0]?.id || '');
            setDestination(emergencies[0]?.location || '');
            setRequestModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-cyan-400 disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
          New Relief Request
        </button>
      </div>

      {feedback && (
        <div className="rounded-lg bg-cyan-500/10 border border-cyan-500/30 px-4 py-2.5 text-xs text-cyan-200 flex justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Section 1: Emergency Relief Requests */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-white">
          Emergency Relief Requests ({reqData?.requests?.length || 0})
        </h2>
        <div className="grid gap-3">
          {(reqData?.requests || []).map((req) => (
            <div
              key={req.id}
              className="rounded-xl bg-[#0D1424] border border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-cyan-300">
                    {req.requestCode}
                  </span>
                  <span className="font-semibold text-sm text-white">{req.destination}</span>
                  <StatusBadge label={req.priority} />
                  <StatusBadge label={req.fulfilmentStatus} />
                  <StatusBadge label={req.availabilityAssessment} />
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-slate-300">
                  {req.items.map((item) => (
                    <span
                      key={item.id}
                      className="px-2 py-0.5 rounded bg-[#070B14] border border-slate-800 font-mono"
                    >
                      {item.requiredQuantity} {item.unit} {item.category}
                    </span>
                  ))}
                </div>
                {req.notes && <div className="text-xs text-slate-400">{req.notes}</div>}
              </div>

              {req.fulfilmentStatus === 'Pending' && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={
                      !canApproveDispatch ||
                      approveReqMut.isPending ||
                      req.availabilityAssessment === 'Requires Supplier Procurement'
                    }
                    onClick={() => approveReqMut.mutate(req.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 disabled:opacity-40"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Approve &amp; Dispatch
                  </button>
                  <button
                    type="button"
                    disabled={!canApproveDispatch}
                    onClick={() => cancelReqMut.mutate(req.id)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-700 text-xs text-slate-300 hover:border-red-500/40 hover:text-red-300 disabled:opacity-40"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Active & Historical Dispatches */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
          <Send className="h-4 w-4 text-cyan-400" />
          Delivery Orders &amp; Dispatch Lifecycle ({delData?.deliveries?.length || 0})
        </h2>

        <div className="rounded-xl bg-[#0D1424] border border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400 font-mono uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">Dispatch</th>
                <th className="py-3 px-4">Origin → Destination</th>
                <th className="py-3 px-4">Route</th>
                <th className="py-3 px-4">Progress</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Lifecycle Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(delData?.deliveries || []).map((d) => (
                <tr key={d.id} className="hover:bg-slate-800/30">
                  <td className="py-3 px-4">
                    <div className="font-mono font-bold text-cyan-300">{d.dispatchCode}</div>
                    <div className="text-[11px] text-slate-500">
                      {d.humanApproved ? 'Human Approved' : 'Unapproved'}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-white font-medium">{d.originName}</div>
                    <div className="text-slate-400">→ {d.destinationName}</div>
                  </td>
                  <td className="py-3 px-4 font-mono">
                    <div>
                      {d.distanceKm} km · {d.estimatedDurationMin} min
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {d.routingProvider} · Risk {d.routeRiskScore}/100
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="w-24 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-cyan-400 transition-all"
                        style={{ width: `${d.progressPct}%` }}
                      />
                    </div>
                    <div className="font-mono text-[11px] text-slate-400 mt-1">
                      {d.progressPct}%
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge label={d.status} />
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                    {['Dispatched', 'In Transit', 'Preparing', 'Approved'].includes(d.status) && (
                      <>
                        <button
                          type="button"
                          disabled={!canManageLogistics}
                          onClick={() =>
                            deliveryStatusMut.mutate({ id: d.id, status: 'Delivered' })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Mark Delivered
                        </button>
                        <button
                          type="button"
                          disabled={!canManageLogistics}
                          onClick={() =>
                            deliveryStatusMut.mutate({ id: d.id, status: 'Failed' })
                          }
                          className="px-2 py-1 rounded border border-red-500/30 text-red-300 hover:bg-red-500/15 disabled:opacity-40"
                        >
                          Fail
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Request Modal */}
      {requestModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!selectedEmergency) return;
              createReqMut.mutate({
                emergencyId: selectedEmergency.id,
                destination: destination || selectedEmergency.location,
                destinationLat: selectedEmergency.latitude,
                destinationLng: selectedEmergency.longitude,
                priority,
                items: [
                  {
                    category: itemCategory,
                    itemName: `${itemCategory} Relief Lot`,
                    requiredQuantity: Number(itemQuantity),
                    unit: itemCategory === 'Drinking water' ? 'bottles' : 'units',
                  },
                ],
              });
            }}
            className="w-full max-w-md rounded-xl bg-[#0D1424] border border-slate-700 p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <span className="font-display font-bold text-sm text-white">
                Create Emergency Relief Request
              </span>
              <button type="button" onClick={() => setRequestModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Emergency Zone</label>
              <select
                value={selectedEmergency?.id || ''}
                onChange={(e) => {
                  setEmergencyId(e.target.value);
                  const found = emergencies.find((em) => em.id === e.target.value);
                  if (found) setDestination(found.location);
                }}
                className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
              >
                {emergencies.map((em) => (
                  <option key={em.id} value={em.id}>
                    {em.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Delivery Camp / Destination</label>
              <input
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-slate-400 mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Severity)}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-2 py-2 text-slate-100"
                >
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Category</label>
                <select
                  value={itemCategory}
                  onChange={(e) => setItemCategory(e.target.value as SupplyCategory)}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-2 py-2 text-slate-100"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Quantity</label>
                <input
                  type="number"
                  min={1}
                  value={itemQuantity}
                  onChange={(e) => setItemQuantity(Number(e.target.value))}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-2 py-2 text-slate-100 font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRequestModal(false)}
                className="px-3 py-1.5 rounded border border-slate-700 text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-cyan-500 text-slate-950 font-semibold"
              >
                Submit Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
