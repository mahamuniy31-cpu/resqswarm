import { clsx } from 'clsx';

const TONE_MAP: Record<string, string> = {
  Critical: 'bg-red-500/15 text-red-400 border-red-500/30',
  CRITICAL: 'bg-red-500/15 text-red-400 border-red-500/30',
  critical: 'bg-red-500/15 text-red-400 border-red-500/30',
  Failed: 'bg-red-500/15 text-red-400 border-red-500/30',
  'Out of Stock': 'bg-red-500/15 text-red-400 border-red-500/30',
  Unavailable: 'bg-red-500/15 text-red-400 border-red-500/30',
  Rejected: 'bg-red-500/15 text-red-400 border-red-500/30',
  'Requires Supplier Procurement': 'bg-red-500/15 text-red-400 border-red-500/30',

  High: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  HIGH: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  warning: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'Low Stock': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Limited: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'Pending Approval': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'Awaiting Approval': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'Partially Available': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Maintenance: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',

  Medium: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  MEDIUM: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  Planning: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  Assessing: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  Dispatched: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  'In Transit': 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  info: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',

  Low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  LOW: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Delivered: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Fulfilled: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Approved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Available: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  'In Stock': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  'Fully Available': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Operational: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  success: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
};

export function StatusBadge({ label, className }: { label: string; className?: string }) {
  const tone = TONE_MAP[label] || 'bg-slate-800 text-slate-300 border-slate-700';
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap',
        tone,
        className
      )}
    >
      {label}
    </span>
  );
}
