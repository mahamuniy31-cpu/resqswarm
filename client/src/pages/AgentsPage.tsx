import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  CloudRain,
  Cpu,
  Play,
  Route,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Boxes,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const PIPELINE_STAGES = [
  'Emergency Created',
  'Master Coordinator',
  'Weather + Inventory (Parallel)',
  'Route Optimisation',
  'Fleet Management',
  'Human Approval Gate',
  'Dispatch Agent',
  'Delivery Monitoring',
  'Dashboard Updated',
];

export function AgentsPage() {
  const { canApproveDispatch } = useAuth();
  const queryClient = useQueryClient();
  const [selectedEmergencyId, setSelectedEmergencyId] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: emData } = useQuery({
    queryKey: ['emergencies'],
    queryFn: api.getEmergencies,
  });

  const { data: agentData } = useQuery({
    queryKey: ['agent-runs'],
    queryFn: api.getAgentRuns,
    refetchInterval: 6_000,
  });

  const emergencies = emData?.emergencies || [];
  const activeEmergencyId = selectedEmergencyId || emergencies[0]?.id || '';

  const orchestrateMut = useMutation({
    mutationFn: api.orchestrateEmergency,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['agent-runs'] });
      queryClient.invalidateQueries({ queryKey: ['emergencies'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      setFeedback(
        `Swarm orchestration complete (${res.plan.executionMode}). Plan staged at Human Approval Gate.`
      );
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const approveMut = useMutation({
    mutationFn: api.approvePlan,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['agent-runs'] });
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      setFeedback(
        `Human approval granted. Dispatch Agent launched ${res.delivery.dispatchCode} (${res.delivery.distanceKm} km).`
      );
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const rejectMut = useMutation({
    mutationFn: (id: string) => api.rejectPlan(id, 'Declined by coordinator for manual revision.'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agent-runs'] });
      setFeedback('Plan rejected.');
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const aiStatus = agentData?.aiStatus;

  return (
    <div className="space-y-6">
      {/* Header + Launch Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Bot className="h-6 w-6 text-cyan-400" />
            AI Multi-Agent Control Centre
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            6 collaborative agents · Zod-validated JSON schemas ·{' '}
            {aiStatus?.fallbackMode
              ? 'Deterministic Rule-Based Fallback Active'
              : `Gemini Live (${aiStatus?.model})`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Target Emergency"
            value={activeEmergencyId}
            onChange={(e) => setSelectedEmergencyId(e.target.value)}
            className="rounded-lg bg-[#0D1424] border border-slate-700 px-3 py-2 text-xs text-slate-100 max-w-xs"
          >
            {emergencies.map((em) => (
              <option key={em.id} value={em.id}>
                [{em.severity}] {em.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!canApproveDispatch || !activeEmergencyId || orchestrateMut.isPending}
            onClick={() => orchestrateMut.mutate(activeEmergencyId)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-cyan-400 disabled:opacity-40"
          >
            <Play className="h-4 w-4" />
            {orchestrateMut.isPending ? 'Orchestrating...' : 'Run 6-Agent Swarm'}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg bg-cyan-500/10 border border-cyan-500/30 px-4 py-2.5 text-xs text-cyan-200">
          {feedback}
        </div>
      )}

      {/* Orchestration Pipeline Visualization */}
      <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-4">
        <div className="text-xs font-mono uppercase tracking-wider text-cyan-400 mb-3">
          Orchestration Workflow Architecture
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {PIPELINE_STAGES.map((stage, idx) => (
            <div key={stage} className="flex items-center gap-2">
              <div
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                  stage === 'Human Approval Gate'
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-[#070B14] border-slate-800 text-slate-200'
                }`}
              >
                {stage}
              </div>
              {idx < PIPELINE_STAGES.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-slate-600 shrink-0" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Coordinator Plans & Human Approval Queue */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold text-white">
          Master Coordinator Plans &amp; Human Approval Queue ({agentData?.plans?.length || 0})
        </h2>

        {(agentData?.plans || []).length === 0 ? (
          <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-6 text-center text-xs text-slate-400">
            No swarm plans executed yet. Select an emergency above and click{' '}
            <strong className="text-cyan-300">Run 6-Agent Swarm</strong> to watch all agents
            collaborate.
          </div>
        ) : (
          <div className="grid gap-4">
            {(agentData?.plans || []).map((plan) => (
              <div
                key={plan.orchestrationId}
                className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Cpu className="h-4 w-4 text-cyan-400" />
                      <span className="font-display font-bold text-base text-white">
                        {plan.emergencyTitle}
                      </span>
                      <StatusBadge label={plan.approvalStatus} />
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {plan.executionMode === 'GEMINI_AI' ? 'Gemini AI' : 'Rule-Based Fallback'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1.5">{plan.situationSummary}</p>
                  </div>

                  {plan.approvalStatus === 'Pending Approval' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={!canApproveDispatch || approveMut.isPending}
                        onClick={() => approveMut.mutate(plan.orchestrationId)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 disabled:opacity-40"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        Approve &amp; Dispatch
                      </button>
                      <button
                        type="button"
                        disabled={!canApproveDispatch || rejectMut.isPending}
                        onClick={() => rejectMut.mutate(plan.orchestrationId)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-500/40 text-red-300 text-xs hover:bg-red-500/15 disabled:opacity-40"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>

                {/* 4 Sub-Agent Structured Cards */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3 space-y-1">
                    <div className="flex items-center justify-between text-cyan-300 font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <CloudRain className="h-3.5 w-3.5" /> Weather Agent
                      </span>
                      <StatusBadge label={plan.weather.riskLevel} />
                    </div>
                    <div className="text-slate-300">Rainfall Risk: {plan.weather.rainfallRisk}%</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      Source: {plan.weather.sourceType}
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3 space-y-1">
                    <div className="flex items-center justify-between text-cyan-300 font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <Boxes className="h-3.5 w-3.5" /> Inventory Agent
                      </span>
                      <span className="font-mono text-[11px] text-slate-300">
                        {plan.inventory.fulfilmentReadiness}
                      </span>
                    </div>
                    <div className="text-slate-300 truncate">
                      {plan.inventory.recommendedWarehouse}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Shortages: {plan.inventory.shortages.length}
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3 space-y-1">
                    <div className="flex items-center justify-between text-cyan-300 font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <Route className="h-3.5 w-3.5" /> Route Agent
                      </span>
                      <span className="font-mono text-[11px] text-slate-300">
                        {plan.route.routingProvider}
                      </span>
                    </div>
                    <div className="text-slate-300">
                      {plan.route.distanceKm} km · ~{plan.route.estimatedDurationMin} min
                    </div>
                    <div className="text-[11px] text-amber-300">
                      Risk Score: {plan.route.routeRiskScore}/100
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3 space-y-1">
                    <div className="flex items-center justify-between text-cyan-300 font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <Truck className="h-3.5 w-3.5" /> Fleet Agent
                      </span>
                      <span className="font-mono text-[11px] text-emerald-300">
                        {plan.fleet.capacityUtilizationPct}% load
                      </span>
                    </div>
                    <div className="text-slate-200 truncate">
                      {plan.fleet.assignedVehicleName || 'No idle vehicle'}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {plan.fleet.registrationNumber || 'Reassignment needed'}
                    </div>
                  </div>
                </div>

                {/* Operational Plan & Proposed Cargo */}
                <div className="grid lg:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3 space-y-1.5">
                    <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
                      Coordinator Operational Plan
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-400">
                      {plan.operationalPlan.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3 space-y-1.5">
                    <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                      Proposed Relief Allocation ({plan.proposedItems.length} lines)
                    </div>
                    <div className="space-y-1">
                      {plan.proposedItems.map((pi, i) => (
                        <div key={i} className="flex justify-between text-slate-300">
                          <span>{pi.itemName}</span>
                          <span className="font-mono text-cyan-300">
                            {pi.quantity} {pi.unit}
                          </span>
                        </div>
                      ))}
                      {plan.proposedItems.length === 0 && (
                        <div className="text-red-400">No allocatable stock found in warehouses.</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Agent Execution History Log */}
      <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Clock className="h-4 w-4 text-cyan-400" />
            Agent Execution History ({agentData?.runs?.length || 0} runs)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400 font-mono uppercase text-[11px]">
              <tr>
                <th className="py-2.5 px-3">Agent</th>
                <th className="py-2.5 px-3">Task</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Mode</th>
                <th className="py-2.5 px-3">Duration</th>
                <th className="py-2.5 px-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(agentData?.runs || []).map((run) => (
                <tr key={run.id} className="hover:bg-slate-800/30">
                  <td className="py-2.5 px-3 font-semibold text-cyan-300 whitespace-nowrap">
                    {run.agentName}
                  </td>
                  <td className="py-2.5 px-3 text-slate-300 max-w-md">{run.taskDescription}</td>
                  <td className="py-2.5 px-3">
                    <StatusBadge label={run.executionStatus} />
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400">
                    {run.executionMode === 'GEMINI_AI' ? 'GEMINI' : 'FALLBACK'}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-300">{run.durationMs} ms</td>
                  <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">
                    {new Date(run.createdAt).toLocaleTimeString()}
                  </td>
                </tr>
              ))}
              {(!agentData?.runs || agentData.runs.length === 0) && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    Run the AI Multi-Agent Swarm to inspect per-agent execution logs.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
