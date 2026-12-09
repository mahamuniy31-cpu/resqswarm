import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Boxes,
  CheckCircle2,
  CloudRain,
  Cpu,
  Database,
  Layers,
  MapPin,
  Radio,
  Route,
  ShieldCheck,
  Truck,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { api } from '../lib/api';

const SWARM_AGENTS = [
  {
    name: '1. Master Coordinator',
    role: 'Situation Analysis & Conflict Resolution',
    desc: 'Synthesizes incoming disaster telemetry, orchestrates specialist agents, and enforces Human Approval before dispatch.',
    icon: Cpu,
  },
  {
    name: '2. Weather Intelligence',
    role: 'Rainfall & Storm Risk Scoring',
    desc: 'Queries OpenWeather observations or Pune monsoon scenario telemetry to flag flood/wind hazards.',
    icon: CloudRain,
  },
  {
    name: '3. Inventory Intelligence',
    role: 'Stock Buffers & Supplier Matching',
    desc: 'Checks unreserved warehouse stock across Pune depots, detects deficits, and identifies backup suppliers.',
    icon: Boxes,
  },
  {
    name: '4. Route Optimisation',
    role: 'OSRM & Hazard-Aware Detours',
    desc: 'Evaluates road geometry with configurable closure penalties and Haversine fallbacks to bypass flooded roads.',
    icon: Route,
  },
  {
    name: '5. Fleet Management',
    role: 'Capacity & Vehicle Matching',
    desc: 'Pairs cargo volume and urgency with available trucks, ambulances, and utility 4x4s with zero double-assignment.',
    icon: Truck,
  },
  {
    name: '6. Dispatch & Monitoring',
    role: 'Atomic Execution & Telemetry',
    desc: 'Reserves stock atomically upon coordinator approval, issues dispatch orders, and monitors delivery completion.',
    icon: ShieldCheck,
  },
];

export function LandingPage() {
  const { data: overview } = useQuery({
    queryKey: ['overview', 'All'],
    queryFn: () => api.getOverview('All'),
  });

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-[#070B14]/90 backdrop-blur border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-400">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display font-bold text-lg text-white">ResQSwarm</span>
              <span className="hidden sm:inline-block ml-2 text-xs text-cyan-400 font-mono">
                Intelligence That Moves Relief Forward
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm text-slate-300 whitespace-nowrap">
            <a href="#problem" className="hover:text-cyan-300 transition-colors">
              Problem &amp; Solution
            </a>
            <a href="#agents" className="hover:text-cyan-300 transition-colors">
              AI Swarm
            </a>
            <a href="#workflow" className="hover:text-cyan-300 transition-colors">
              Workflow
            </a>
            <a href="#architecture" className="hover:text-cyan-300 transition-colors">
              Architecture
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/app/agents"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 transition-colors whitespace-nowrap"
            >
              Explore AI Agents
            </Link>
            <Link
              to="/app/dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-cyan-400 transition-colors whitespace-nowrap"
            >
              Launch Command Centre
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/80">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(6,182,212,0.14),_transparent_55%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-22 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-mono text-cyan-300">
              <Zap className="h-3.5 w-3.5" />
              Autonomous Disaster Logistics Swarm · Pune Demo Network
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
              When Every Second Matters, Intelligence Delivers.
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              An autonomous emergency response ecosystem that connects AI agents, suppliers, fleets
              and safe delivery routes to coordinate life-saving relief operations.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/app/dashboard"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors"
              >
                Launch Command Centre
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/app/agents"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#0D1424] border border-slate-700 text-slate-100 font-medium text-sm hover:border-cyan-500/50 hover:text-cyan-300 transition-colors"
              >
                <Bot className="h-4 w-4 text-cyan-400" />
                Explore AI Agents
              </Link>
            </div>
          </div>

          {/* Live Operational Preview powered by real API */}
          <div className="lg:col-span-5">
            <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <div className="text-xs font-mono uppercase tracking-wider text-cyan-400">
                    Operational Telemetry Preview
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {overview?.storageMode === 'SUPABASE_POSTGRES'
                      ? 'Connected to Supabase PostgreSQL'
                      : 'Seeded Pune Demonstration Dataset (Live API)'}
                  </div>
                </div>
                <StatusBadge label={overview ? 'Operational' : 'Connecting'} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-[#070B14] border border-slate-800/80 p-3">
                  <div className="text-xs text-slate-400">Active Emergencies</div>
                  <div className="text-2xl font-display font-bold text-white mt-1">
                    {overview?.kpis.totalActiveEmergencies ?? '—'}
                  </div>
                </div>
                <div className="rounded-lg bg-[#070B14] border border-slate-800/80 p-3">
                  <div className="text-xs text-slate-400">Critical Zones</div>
                  <div className="text-2xl font-display font-bold text-red-400 mt-1">
                    {overview?.kpis.criticalEmergencyZones ?? '—'}
                  </div>
                </div>
                <div className="rounded-lg bg-[#070B14] border border-slate-800/80 p-3">
                  <div className="text-xs text-slate-400">Available Vehicles</div>
                  <div className="text-2xl font-display font-bold text-emerald-400 mt-1">
                    {overview?.kpis.availableReliefVehicles ?? '—'}
                  </div>
                </div>
                <div className="rounded-lg bg-[#070B14] border border-slate-800/80 p-3">
                  <div className="text-xs text-slate-400">Active Dispatches</div>
                  <div className="text-2xl font-display font-bold text-cyan-400 mt-1">
                    {overview?.kpis.activeDeliveries ?? '—'}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-400">Recent Incident Feed</div>
                {(overview?.emergencies || []).slice(0, 2).map((em) => (
                  <div
                    key={em.id}
                    className="rounded-lg bg-[#070B14] border border-slate-800/80 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">{em.title}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {em.location} · {em.affectedPopulation.toLocaleString()} impacted
                      </div>
                    </div>
                    <StatusBadge label={em.severity} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Explanation */}
      <section id="problem" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-slate-800/60">
        <div className="max-w-3xl mb-10">
          <div className="text-xs font-mono uppercase tracking-widest text-cyan-400 mb-2">
            Why ResQSwarm Exists
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Eliminating Chaos Between Disaster Detection and Last-Mile Delivery
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-400">
            During floods, landslides, and supply disruptions, fragmented spreadsheets and blind
            routing cost critical hours. ResQSwarm unifies real-time hazard mapping, atomic stock
            control, and multi-agent coordination behind human oversight.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              title: 'Hazard-Aware Routing',
              desc: 'Penalizes manually flagged flooded bridges and road closures with OSRM geometry and Haversine fallback.',
              icon: MapPin,
            },
            {
              title: 'Atomic Stock Control',
              desc: 'Transactional reservations prevent over-allocation and negative stock across multi-warehouse hubs.',
              icon: Boxes,
            },
            {
              title: 'Human-in-the-Loop Gate',
              desc: 'AI agents plan and verify every constraint, but real-world dispatch never fires without coordinator approval.',
              icon: ShieldCheck,
            },
            {
              title: 'Deterministic Resilience',
              desc: 'Operates seamlessly with Gemini AI when configured, or falls back transparently to rule-based agents.',
              icon: CheckCircle2,
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-3"
              >
                <div className="h-10 w-10 rounded-lg bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display font-semibold text-white text-base">{card.title}</h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6-Agent Swarm Section */}
      <section id="agents" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-slate-800/60">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <div className="text-xs font-mono uppercase tracking-widest text-cyan-400 mb-2">
              Six Specialised AI Agents
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Collaborative Multi-Agent Orchestration
            </h2>
          </div>
          <Link
            to="/app/agents"
            className="text-sm text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1.5 font-medium"
          >
            Open AI Agent Control Centre <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {SWARM_AGENTS.map((agent) => {
            const Icon = agent.icon;
            return (
              <div
                key={agent.name}
                className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-3 hover:border-cyan-500/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-display font-semibold text-sm text-white">{agent.name}</div>
                    <div className="text-xs text-cyan-400">{agent.role}</div>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{agent.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Emergency Response Workflow */}
      <section id="workflow" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-slate-800/60">
        <div className="text-xs font-mono uppercase tracking-widest text-cyan-400 mb-2">
          End-to-End Pipeline
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-8">
          Operational Response Lifecycle
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { step: '01', title: 'Emergency Created', desc: 'Coordinates, severity & needs logged.' },
            { step: '02', title: 'Concurrent Intel', desc: 'Weather & Inventory agents evaluate risk & stock.' },
            { step: '03', title: 'Route & Fleet Match', desc: 'Hazard-aware routing + conflict-free vehicle pick.' },
            { step: '04', title: 'Human Approval', desc: 'Coordinator verifies plan & authorizes release.' },
            { step: '05', title: 'Dispatch & Telemetry', desc: 'Stock reserved atomically & tracked on GIS map.' },
          ].map((item) => (
            <div key={item.step} className="rounded-xl bg-[#0D1424] border border-slate-800 p-4">
              <div className="text-xs font-mono text-cyan-400 mb-1">STAGE {item.step}</div>
              <div className="font-display font-semibold text-sm text-white">{item.title}</div>
              <div className="text-xs text-slate-400 mt-1">{item.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Architecture */}
      <section id="architecture" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-slate-800/60">
        <div className="text-xs font-mono uppercase tracking-widest text-cyan-400 mb-2">
          Technology Architecture
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-8">
          Production-Grade Full-Stack Stack
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-2">
            <Layers className="h-5 w-5 text-cyan-400" />
            <div className="font-semibold text-white">Frontend Command UI</div>
            <div className="text-xs text-slate-400">
              React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, Recharts, Leaflet &amp; OpenStreetMap.
            </div>
          </div>
          <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-2">
            <Cpu className="h-5 w-5 text-cyan-400" />
            <div className="font-semibold text-white">Backend &amp; Validation</div>
            <div className="text-xs text-slate-400">
              Node.js, Express.js, TypeScript REST API, strict Zod schema enforcement &amp; RBAC middleware.
            </div>
          </div>
          <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-2">
            <Database className="h-5 w-5 text-cyan-400" />
            <div className="font-semibold text-white">Supabase PostgreSQL</div>
            <div className="text-xs text-slate-400">
              14 relational tables, atomic reservation RPC, Row Level Security policies &amp; local seeded fallback.
            </div>
          </div>
          <div className="rounded-xl bg-[#0D1424] border border-slate-800 p-5 space-y-2">
            <AlertTriangle className="h-5 w-5 text-cyan-400" />
            <div className="font-semibold text-white">AI &amp; External Feeds</div>
            <div className="text-xs text-slate-400">
              Gemini API structured JSON reasoning, OpenWeather conditions &amp; OSRM routing with deterministic fallbacks.
            </div>
          </div>
        </div>
      </section>

      {/* CTA & Footer */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 text-center space-y-5">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
          Ready to Coordinate Relief Operations?
        </h2>
        <p className="text-sm text-slate-400 max-w-xl mx-auto">
          Inspect live Pune emergency zones on the GIS map, run the 6-agent swarm, or test a
          monsoon flash-flood scenario inside the Simulation Centre.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            to="/app/dashboard"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400"
          >
            Launch Command Centre
          </Link>
          <Link
            to="/app/simulation"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-700 text-slate-200 text-sm hover:border-cyan-500/50"
          >
            Open Simulation Centre
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-6 px-4 text-center text-xs text-slate-500">
        ResQSwarm — Autonomous Emergency Response &amp; Supply Chain Logistics Platform · Intelligence
        That Moves Relief Forward.
      </footer>
    </div>
  );
}
