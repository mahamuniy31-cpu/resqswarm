import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Boxes,
  ClipboardList,
  Droplets,
  HeartPulse,
  Package,
  Truck,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../components/StatusBadge';
import { api } from '../lib/api';

const FILTERS = ['All', 'Critical', 'High', 'Medium', 'Resolved'] as const;
const PIE_COLORS = ['#22D3EE', '#10B981', '#F59E0B', '#EF4444', '#6366F1'];

export function DashboardPage() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');

  const { data, isLoading, error } = useQuery({
    queryKey: ['overview', filter],
    queryFn: () => api.getOverview(filter),
    refetchInterval: 8_000,
  });

  if (isLoading) {
    return (
      <div className="p-8 text-sm text-slate-400">Loading Command Centre telemetry...</div>
    );
  }
  if (error || !data) {
    return (
      <div className="p-6 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300">
        Failed to load dashboard telemetry: {error instanceof Error ? error.message : 'Unknown error'}
      </div>
    );
  }

  const kpis = [
    {
      label: 'Active Emergencies',
      value: data.kpis.totalActiveEmergencies,
      icon: AlertTriangle,
      tone: 'text-cyan-400',
    },
    {
      label: 'Critical Zones',
      value: data.kpis.criticalEmergencyZones,
      icon: AlertOctagon,
      tone: 'text-red-400',
    },
    {
      label: 'Available Vehicles',
      value: `${data.kpis.availableReliefVehicles}/${data.kpis.totalVehicles}`,
      icon: Truck,
      tone: 'text-emerald-400',
    },
    {
      label: 'Active Deliveries',
      value: data.kpis.activeDeliveries,
      icon: Activity,
      tone: 'text-cyan-300',
    },
    {
      label: 'Food Supplies (Free)',
      value: data.kpis.availableFoodSupplies.toLocaleString(),
      icon: Package,
      tone: 'text-slate-100',
    },
    {
      label: 'Water Supplies (Free)',
      value: data.kpis.availableWaterSupplies.toLocaleString(),
      icon: Droplets,
      tone: 'text-cyan-300',
    },
    {
      label: 'Medical Kits (Free)',
      value: data.kpis.availableMedicalKits.toLocaleString(),
      icon: HeartPulse,
      tone: 'text-emerald-300',
    },
    {
      label: 'Pending Requests',
      value: data.kpis.pendingEmergencyRequests,
      icon: ClipboardList,
      tone: 'text-amber-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Emergency Operations Command Centre
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Source: {data.storageMode === 'SUPABASE_POSTGRES' ? 'Supabase PostgreSQL' : 'Seeded Pune Demonstration Store'} · AI:{' '}
            {data.aiStatus.fallbackMode ? 'Deterministic Rule-Based Fallback' : `Gemini (${data.aiStatus.model})`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-[#0D1424] border border-slate-800 rounded-lg p-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                filter === f
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl bg-[#0D1424] border border-slate-800/90 p-4 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">{kpi.label}</span>
                <Icon className={`h-4 w-4 ${kpi.tone}`} />
              </div>
              <div className={`mt-2 font-display text-2xl font-bold ${kpi.tone}`}>{kpi.value}</div>
            </div>
          );
        })}
      </div>

      {/* Charts Row 1 */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">1. Emergency Response Activity</h2>
            <span className="text-[11px] font-mono text-slate-400">Detected vs Dispatched</span>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.charts.emergencyActivitySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="window" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="detected"
                  stroke="#EF4444"
                  fill="#EF4444"
                  fillOpacity={0.18}
                  name="Emergencies"
                />
                <Area
                  type="monotone"
                  dataKey="dispatched"
                  stroke="#22D3EE"
                  fill="#22D3EE"
                  fillOpacity={0.22}
                  name="Dispatches"
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  stroke="#10B981"
                  fill="#10B981"
                  fillOpacity={0.18}
                  name="Resolved"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">2. Resource Distribution</h2>
            <span className="text-[11px] font-mono text-slate-400">Available vs Reserved</span>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.resourceDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="category" stroke="#64748B" fontSize={10} interval={0} angle={-15} textAnchor="end" height={45} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }}
                />
                <Bar dataKey="available" stackId="a" fill="#22D3EE" name="Available" radius={[0, 0, 0, 0]} />
                <Bar dataKey="reserved" stackId="a" fill="#F59E0B" name="Reserved" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 (3 Charts) */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-4">
          <h2 className="text-sm font-semibold text-white mb-3">3. Delivery Completion Stats</h2>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.charts.deliveryStats}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={68}
                  paddingAngle={3}
                >
                  {data.charts.deliveryStats.map((entry, idx) => (
                    <Cell key={entry.status} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2 justify-center mt-1">
            {data.charts.deliveryStats.map((s, idx) => (
              <span key={s.status} className="text-[11px] text-slate-300 flex items-center gap-1">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                />
                {s.status}: {s.count}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-4">
          <h2 className="text-sm font-semibold text-white mb-3">4. Vehicle Utilisation</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.vehicleStatuses}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="status" stroke="#64748B" fontSize={10} />
                <YAxis stroke="#64748B" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }}
                />
                <Bar dataKey="count" fill="#10B981" name="Vehicles" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-4">
          <h2 className="text-sm font-semibold text-white mb-3">5. Emergency Priority Split</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.priorityDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="severity" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }}
                />
                <Bar dataKey="count" name="Emergencies" radius={[4, 4, 0, 0]}>
                  {data.charts.priorityDistribution.map((entry) => (
                    <Cell
                      key={entry.severity}
                      fill={
                        entry.severity === 'Critical'
                          ? '#EF4444'
                          : entry.severity === 'High'
                          ? '#F59E0B'
                          : entry.severity === 'Medium'
                          ? '#22D3EE'
                          : '#10B981'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Split: Filtered Emergencies + Live Activity Feed */}
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl bg-[#0D1424] border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Emergencies ({filter}) — {data.emergencies.length}
            </h2>
            <Link to="/app/emergencies" className="text-xs text-cyan-400 hover:text-cyan-300">
              Manage all
            </Link>
          </div>

          <div className="divide-y divide-slate-800/70">
            {data.emergencies.map((em) => (
              <div key={em.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-100">{em.title}</span>
                    <StatusBadge label={em.severity} />
                    <StatusBadge label={em.status} />
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {em.type} · {em.location} · {em.affectedPopulation.toLocaleString()} affected
                  </div>
                </div>
                <Link
                  to="/app/agents"
                  className="shrink-0 text-xs px-2.5 py-1.5 rounded-md bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/20"
                >
                  Swarm Plan
                </Link>
              </div>
            ))}
            {data.emergencies.length === 0 && (
              <div className="py-6 text-center text-xs text-slate-500">
                No emergencies match "{filter}".
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl bg-[#0D1424] border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Boxes className="h-4 w-4 text-cyan-400" />
              Live Operational Feed
            </h2>
            <span className="text-[11px] font-mono text-slate-400">Latest Events</span>
          </div>
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {data.recentActivity.map((log) => (
              <div
                key={log.id}
                className="rounded-lg bg-[#070B14] border border-slate-800/80 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100">{log.title}</span>
                  <StatusBadge label={log.severity} />
                </div>
                <p className="text-xs text-slate-400">{log.description}</p>
                <div className="text-[10px] font-mono text-slate-500 flex justify-between">
                  <span>{log.actor}</span>
                  <span>{new Date(log.createdAt).toLocaleTimeString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
