import React, { useEffect, useState } from 'react';
import { Power, AlertOctagon, Droplets, Clock, Sliders, CheckCircle2 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api } from '../api';
import { DemoBadge, PageHeader, RadialGauge } from '../components/UI';

export default function SmartIrrigation({ selectedFarmId, setSelectedFarmId }) {
  const [farms, setFarms] = useState([]);
  const [state, setState] = useState(null);
  const [threshold, setThreshold] = useState(32);
  const [schedTime, setSchedTime] = useState('06:00');
  const [msg, setMsg] = useState('');

  const load = async (fidArg) => {
    const fList = await api('/farms');
    setFarms(fList);
    const fid = fidArg || selectedFarmId || fList[0]?.id;
    if (fid) {
      setSelectedFarmId(fid);
      const data = await api(`/irrigation/${fid}`);
      setState(data);
      setThreshold(data.threshold);
      setSchedTime(data.schedule_time || '06:00');
    }
  };

  useEffect(() => {
    load();
  }, [selectedFarmId]);

  const sendCtrl = async (body, label) => {
    setMsg('');
    const res = await api(`/irrigation/${selectedFarmId}`, { method: 'POST', body });
    setState(res);
    setMsg(label);
  };

  const runAuto = async () => {
    setMsg('');
    const res = await api(`/irrigation/${selectedFarmId}/auto-check`, { method: 'POST' });
    setState(res);
    setMsg('Auto-irrigation rule evaluated against current soil moisture.');
  };

  const chartData = (state?.log || [])
    .slice(0, 8)
    .reverse()
    .map((l, idx) => ({ name: `Cycle ${idx + 1}`, liters: l.liters || 0 }));

  const pumpOn = Boolean(state?.pump);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Irrigation & Automated Valve Control"
        subtitle="Interactive hydraulic flow schematic, remote pump control, soil-moisture rules, schedules, and emergency override."
        right={
          <>
            {farms.length > 0 && (
              <select
                value={selectedFarmId || farms[0]?.id}
                onChange={(e) => setSelectedFarmId(Number(e.target.value))}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold"
              >
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            )}
            <DemoBadge demo={state?.demo ?? true} label={state?.demo ? 'SIMULATED RELAY' : 'LIVE TELEMETRY'} />
          </>
        }
      />

      {msg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {msg}
        </div>
      )}

      {state?.low_water_alert && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-800">
          ⚠ Low Water Reserve Alert: Water level is {state.water_level}% (&lt; 25%). Auto-pump safeguards active.
        </div>
      )}

      {/* Animated Hydraulic Flow Schematic */}
      {state && (
        <div className="rounded-2xl bg-slate-950 text-white p-5 border border-slate-800 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Hydraulic Distribution Schematic · {pumpOn ? 'ACTIVE WATER FLOW' : 'STANDBY VALVE CLOSED'}
            </span>
            <span className="font-mono text-xs text-slate-400">
              Total Delivered: <b className="text-sky-300">{Number(state.water_used_liters || 0).toLocaleString()} L</b>
            </span>
          </div>
          <svg viewBox="0 0 820 120" className="w-full h-24 sm:h-28">
            {/* Tank */}
            <rect x="20" y="20" width="120" height="80" rx="12" fill="#0f291e" stroke="#34d399" strokeWidth="2" />
            <rect x="24" y={96 - Math.max(12, state.water_level * 0.72)} width="112" height={Math.max(12, state.water_level * 0.72)} rx="8" fill="#0284c7" opacity="0.65" />
            <text x="80" y="55" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700">RESERVOIR</text>
            <text x="80" y="75" textAnchor="middle" fill="#7dd3fc" fontSize="13" fontWeight="800">{state.water_level}%</text>

            {/* Pipe Tank -> Pump */}
            <line x1="140" y1="60" x2="290" y2="60" stroke="#1e293b" strokeWidth="10" strokeLinecap="round" />
            {pumpOn && <line x1="140" y1="60" x2="290" y2="60" stroke="#38bdf8" strokeWidth="5" className="animate-pipe-flow" />}

            {/* Pump Motor */}
            <circle cx="330" cy="60" r="34" fill={pumpOn ? '#065f46' : '#1e293b'} stroke={pumpOn ? '#34d399' : '#64748b'} strokeWidth="3" />
            <text x="330" y="57" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">PUMP</text>
            <text x="330" y="73" textAnchor="middle" fill={pumpOn ? '#6ee7b7' : '#94a3b8'} fontSize="12" fontWeight="800">
              {pumpOn ? 'RUNNING' : 'IDLE'}
            </text>

            {/* Pipe Pump -> Field Plots */}
            <line x1="364" y1="60" x2="560" y2="35" stroke="#1e293b" strokeWidth="8" strokeLinecap="round" />
            <line x1="364" y1="60" x2="560" y2="85" stroke="#1e293b" strokeWidth="8" strokeLinecap="round" />
            {pumpOn && (
              <>
                <line x1="364" y1="60" x2="560" y2="35" stroke="#38bdf8" strokeWidth="4" className="animate-pipe-flow" />
                <line x1="364" y1="60" x2="560" y2="85" stroke="#38bdf8" strokeWidth="4" className="animate-pipe-flow" />
              </>
            )}

            {/* Plot Zones */}
            <rect x="560" y="14" width="230" height="40" rx="10" fill="#0f291e" stroke="#22c55e" strokeWidth="1.5" />
            <text x="675" y="38" textAnchor="middle" fill="#bbf7d0" fontSize="12" fontWeight="700">
              PLOT A (Drip &amp; Canal) · {state.moisture}% Moisture
            </text>
            <rect x="560" y="66" width="230" height="40" rx="10" fill="#0f291e" stroke="#22c55e" strokeWidth="1.5" />
            <text x="675" y="90" textAnchor="middle" fill="#bbf7d0" fontSize="12" fontWeight="700">
              PLOT B (Auto Threshold: {state.threshold}%)
            </text>
          </svg>
        </div>
      )}

      {state && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Remote Pump Control */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <Power className="h-4 w-4 text-agro-600" /> Remote Pump Switch
              </h2>
              <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${pumpOn ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                {pumpOn ? 'ON' : 'OFF'}
              </span>
            </div>
            <div className="flex justify-around py-1">
              <RadialGauge value={state.moisture} max={100} label="Moisture" color="#1b733e" size={112} />
              <RadialGauge value={state.water_level} max={100} label="Water" color="#0284c7" size={112} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => sendCtrl({ pump: true }, 'Pump turned ON remotely.')} className="rounded-xl bg-agro-600 py-2.5 text-xs font-bold text-white hover:bg-agro-700">
                Turn Pump ON
              </button>
              <button onClick={() => sendCtrl({ pump: false }, 'Pump turned OFF remotely.')} className="rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
                Turn Pump OFF
              </button>
            </div>
            <button onClick={() => sendCtrl({ emergency_stop: true }, 'EMERGENCY MANUAL OVERRIDE executed!')} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-700">
              <AlertOctagon className="h-4 w-4" /> Emergency Manual Override
            </button>
          </div>

          {/* Automatic Moisture Rule */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="h-4 w-4 text-agro-600" /> Auto-Irrigation Threshold
            </h2>
            <p className="text-xs text-slate-500">
              Automatically triggers irrigation when soil moisture falls below the configured threshold.
            </p>
            <div className="rounded-xl bg-slate-50 p-4 border border-slate-200/70">
              <div className="flex justify-between text-xs font-bold text-slate-700 mb-2">
                <span>Trigger Threshold</span>
                <span className="font-mono text-agro-700">{threshold}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="70"
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="w-full accent-agro-600 cursor-pointer"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => sendCtrl({ threshold, auto: !state.auto }, `Auto-irrigation ${!state.auto ? 'enabled' : 'disabled'} at ${threshold}%.`)}
                className={`flex-1 rounded-xl py-2.5 text-xs font-bold text-white ${state.auto ? 'bg-amber-600 hover:bg-amber-700' : 'bg-agro-600 hover:bg-agro-700'}`}
              >
                {state.auto ? 'Disable Auto Rule' : 'Enable Auto Rule'}
              </button>
              <button onClick={runAuto} className="rounded-xl border border-agro-600 px-3 py-2.5 text-xs font-bold text-agro-700 hover:bg-agro-50">
                Evaluate Now
              </button>
            </div>
          </div>

          {/* Irrigation Schedule & Water Usage */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Clock className="h-4 w-4 text-agro-600" /> Daily Schedule &amp; Consumption
            </h2>
            <div className="rounded-xl bg-sky-50 border border-sky-200 p-4 flex items-center gap-3">
              <div className="rounded-xl bg-sky-600 text-white p-2.5">
                <Droplets className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-slate-600 font-medium">Cumulative Water Used</p>
                <p className="text-xl font-extrabold text-slate-900 tabular-nums">{Number(state.water_used_liters || 0).toLocaleString()} L</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input type="time" value={schedTime} onChange={(e) => setSchedTime(e.target.value)} className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
              <button
                onClick={() => sendCtrl({ schedule_time: schedTime, schedule_enabled: !state.schedule_enabled }, 'Irrigation schedule updated.')}
                className={`rounded-xl px-4 py-2 text-xs font-bold text-white ${state.schedule_enabled ? 'bg-amber-600' : 'bg-agro-600'}`}
              >
                {state.schedule_enabled ? 'Pause' : 'Save Schedule'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Usage Chart + Audit Log */}
      {state && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
            <h3 className="font-bold text-slate-900 mb-3">Water Usage per Irrigation Cycle (Liters)</h3>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2ef" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="liters" fill="#0284c7" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
            <h3 className="font-bold text-slate-900 mb-3">Irrigation &amp; Valve Activity Log</h3>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {(state.log || []).map((l) => (
                <div key={l.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs border border-slate-100">
                  <div>
                    <p className="font-semibold text-slate-800">{l.action}</p>
                    <p className="text-[11px] font-mono text-slate-400">{l.ts}</p>
                  </div>
                  {l.liters > 0 && <span className="font-bold font-mono text-sky-700">{l.liters} L</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
