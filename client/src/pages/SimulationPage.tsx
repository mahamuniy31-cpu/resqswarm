import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CloudRain,
  FlaskConical,
  Play,
  RotateCcw,
  Truck,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function SimulationPage() {
  const { canManageEmergencies, canManageLogistics } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [autoOrchestrate, setAutoOrchestrate] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['simulation-scenarios'],
    queryFn: api.getSimulationScenarios,
  });

  const [overrideActive, setOverrideActive] = useState(false);
  const [rainfallMmHr, setRainfallMmHr] = useState(45);
  const [windSpeedKmh, setWindSpeedKmh] = useState(35);
  const [condition, setCondition] = useState('Monsoon Heavy Squall');

  useEffect(() => {
    if (data?.weather) {
      setOverrideActive(data.weather.overrideActive);
      setRainfallMmHr(data.weather.rainfallMmHr);
      setWindSpeedKmh(data.weather.windSpeedKmh);
      setCondition(data.weather.condition);
    }
  }, [data?.weather]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['overview'] });
    queryClient.invalidateQueries({ queryKey: ['emergencies'] });
    queryClient.invalidateQueries({ queryKey: ['hazards'] });
    queryClient.invalidateQueries({ queryKey: ['agent-runs'] });
    queryClient.invalidateQueries({ queryKey: ['deliveries'] });
    queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    queryClient.invalidateQueries({ queryKey: ['simulation-scenarios'] });
  };

  const triggerMut = useMutation({
    mutationFn: (scenarioId: string) => api.triggerSimulation(scenarioId, autoOrchestrate),
    onSuccess: (res) => {
      invalidateAll();
      setFeedback(
        `Injected scenario "${res.emergency.title}" + hazard "${res.hazard.title}"${
          res.plan ? ' + AI Swarm Plan staged for Human Approval.' : '.'
        }`
      );
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const weatherMut = useMutation({
    mutationFn: api.updateSimWeather,
    onSuccess: () => {
      invalidateAll();
      setFeedback('Simulation weather parameters updated.');
    },
  });

  const tickMut = useMutation({
    mutationFn: api.advanceDeliverySimulation,
    onSuccess: (res) => {
      invalidateAll();
      setFeedback(
        `Simulated fleet tick updated ${res.updatedCount} active dispatches.${
          res.completedCodes.length ? ` Completed: ${res.completedCodes.join(', ')}` : ''
        }`
      );
    },
  });

  const resetMut = useMutation({
    mutationFn: api.resetSimulation,
    onSuccess: (res) => {
      invalidateAll();
      setFeedback(res.message);
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <FlaskConical className="h-6 w-6 text-cyan-400" />
            Emergency Simulation Centre
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Inject realistic Pune disaster scenarios, override monsoon severity, step fleet movement, or reset to baseline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canManageLogistics || tickMut.isPending}
            onClick={() => tickMut.mutate()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-medium hover:bg-emerald-500/25 disabled:opacity-40"
          >
            <Truck className="h-4 w-4" />
            Advance Fleet Telemetry (+25%)
          </button>

          <button
            type="button"
            disabled={!canManageEmergencies || resetMut.isPending}
            onClick={() => resetMut.mutate()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 text-slate-200 text-xs font-medium hover:border-amber-500/40 hover:text-amber-300 disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Baseline
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg bg-cyan-500/10 border border-cyan-500/30 px-4 py-2.5 text-xs text-cyan-200 flex items-center justify-between gap-3">
          <span>{feedback}</span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/app/agents')}
              className="underline text-cyan-300"
            >
              View AI Swarm →
            </button>
            <button
              type="button"
              onClick={() => navigate('/app/map')}
              className="underline text-cyan-300"
            >
              View GIS Map →
            </button>
          </div>
        </div>
      )}

      {/* Disaster Scenario Presets */}
      <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Pune Disaster Scenario Presets</h2>
            <p className="text-xs text-slate-400">
              Each scenario injects a localized emergency, road hazard closure, and weather spike.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoOrchestrate}
              onChange={(e) => setAutoOrchestrate(e.target.checked)}
              className="rounded border-slate-600 accent-cyan-500"
            />
            Auto-run 6-Agent Swarm on Trigger
          </label>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {(data?.scenarios || []).map((sc) => (
            <div
              key={sc.id}
              className="rounded-xl bg-[#070B14] border border-slate-800 p-4 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-cyan-400">{sc.type}</span>
                  <StatusBadge label={sc.severity} />
                </div>
                <h3 className="font-display font-bold text-base text-white">{sc.name}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{sc.description}</p>
                <div className="text-[11px] font-mono text-slate-500 pt-1">
                  {sc.location} · {sc.affectedPopulation.toLocaleString()} impacted ·{' '}
                  {sc.rainfallMmHr} mm/hr
                </div>
              </div>

              <button
                type="button"
                disabled={!canManageEmergencies || triggerMut.isPending}
                onClick={() => triggerMut.mutate(sc.id)}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 disabled:opacity-40"
              >
                <Zap className="h-3.5 w-3.5" />
                Trigger Scenario
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Weather Override Controls */}
      <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CloudRain className="h-5 w-5 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">
              Simulated Weather Telemetry Controls
            </h2>
          </div>
          <StatusBadge label={overrideActive ? 'warning' : 'info'} />
        </div>

        <div className="grid sm:grid-cols-4 gap-4 text-xs items-end">
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer pb-2">
            <input
              type="checkbox"
              checked={overrideActive}
              onChange={(e) => setOverrideActive(e.target.checked)}
              className="accent-cyan-500"
            />
            Enable Weather Override
          </label>

          <div>
            <label className="block text-slate-400 mb-1">
              Rainfall Intensity: <span className="font-mono text-cyan-300">{rainfallMmHr} mm/hr</span>
            </label>
            <input
              type="range"
              min={0}
              max={120}
              value={rainfallMmHr}
              onChange={(e) => setRainfallMmHr(Number(e.target.value))}
              className="w-full accent-cyan-500"
            />
          </div>

          <div>
            <label className="block text-slate-400 mb-1">
              Wind Speed: <span className="font-mono text-cyan-300">{windSpeedKmh} km/h</span>
            </label>
            <input
              type="range"
              min={0}
              max={110}
              value={windSpeedKmh}
              onChange={(e) => setWindSpeedKmh(Number(e.target.value))}
              className="w-full accent-cyan-500"
            />
          </div>

          <button
            type="button"
            disabled={!canManageLogistics}
            onClick={() =>
              weatherMut.mutate({ overrideActive, rainfallMmHr, windSpeedKmh, condition })
            }
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-cyan-300 hover:border-cyan-500/50 disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            Apply Weather Override
          </button>
        </div>
      </div>
    </div>
  );
}
