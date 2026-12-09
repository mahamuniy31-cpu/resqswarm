import { useQuery } from '@tanstack/react-query';
import { BarChart3, Download } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../components/StatusBadge';
import { api } from '../lib/api';

export function AnalyticsPage() {
  const [typeFilter, setTypeFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [warehouseId, setWarehouseId] = useState('All');
  const [deliveryStatus, setDeliveryStatus] = useState('All');

  const { data: whData } = useQuery({ queryKey: ['warehouses'], queryFn: api.getWarehouses });

  const params = new URLSearchParams({
    type: typeFilter,
    severity: severityFilter,
    warehouseId,
    deliveryStatus,
  });

  const { data } = useQuery({
    queryKey: ['analytics', typeFilter, severityFilter, warehouseId, deliveryStatus],
    queryFn: () => api.getAnalytics(params),
  });

  const metrics = data?.metrics;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-cyan-400" />
            Operational Analytics &amp; Reporting
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Filter performance metrics across Pune emergency types, warehouses, and delivery statuses.
          </p>
        </div>

        <a
          href={api.exportAnalyticsCsvUrl()}
          download="resqswarm-operational-report.csv"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-cyan-400"
        >
          <Download className="h-4 w-4" />
          Export CSV Report
        </a>
      </div>

      {/* Filters */}
      <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-3 grid sm:grid-cols-4 gap-3 text-xs">
        <select
          aria-label="Filter Emergency Type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
        >
          <option value="All">All Emergency Types</option>
          <option value="Flood">Flood</option>
          <option value="Landslide">Landslide</option>
          <option value="Earthquake">Earthquake</option>
          <option value="Cyclone">Cyclone</option>
          <option value="Fire">Fire</option>
          <option value="Supply disruption">Supply disruption</option>
        </select>

        <select
          aria-label="Filter Severity"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
        >
          <option value="All">All Severities</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          aria-label="Filter Warehouse"
          value={warehouseId}
          onChange={(e) => setWarehouseId(e.target.value)}
          className="rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
        >
          <option value="All">All Warehouses</option>
          {(whData?.warehouses || []).map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter Delivery Status"
          value={deliveryStatus}
          onChange={(e) => setDeliveryStatus(e.target.value)}
          className="rounded-lg bg-[#070B14] border border-slate-700 px-3 py-2 text-slate-100"
        >
          <option value="All">All Delivery Statuses</option>
          <option value="Dispatched">Dispatched</option>
          <option value="In Transit">In Transit</option>
          <option value="Delivered">Delivered</option>
          <option value="Failed">Failed</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
        {[
          { label: 'Emergencies Handled', val: metrics?.totalEmergenciesHandled ?? 0 },
          { label: 'Avg Estimated ETA', val: `${metrics?.avgResponseMinutes ?? 0} min` },
          { label: 'Completion Rate', val: `${metrics?.deliveryCompletionRatePct ?? 100}%` },
          { label: 'Resource Utilisation', val: `${metrics?.resourceUtilisationPct ?? 0}%` },
          { label: 'Vehicle Utilisation', val: `${metrics?.vehicleUtilisationPct ?? 0}%` },
          { label: 'Inventory Shortages', val: metrics?.inventoryShortages ?? 0 },
          { label: 'Failed Deliveries', val: metrics?.failedDeliveries ?? 0 },
          { label: 'Filtered Dispatches', val: metrics?.totalDeliveries ?? 0 },
        ].map((m) => (
          <div key={m.label} className="rounded-xl bg-[#0D1424] border border-slate-800 p-4">
            <div className="text-slate-400">{m.label}</div>
            <div className="font-display text-2xl font-bold text-white mt-1">{m.val}</div>
          </div>
        ))}
      </div>

      {/* Emergency-wise Distribution Chart */}
      <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-4">
        <h2 className="text-sm font-semibold text-white mb-4">
          Emergency-Wise Distribution &amp; Impacted Population
        </h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.emergencyDistribution || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
              <XAxis dataKey="type" stroke="#64748B" fontSize={11} />
              <YAxis stroke="#64748B" fontSize={11} allowDecimals={false} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }}
              />
              <Bar dataKey="count" fill="#22D3EE" name="Incidents" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Filtered Dispatches Table */}
      <div className="rounded-xl bg-[#0D1424] border border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 font-mono uppercase text-[11px]">
            <tr>
              <th className="py-3 px-4">Code</th>
              <th className="py-3 px-4">Origin</th>
              <th className="py-3 px-4">Destination</th>
              <th className="py-3 px-4">Distance</th>
              <th className="py-3 px-4">Risk</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {(data?.deliveries || []).map((d) => (
              <tr key={d.id}>
                <td className="py-2.5 px-4 font-mono text-cyan-300">{d.dispatchCode}</td>
                <td className="py-2.5 px-4 text-slate-300">{d.originName}</td>
                <td className="py-2.5 px-4 text-slate-300">{d.destinationName}</td>
                <td className="py-2.5 px-4 font-mono">{d.distanceKm} km</td>
                <td className="py-2.5 px-4 font-mono">{d.routeRiskScore}/100</td>
                <td className="py-2.5 px-4">
                  <StatusBadge label={d.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
