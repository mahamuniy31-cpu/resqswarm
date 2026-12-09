import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Bell, Cpu, RefreshCw, Shield } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { UserRole } from '../types/api';

const ROLE_PERMISSIONS: Array<{ role: UserRole; permissions: string }> = [
  {
    role: 'Administrator',
    permissions: 'Full system access: emergencies, inventory, suppliers, fleet, dispatch approvals, simulation reset.',
  },
  {
    role: 'Emergency Coordinator',
    permissions: 'Create/edit emergencies, trigger AI swarm, approve/reject dispatch plans & relief requests.',
  },
  {
    role: 'Logistics Operator',
    permissions: 'Manage inventory, suppliers, vehicles, road hazards, and update delivery execution statuses.',
  },
  {
    role: 'Viewer',
    permissions: 'Read-only situational awareness across dashboard, GIS map, analytics, and logs.',
  },
];

export function SettingsPage() {
  const { role, setRole } = useAuth();
  const queryClient = useQueryClient();

  const { data: aiConfig } = useQuery({
    queryKey: ['ai-config'],
    queryFn: api.getAiConfig,
  });

  const { data: activityData } = useQuery({
    queryKey: ['activity-logs'],
    queryFn: api.getActivity,
  });

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: api.getNotifications,
  });

  const testAiMut = useMutation({
    mutationFn: api.testAiConfig,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ai-config'] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
          AI Configuration, Access Control &amp; Audit History
        </h1>
        <p className="text-xs sm:text-sm text-slate-400">
          API keys are never exposed in client code or status payloads.
        </p>
      </div>

      {/* AI Config Card + RBAC Matrix */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Cpu className="h-4 w-4 text-cyan-400" />
              AI Intelligence &amp; Fallback Status
            </h2>
            <button
              type="button"
              onClick={() => testAiMut.mutate()}
              disabled={testAiMut.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-cyan-300 hover:border-cyan-500/40"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${testAiMut.isPending ? 'animate-spin' : ''}`} />
              Verify AI Connection
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3">
              <div className="text-slate-400">Provider</div>
              <div className="font-semibold text-white mt-0.5">{aiConfig?.provider || 'Google Gemini API'}</div>
            </div>
            <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3">
              <div className="text-slate-400">Model</div>
              <div className="font-mono text-cyan-300 mt-0.5">{aiConfig?.model || 'gemini-2.5-flash'}</div>
            </div>
            <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3">
              <div className="text-slate-400">API Key Status</div>
              <div className="font-mono mt-0.5 text-slate-200">
                {aiConfig?.apiConfigured ? 'Configured (Server-side)' : 'Not Configured'}
              </div>
            </div>
            <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3">
              <div className="text-slate-400">Connection / Fallback Mode</div>
              <div
                className={`font-semibold mt-0.5 ${
                  aiConfig?.fallbackMode ? 'text-amber-300' : 'text-emerald-400'
                }`}
              >
                {aiConfig?.connectionStatus || 'Fallback Active'}{' '}
                {aiConfig?.fallbackMode ? '(Deterministic Agents Active)' : ''}
              </div>
            </div>
          </div>

          {aiConfig?.lastError && (
            <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-200">
              {aiConfig.lastError}
            </div>
          )}
        </div>

        {/* RBAC Role Switcher & Matrix */}
        <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Shield className="h-4 w-4 text-cyan-400" />
              Role-Based Access Control (Active: {role})
            </h2>
          </div>
          <div className="space-y-2 text-xs">
            {ROLE_PERMISSIONS.map((rp) => (
              <div
                key={rp.role}
                onClick={() => setRole(rp.role)}
                className={`rounded-lg border p-3 cursor-pointer transition-colors ${
                  role === rp.role
                    ? 'bg-cyan-500/10 border-cyan-500/50'
                    : 'bg-[#070B14] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">{rp.role}</span>
                  {role === rp.role && (
                    <span className="text-[10px] font-mono text-cyan-300">ACTIVE SESSION</span>
                  )}
                </div>
                <div className="text-slate-400 mt-1">{rp.permissions}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Persistent Notifications & Activity History */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Bell className="h-4 w-4 text-cyan-400" />
            Notification History ({notifData?.notifications?.length || 0})
          </h2>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1 text-xs">
            {(notifData?.notifications || []).map((n) => (
              <div key={n.id} className="rounded-lg bg-[#070B14] border border-slate-800 p-3">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-slate-100">{n.title}</span>
                  <StatusBadge label={n.severity} />
                </div>
                <div className="text-slate-400 mt-1">{n.message}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Activity className="h-4 w-4 text-cyan-400" />
            Operational Audit Log ({activityData?.activityLogs?.length || 0})
          </h2>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1 text-xs">
            {(activityData?.activityLogs || []).map((a) => (
              <div key={a.id} className="rounded-lg bg-[#070B14] border border-slate-800 p-3">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-slate-100">{a.title}</span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {new Date(a.createdAt).toLocaleTimeString()}
                  </span>
                </div>
                <div className="text-slate-400 mt-1">{a.description}</div>
                <div className="text-[10px] font-mono text-cyan-400 mt-1">Actor: {a.actor}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
