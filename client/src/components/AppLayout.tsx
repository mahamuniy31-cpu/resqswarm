import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  Boxes,
  CheckCheck,
  ClipboardList,
  FlaskConical,
  LayoutDashboard,
  MapPin,
  Menu,
  Radio,
  Settings,
  Shield,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { UserRole } from '../types/api';
import { StatusBadge } from './StatusBadge';

const NAV_ITEMS = [
  { to: '/app/dashboard', label: 'Command Centre', icon: LayoutDashboard },
  { to: '/app/emergencies', label: 'Emergencies', icon: AlertTriangle },
  { to: '/app/map', label: 'Live GIS Map', icon: MapPin },
  { to: '/app/agents', label: 'AI Agent Swarm', icon: Bot },
  { to: '/app/inventory', label: 'Supply & Inventory', icon: Boxes },
  { to: '/app/suppliers', label: 'Suppliers', icon: Users },
  { to: '/app/fleet', label: 'Fleet Vehicles', icon: Truck },
  { to: '/app/requests', label: 'Requests & Dispatch', icon: ClipboardList },
  { to: '/app/analytics', label: 'Analytics & CSV', icon: BarChart3 },
  { to: '/app/simulation', label: 'Simulation Centre', icon: FlaskConical },
  { to: '/app/settings', label: 'AI & Access Control', icon: Settings },
];

const ROLES: UserRole[] = [
  'Administrator',
  'Emergency Coordinator',
  'Logistics Operator',
  'Viewer',
];

export function AppLayout() {
  const { role, setRole } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: overview } = useQuery({
    queryKey: ['overview', 'All'],
    queryFn: () => api.getOverview('All'),
    refetchInterval: 10_000,
  });

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: api.getNotifications,
    refetchInterval: 8_000,
  });

  const markReadMut = useMutation({
    mutationFn: api.markNotificationRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
    },
  });

  const markAllReadMut = useMutation({
    mutationFn: api.markAllNotificationsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
    },
  });

  const unread = notifData?.unreadCount ?? overview?.unreadNotifications ?? 0;

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0B1120] border-r border-slate-800/80 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-400">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display font-bold text-base tracking-tight text-white">
                ResQSwarm
              </div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-400">
                Pune Ops Command
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800/80 space-y-2 text-xs">
          <div className="rounded-lg bg-[#0F172A] border border-slate-800 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">AI Engine</span>
              <span
                className={`font-mono text-[11px] ${
                  overview?.aiStatus?.fallbackMode ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {overview?.aiStatus?.fallbackMode ? 'Rule Fallback' : 'Gemini Live'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Datastore</span>
              <span className="font-mono text-[11px] text-cyan-400">
                {overview?.storageMode === 'SUPABASE_POSTGRES' ? 'Supabase DB' : 'Seeded Local'}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Command Header */}
        <header className="h-16 bg-[#0B1120]/90 backdrop-blur border-b border-slate-800/80 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-800 text-slate-300 hover:text-white"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
              <Activity className="h-4 w-4 text-cyan-400" />
              <span>Region: Pune, Maharashtra</span>
              {overview?.simulationWeather?.overrideActive && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] text-amber-300">
                  Simulation Weather Override Active
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* RBAC Role Switcher */}
            <div className="flex items-center gap-2 bg-[#0F172A] border border-slate-800 rounded-lg px-2.5 py-1.5">
              <Shield className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
              <select
                aria-label="Active RBAC Role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none cursor-pointer"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r} className="bg-[#0B1120] text-slate-100">
                    {r}
                  </option>
                ))}
              </select>
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-lg bg-[#0F172A] border border-slate-800 text-slate-300 hover:text-cyan-300 hover:border-cyan-500/40 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unread > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center">
                    {unread}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-[#0D1424] border border-slate-700/80 shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">
                      Operational Alerts ({unread} unread)
                    </span>
                    <button
                      type="button"
                      onClick={() => markAllReadMut.mutate()}
                      className="text-xs text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-800/70">
                    {(notifData?.notifications || []).slice(0, 12).map((n) => (
                      <div
                        key={n.id}
                        onClick={() => !n.isRead && markReadMut.mutate(n.id)}
                        className={`p-3.5 cursor-pointer transition-colors hover:bg-slate-800/40 ${
                          n.isRead ? 'opacity-65' : 'bg-cyan-500/5'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-100">{n.title}</span>
                          <StatusBadge label={n.severity} />
                        </div>
                        <p className="mt-1 text-xs text-slate-400">{n.message}</p>
                        <div className="mt-1.5 text-[10px] font-mono text-slate-500">
                          {new Date(n.createdAt).toLocaleTimeString()}
                        </div>
                      </div>
                    ))}
                    {(!notifData?.notifications || notifData.notifications.length === 0) && (
                      <div className="p-6 text-center text-xs text-slate-500">
                        No operational alerts recorded.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
