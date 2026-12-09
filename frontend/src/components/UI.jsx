import React from 'react';
import { Radio, FlaskConical } from 'lucide-react';

export function DemoBadge({ demo = true, label }) {
  if (!demo) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold tracking-wide text-emerald-800 border border-emerald-500/30">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
        </span>
        <Radio className="h-3 w-3" />
        {label || 'LIVE DEVICE DATA'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-1 text-[11px] font-bold tracking-wide text-amber-800 border border-amber-400/40">
      <FlaskConical className="h-3 w-3 text-amber-600" />
      {label || 'SIMULATED DEMO'}
    </span>
  );
}

export function StatusPill({ status }) {
  const s = (status || '').toLowerCase();
  const map = {
    pending: 'bg-amber-50 text-amber-800 border-amber-200/80',
    pending_expert: 'bg-amber-50 text-amber-800 border-amber-200/80',
    open: 'bg-amber-50 text-amber-800 border-amber-200/80',
    accepted: 'bg-sky-50 text-sky-800 border-sky-200/80',
    in_progress: 'bg-sky-50 text-sky-800 border-sky-200/80',
    'in-use': 'bg-sky-50 text-sky-800 border-sky-200/80',
    in_review: 'bg-sky-50 text-sky-800 border-sky-200/80',
    completed: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
    verified: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
    available: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
    resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
    rejected: 'bg-rose-50 text-rose-800 border-rose-200/80',
    declined: 'bg-rose-50 text-rose-800 border-rose-200/80',
    maintenance: 'bg-rose-50 text-rose-800 border-rose-200/80',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border capitalize ${map[s] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {String(status).replace(/_/g, ' ')}
    </span>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, badge, accent = 'emerald' }) {
  const colors = {
    emerald: 'bg-emerald-50 text-agro-600 ring-1 ring-emerald-200/70',
    amber: 'bg-amber-50 text-amber-600 ring-1 ring-amber-200/70',
    sky: 'bg-sky-50 text-sky-600 ring-1 ring-sky-200/70',
    violet: 'bg-violet-50 text-violet-600 ring-1 ring-violet-200/70',
  };
  return (
    <div className="group rounded-2xl bg-white p-5 shadow-card border border-slate-200/75 hover:border-agro-300/80 hover:shadow-elevated transition-all duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 text-2xl sm:text-[26px] font-extrabold tracking-tight text-slate-900 tabular-nums">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500 truncate">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`rounded-xl p-2.5 shrink-0 transition-transform group-hover:scale-105 ${colors[accent] || colors.emerald}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {badge && <div className="mt-3 pt-2.5 border-t border-slate-100">{badge}</div>}
    </div>
  );
}

export function RadialGauge({ value = 0, max = 100, label, unit = '%', sublabel, color = '#1b733e', size = 122 }) {
  const pct = Math.max(0, Math.min(1, value / max));
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const arc = circ * 0.75; // 270-degree precision instrument arc
  const dashOffset = arc * (1 - pct);

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform rotate-[135deg]">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e2ece5"
            strokeWidth={stroke}
            strokeDasharray={`${arc} ${circ}`}
            strokeLinecap="round"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeDasharray={`${arc} ${circ}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
          <span className="text-xl font-extrabold text-slate-900 tabular-nums leading-none">
            {value}
            <span className="text-xs font-semibold text-slate-500 ml-0.5">{unit}</span>
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mt-1">{label}</span>
        </div>
      </div>
      {sublabel && <p className="text-[11px] font-medium text-slate-500 -mt-1">{sublabel}</p>}
    </div>
  );
}

export function PhSpectrumBar({ ph = 6.7 }) {
  const clamped = Math.max(3, Math.min(10, Number(ph) || 6.7));
  const posPct = ((clamped - 3) / 7) * 100;
  const status = clamped >= 6.0 && clamped <= 7.5 ? 'Optimal Neutral' : clamped < 6.0 ? 'Acidic' : 'Alkaline';
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-700">Soil pH Spectrum (3.0 – 10.0)</span>
        <span className="font-mono font-bold text-agro-700">{ph} pH · {status}</span>
      </div>
      <div className="relative h-3 rounded-full bg-gradient-to-r from-rose-500 via-emerald-500 to-indigo-600 shadow-inner">
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-5 w-5 rounded-full bg-white border-[3px] border-slate-900 shadow-md transition-all"
          style={{ left: `${posPct}%` }}
        />
      </div>
      <div className="flex justify-between text-[10px] font-mono text-slate-400">
        <span>3.0 Acidic</span>
        <span>6.5 Optimal</span>
        <span>10.0 Alkaline</span>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, right }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200/80 pb-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500 max-w-3xl">{subtitle}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2 shrink-0">{right}</div>}
    </div>
  );
}
