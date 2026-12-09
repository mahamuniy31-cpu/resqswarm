import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Edit3,
  MapPin,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type {
  Emergency,
  EmergencyStatus,
  EmergencyType,
  Severity,
  SupplyCategory,
} from '../types/api';

const TYPES: EmergencyType[] = [
  'Flood',
  'Cyclone',
  'Earthquake',
  'Landslide',
  'Fire',
  'Supply disruption',
];
const SEVERITIES: Severity[] = ['Critical', 'High', 'Medium', 'Low'];
const STATUSES: EmergencyStatus[] = [
  'Detected',
  'Assessing',
  'Planning',
  'Dispatched',
  'In Progress',
  'Resolved',
];
const CATEGORIES: SupplyCategory[] = [
  'Food packets',
  'Drinking water',
  'Medical kits',
  'Medicines',
  'Blankets',
  'Rescue equipment',
  'Hygiene kits',
];

export function EmergenciesPage() {
  const { canManageEmergencies } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Emergency | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [type, setType] = useState<EmergencyType>('Flood');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('Aundh Riverbank, Pune');
  const [latitude, setLatitude] = useState(18.5602);
  const [longitude, setLongitude] = useState(73.8034);
  const [severity, setSeverity] = useState<Severity>('High');
  const [affectedPopulation, setAffectedPopulation] = useState(1200);
  const [status, setStatus] = useState<EmergencyStatus>('Detected');
  const [reqCategory, setReqCategory] = useState<SupplyCategory>('Food packets');
  const [reqQuantity, setReqQuantity] = useState(400);

  const { data } = useQuery({
    queryKey: ['emergencies'],
    queryFn: api.getEmergencies,
  });

  const emergencies = data?.emergencies || [];
  const activeEmergencyId = selectedId || emergencies[0]?.id || null;

  const { data: detailData } = useQuery({
    queryKey: ['emergency-detail', activeEmergencyId],
    queryFn: () => api.getEmergencyDetail(activeEmergencyId!),
    enabled: Boolean(activeEmergencyId),
  });

  const createMut = useMutation({
    mutationFn: api.createEmergency,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['emergencies'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      setSelectedId(res.emergency.id);
      setModalOpen(false);
      setFeedback(`Created emergency "${res.emergency.title}".`);
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      api.updateEmergency(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emergencies'] });
      queryClient.invalidateQueries({ queryKey: ['emergency-detail', activeEmergencyId] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      setModalOpen(false);
      setEditing(null);
      setFeedback('Emergency record updated.');
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const orchestrateMut = useMutation({
    mutationFn: api.orchestrateEmergency,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emergency-detail', activeEmergencyId] });
      queryClient.invalidateQueries({ queryKey: ['agent-runs'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      setFeedback('AI Multi-Agent Swarm generated response plan (awaiting Human Approval).');
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const openCreateModal = () => {
    setEditing(null);
    setTitle('');
    setType('Flood');
    setDescription('');
    setLocation('Wakad–Baner Corridor, Pune');
    setLatitude(18.5642);
    setLongitude(73.7769);
    setSeverity('High');
    setAffectedPopulation(1500);
    setStatus('Detected');
    setModalOpen(true);
  };

  const openEditModal = (em: Emergency) => {
    setEditing(em);
    setTitle(em.title);
    setType(em.type);
    setDescription(em.description);
    setLocation(em.location);
    setLatitude(em.latitude);
    setLongitude(em.longitude);
    setSeverity(em.severity);
    setAffectedPopulation(em.affectedPopulation);
    setStatus(em.status);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title,
      type,
      description,
      location,
      latitude: Number(latitude),
      longitude: Number(longitude),
      severity,
      affectedPopulation: Number(affectedPopulation),
      status,
      estimatedRequirements: editing
        ? editing.estimatedRequirements
        : [
            {
              category: reqCategory,
              quantity: Number(reqQuantity),
              unit: reqCategory === 'Drinking water' ? 'bottles' : 'units',
            },
          ],
    };
    if (editing) {
      updateMut.mutate({ id: editing.id, payload });
    } else {
      createMut.mutate(payload);
    }
  };

  const selected = detailData?.emergency || emergencies.find((e) => e.id === activeEmergencyId);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Emergency Incident Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Register disasters, update severity &amp; coordinates, and launch AI response planning.
          </p>
        </div>

        <button
          type="button"
          disabled={!canManageEmergencies}
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus className="h-4 w-4" />
          Report Emergency
        </button>
      </div>

      {feedback && (
        <div className="rounded-lg bg-cyan-500/10 border border-cyan-500/30 px-4 py-2.5 text-xs text-cyan-200 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-cyan-400">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Emergency List */}
        <div className="lg:col-span-5 space-y-3">
          {emergencies.map((em) => {
            const isSelected = em.id === activeEmergencyId;
            return (
              <div
                key={em.id}
                onClick={() => setSelectedId(em.id)}
                className={`rounded-xl border p-4 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#111A2E] border-cyan-500/60'
                    : 'bg-[#0D1424] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-sm text-white">{em.title}</div>
                  <StatusBadge label={em.severity} />
                </div>
                <div className="mt-1.5 text-xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                    {em.type}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                    {em.location}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-slate-400" />
                    {em.affectedPopulation.toLocaleString()}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-between">
                  <StatusBadge label={em.status} />
                  <span className="text-[11px] font-mono text-slate-500">
                    {em.latitude.toFixed(4)}, {em.longitude.toFixed(4)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Emergency Detail Panel */}
        <div className="lg:col-span-7">
          {selected ? (
            <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-white">{selected.title}</h2>
                    <StatusBadge label={selected.severity} />
                    <StatusBadge label={selected.status} />
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{selected.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={!canManageEmergencies}
                    onClick={() => openEditModal(selected)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-200 hover:border-cyan-500/40 disabled:opacity-40"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={!canManageEmergencies || orchestrateMut.isPending}
                    onClick={() => orchestrateMut.mutate(selected.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 disabled:opacity-40"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    {orchestrateMut.isPending ? 'Running Swarm...' : 'Run AI Swarm Plan'}
                  </button>
                </div>
              </div>

              {/* Risk & Coordinates */}
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3">
                  <div className="text-slate-400">Location &amp; Coordinates</div>
                  <div className="font-medium text-white mt-1">{selected.location}</div>
                  <div className="font-mono text-cyan-400 mt-0.5">
                    {selected.latitude.toFixed(4)}° N, {selected.longitude.toFixed(4)}° E
                  </div>
                </div>
                <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3">
                  <div className="text-slate-400">Affected Population</div>
                  <div className="font-display text-xl font-bold text-white mt-1">
                    {selected.affectedPopulation.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3">
                  <div className="text-slate-400">Quick Status Update</div>
                  <select
                    disabled={!canManageEmergencies}
                    value={selected.status}
                    onChange={(e) =>
                      updateMut.mutate({
                        id: selected.id,
                        payload: { status: e.target.value },
                      })
                    }
                    className="mt-1.5 w-full rounded bg-[#0D1424] border border-slate-700 px-2 py-1 text-xs text-slate-100"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Required Supplies */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Estimated Resource Requirements
                </h3>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  {selected.estimatedRequirements.map((req, idx) => (
                    <div
                      key={`${req.category}-${idx}`}
                      className="rounded-lg bg-[#070B14] border border-slate-800 px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <span className="text-slate-200">{req.category}</span>
                      <span className="font-mono text-cyan-300 font-semibold">
                        {req.quantity} {req.unit}
                      </span>
                    </div>
                  ))}
                  {selected.estimatedRequirements.length === 0 && (
                    <div className="text-xs text-slate-500">No explicit requirements entered.</div>
                  )}
                </div>
              </div>

              {/* Assigned Deliveries */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Assigned Dispatches ({detailData?.deliveries?.length || 0})
                </h3>
                <div className="space-y-2">
                  {(detailData?.deliveries || []).map((del) => (
                    <div
                      key={del.id}
                      className="rounded-lg bg-[#070B14] border border-slate-800 p-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <span className="font-mono text-cyan-300 font-semibold">
                          {del.dispatchCode}
                        </span>
                        <span className="text-slate-400 ml-2">
                          {del.originName} → {del.distanceKm} km ({del.estimatedDurationMin} min)
                        </span>
                      </div>
                      <StatusBadge label={del.status} />
                    </div>
                  ))}
                  {(!detailData?.deliveries || detailData.deliveries.length === 0) && (
                    <div className="text-xs text-slate-500">
                      No deliveries dispatched yet. Run AI Swarm Plan or approve a relief request.
                    </div>
                  )}
                </div>
              </div>

              {/* AI Recommendations */}
              {selected.aiRecommendation && (
                <div className="rounded-xl bg-cyan-500/5 border border-cyan-500/30 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                      <CheckCircle2 className="h-4 w-4" />
                      AI Swarm Recommendation ({selected.aiRecommendation.executionMode})
                    </div>
                    <StatusBadge label={selected.aiRecommendation.approvalStatus} />
                  </div>
                  <p className="text-xs text-slate-200">
                    {selected.aiRecommendation.situationSummary}
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-slate-300">
                    {selected.aiRecommendation.operationalPlan.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => navigate('/app/agents')}
                      className="text-xs text-cyan-400 hover:text-cyan-300 underline"
                    >
                      Review &amp; Approve Plan in AI Agent Control Centre →
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-8 text-center text-sm text-slate-400">
              Select an emergency to inspect details.
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-xl rounded-xl bg-[#0D1424] border border-slate-700 p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display font-bold text-white">
                {editing ? 'Edit Emergency' : 'Report New Emergency'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-slate-400 mb-1">Emergency Title</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Baner–Balewadi High-Water Inundation"
                  className="w-full rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Category</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as EmergencyType)}
                  className="w-full rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
                >
                  {TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Severity / Priority</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as Severity)}
                  className="w-full rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
                >
                  {SEVERITIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-400 mb-1">Location Name</label>
                <input
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Latitude (Pune ~18.52)</label>
                <input
                  required
                  type="number"
                  step="0.0001"
                  value={latitude}
                  onChange={(e) => setLatitude(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Longitude (Pune ~73.85)</label>
                <input
                  required
                  type="number"
                  step="0.0001"
                  value={longitude}
                  onChange={(e) => setLongitude(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Affected Population</label>
                <input
                  required
                  type="number"
                  min={0}
                  value={affectedPopulation}
                  onChange={(e) => setAffectedPopulation(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as EmergencyStatus)}
                  className="w-full rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {!editing && (
                <>
                  <div>
                    <label className="block text-slate-400 mb-1">Primary Supply Needed</label>
                    <select
                      value={reqCategory}
                      onChange={(e) => setReqCategory(e.target.value as SupplyCategory)}
                      className="w-full rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Estimated Quantity</label>
                    <input
                      type="number"
                      min={1}
                      value={reqQuantity}
                      onChange={(e) => setReqQuantity(Number(e.target.value))}
                      className="w-full rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100 font-mono"
                    />
                  </div>
                </>
              )}

              <div className="sm:col-span-2">
                <label className="block text-slate-400 mb-1">Situation Description</label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe infrastructure damage, stranded population, or blocked access..."
                  className="w-full rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-700 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400"
              >
                {editing ? 'Save Changes' : 'Create Emergency'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
