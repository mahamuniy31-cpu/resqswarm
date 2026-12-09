import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Phone, Plus, Search, Star, Users, X } from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { SupplyCategory } from '../types/api';

const CATEGORIES: SupplyCategory[] = [
  'Food packets',
  'Drinking water',
  'Medical kits',
  'Medicines',
  'Blankets',
  'Rescue equipment',
  'Hygiene kits',
];

export function SuppliersPage() {
  const { canManageLogistics } = useAuth();
  const queryClient = useQueryClient();

  const [matchCategory, setMatchCategory] = useState<'All' | SupplyCategory>('All');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('+91-98220-55000');
  const [contactEmail, setContactEmail] = useState('ops@supplier.example.in');
  const [location, setLocation] = useState('Kothrud, Pune');
  const [product, setProduct] = useState<SupplyCategory>('Medical kits');
  const [availableQuantity, setAvailableQuantity] = useState(1200);

  const { data: matchData } = useQuery({
    queryKey: ['suppliers-match', matchCategory],
    queryFn: () => api.matchSuppliers(matchCategory, 18.4774, 73.8226),
  });

  const createMut = useMutation({
    mutationFn: api.createSupplier,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers-match'] });
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      setModalOpen(false);
      setName('');
      setContactName('');
    },
  });

  const suppliers = (matchData?.matches || []).filter(
    (s) =>
      !search.trim() ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.location.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Users className="h-6 w-6 text-cyan-400" />
            Supplier Network &amp; Shortage Matching
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Ranks regional Pune suppliers by distance, reliability score, and available stock for shortage replenishment.
          </p>
        </div>

        <button
          type="button"
          disabled={!canManageLogistics}
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-cyan-400 disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
          Add Supplier
        </button>
      </div>

      {/* Match Controls */}
      <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-3 flex flex-wrap items-center gap-3 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search supplier or Pune locality..."
            className="w-full rounded-lg bg-[#070B14] border border-slate-700 pl-9 pr-3 py-1.5 text-slate-100"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-400">Match Shortage Category:</span>
          <select
            value={matchCategory}
            onChange={(e) => setMatchCategory(e.target.value as 'All' | SupplyCategory)}
            className="rounded-lg bg-[#070B14] border border-slate-700 px-3 py-1.5 text-slate-100"
          >
            <option value="All">All Products</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {suppliers.map((sup) => (
          <div
            key={sup.id}
            className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-base text-white">{sup.name}</h2>
                <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  {sup.location}
                  {sup.distanceKm !== undefined && (
                    <span className="font-mono text-cyan-300 ml-1">({sup.distanceKm} km)</span>
                  )}
                </div>
              </div>
              <StatusBadge label={sup.availabilityStatus} />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {sup.availableProducts.map((p) => (
                <span
                  key={p}
                  className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/25 text-[11px] text-cyan-200"
                >
                  {p}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs pt-1">
              <div className="rounded-lg bg-[#070B14] border border-slate-800 p-2.5">
                <div className="text-slate-400">Capacity</div>
                <div className="font-mono font-semibold text-white mt-0.5">
                  {sup.availableQuantity.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg bg-[#070B14] border border-slate-800 p-2.5">
                <div className="text-slate-400">Reliability</div>
                <div className="font-mono font-semibold text-emerald-300 mt-0.5 inline-flex items-center gap-1">
                  <Star className="h-3 w-3" />
                  {Math.round(sup.reliabilityScore * 100)}%
                </div>
              </div>
              <div className="rounded-lg bg-[#070B14] border border-slate-800 p-2.5">
                <div className="text-slate-400">Match Score</div>
                <div className="font-mono font-semibold text-cyan-300 mt-0.5">
                  {sup.matchScore ?? 90}/100
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-400 flex items-center justify-between border-t border-slate-800 pt-2.5">
              <span>{sup.contactName}</span>
              <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                <Phone className="h-3 w-3 text-cyan-400" />
                {sup.contactPhone}
              </span>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMut.mutate({
                name,
                contactName,
                contactPhone,
                contactEmail,
                location,
                latitude: 18.5074,
                longitude: 73.8077,
                availableProducts: [product],
                availableQuantity: Number(availableQuantity),
                reliabilityScore: 0.91,
                availabilityStatus: 'Available',
              });
            }}
            className="w-full max-w-md rounded-xl bg-[#0D1424] border border-slate-700 p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <span className="font-display font-bold text-sm text-white">Register Supplier</span>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Supplier Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-400 mb-1">Contact Name</label>
                <input
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Phone</label>
                <input
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
                />
              </div>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Contact Email</label>
              <input
                required
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Location</label>
              <input
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-400 mb-1">Primary Supply</label>
                <select
                  value={product}
                  onChange={(e) => setProduct(e.target.value as SupplyCategory)}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Available Qty</label>
                <input
                  type="number"
                  min={1}
                  value={availableQuantity}
                  onChange={(e) => setAvailableQuantity(Number(e.target.value))}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100 font-mono"
                />
              </div>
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
                Save Supplier
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
