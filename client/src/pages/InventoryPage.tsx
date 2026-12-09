import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Boxes, Plus, Search, Trash2, Warehouse as WarehouseIcon, X } from 'lucide-react';
import { useMemo, useState } from 'react';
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

export function InventoryPage() {
  const { canManageLogistics } = useAuth();
  const queryClient = useQueryClient();

  const [categoryFilter, setCategoryFilter] = useState<'All' | SupplyCategory>('All');
  const [warehouseFilter, setWarehouseFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<SupplyCategory>('Food packets');
  const [quantity, setQuantity] = useState(500);
  const [unit, setUnit] = useState('packets');
  const [warehouseId, setWarehouseId] = useState('11111111-1111-4111-8111-111111111101');
  const [lowStockThreshold, setLowStockThreshold] = useState(100);

  const { data: invData } = useQuery({ queryKey: ['inventory'], queryFn: api.getInventory });
  const { data: whData } = useQuery({ queryKey: ['warehouses'], queryFn: api.getWarehouses });

  const warehouses = whData?.warehouses || [];
  const warehouseMap = useMemo(
    () => new Map(warehouses.map((w) => [w.id, w.name])),
    [warehouses]
  );

  const filteredItems = useMemo(() => {
    const q = search.toLowerCase().trim();
    return (invData?.inventory || []).filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (warehouseFilter !== 'All' && item.warehouseId !== warehouseFilter) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.itemCode.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [invData, categoryFilter, warehouseFilter, search]);

  const createMut = useMutation({
    mutationFn: api.createInventory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      setModalOpen(false);
      setName('');
      setFeedback('Inventory item added.');
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const adjustMut = useMutation({
    mutationFn: ({ id, quantity: nextQty }: { id: string; quantity: number }) =>
      api.updateInventory(id, { quantity: nextQty }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      setFeedback('Stock level updated.');
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const deleteMut = useMutation({
    mutationFn: api.deleteInventory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      setFeedback('Inventory item removed.');
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Boxes className="h-6 w-6 text-cyan-400" />
            Supply Chain &amp; Warehouse Inventory
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Atomic stock reservations enforce zero negative quantities and prevent over-allocation.
          </p>
        </div>

        <button
          type="button"
          disabled={!canManageLogistics}
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-cyan-400 disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
          Add Inventory
        </button>
      </div>

      {feedback && (
        <div className="rounded-lg bg-cyan-500/10 border border-cyan-500/30 px-4 py-2 text-xs text-cyan-200 flex justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Warehouse Summary Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {warehouses.map((wh) => (
          <div
            key={wh.id}
            className="rounded-xl bg-[#0D1424] border border-slate-800 p-4 space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-cyan-400">{wh.code}</span>
              <StatusBadge label={wh.status} />
            </div>
            <div className="font-semibold text-sm text-white flex items-center gap-1.5">
              <WarehouseIcon className="h-4 w-4 text-slate-400 shrink-0" />
              <span className="truncate">{wh.name}</span>
            </div>
            <div className="text-xs text-slate-400">
              Total: <span className="text-white font-mono">{wh.totalUnits?.toLocaleString() ?? 0}</span> · Reserved:{' '}
              <span className="text-amber-300 font-mono">{wh.reservedUnits?.toLocaleString() ?? 0}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-3 flex flex-wrap items-center gap-3 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search item name or code..."
            className="w-full rounded-lg bg-[#070B14] border border-slate-700 pl-9 pr-3 py-1.5 text-slate-100"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'All' | SupplyCategory)}
          className="rounded-lg bg-[#070B14] border border-slate-700 px-3 py-1.5 text-slate-100"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by warehouse"
          value={warehouseFilter}
          onChange={(e) => setWarehouseFilter(e.target.value)}
          className="rounded-lg bg-[#070B14] border border-slate-700 px-3 py-1.5 text-slate-100"
        >
          <option value="All">All Warehouses</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </div>

      {/* Inventory Table */}
      <div className="rounded-xl bg-[#0D1424] border border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 font-mono uppercase text-[11px]">
            <tr>
              <th className="py-3 px-4">Code</th>
              <th className="py-3 px-4">Item Name</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Warehouse</th>
              <th className="py-3 px-4">Available / Total</th>
              <th className="py-3 px-4">Reserved</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filteredItems.map((item) => {
              const free = item.quantity - item.reservedQuantity;
              return (
                <tr key={item.id} className="hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-mono text-cyan-300">{item.itemCode}</td>
                  <td className="py-3 px-4 font-medium text-white">{item.name}</td>
                  <td className="py-3 px-4 text-slate-300">{item.category}</td>
                  <td className="py-3 px-4 text-slate-400">
                    {warehouseMap.get(item.warehouseId) || item.warehouseId}
                  </td>
                  <td className="py-3 px-4 font-mono">
                    <span className="text-emerald-300 font-semibold">{free}</span> / {item.quantity}{' '}
                    {item.unit}
                  </td>
                  <td className="py-3 px-4 font-mono text-amber-300">{item.reservedQuantity}</td>
                  <td className="py-3 px-4">
                    <StatusBadge label={item.availabilityStatus} />
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                    <button
                      type="button"
                      disabled={!canManageLogistics}
                      onClick={() => adjustMut.mutate({ id: item.id, quantity: item.quantity + 100 })}
                      className="px-2 py-1 rounded bg-slate-800 text-cyan-300 hover:bg-slate-700 disabled:opacity-40"
                    >
                      +100
                    </button>
                    <button
                      type="button"
                      disabled={!canManageLogistics}
                      onClick={() => adjustMut.mutate({ id: item.id, quantity: Math.max(0, item.quantity - 50) })}
                      className="px-2 py-1 rounded bg-slate-800 text-amber-300 hover:bg-slate-700 disabled:opacity-40"
                    >
                      -50
                    </button>
                    <button
                      type="button"
                      disabled={!canManageLogistics || item.reservedQuantity > 0}
                      onClick={() => deleteMut.mutate(item.id)}
                      className="p-1.5 rounded text-red-400 hover:bg-red-500/15 disabled:opacity-30"
                      title={
                        item.reservedQuantity > 0
                          ? 'Cannot delete item with active reservations'
                          : 'Remove item'
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMut.mutate({
                name,
                category,
                quantity: Number(quantity),
                unit,
                warehouseId,
                lowStockThreshold: Number(lowStockThreshold),
              });
            }}
            className="w-full max-w-md rounded-xl bg-[#0D1424] border border-slate-700 p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <span className="font-display font-bold text-sm text-white">Add Relief Stock</span>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Item Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Emergency Hydration 2L Pack"
                className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-400 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupplyCategory)}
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
                <label className="block text-slate-400 mb-1">Warehouse</label>
                <select
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-slate-400 mb-1">Quantity</label>
                <input
                  type="number"
                  min={0}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Unit</label>
                <input
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full rounded bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Low Threshold</label>
                <input
                  type="number"
                  min={0}
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(Number(e.target.value))}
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
                Add Stock
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
