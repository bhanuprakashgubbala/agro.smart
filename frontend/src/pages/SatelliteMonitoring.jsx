import React, { useEffect, useState } from 'react';
import { Satellite, TrendingUp, Calendar, AlertCircle } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { api } from '../api';
import FarmMap from '../components/FarmMap';
import { DemoBadge, PageHeader, RadialGauge } from '../components/UI';

export default function SatelliteMonitoring({ selectedFarmId, setSelectedFarmId }) {
  const [farms, setFarms] = useState([]);
  const [data, setData] = useState(null);
  const [imageryDate, setImageryDate] = useState('2026-12-06');

  useEffect(() => {
    (async () => {
      const fList = await api('/farms');
      setFarms(fList);
      const fid = selectedFarmId || fList[0]?.id;
      if (fid) {
        setSelectedFarmId(fid);
        setData(await api(`/monitor/${fid}`));
      }
    })();
  }, [selectedFarmId]);

  const activeFarm = farms.find((f) => f.id === selectedFarmId) || farms[0];
  const ndviPct = Math.round((data?.ndvi_latest || 0.72) * 100);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Satellite Monitoring & Vegetation Health (NDVI)"
        subtitle="Track registered GIS farm boundaries, spectral canopy vigor, historical imagery passes, and field anomaly alerts."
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
            <DemoBadge demo label="SIMULATED NDVI ANALYTICS" />
          </>
        }
      />

      <div className="rounded-xl bg-sky-50 border border-sky-200 px-4 py-2.5 text-xs text-sky-900">
        <b>Satellite Source Distinction:</b> Map tiles show real Esri World Imagery; NDVI crop vigor scores &amp; change
        overlays below are <b>simulated visualizations</b>. Connect Sentinel Hub / Google Earth Engine API keys for live multispectral bands.
      </div>

      {data && activeFarm && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <Satellite className="h-4 w-4 text-agro-600" /> Boundary &amp; NDVI Spectral Overlay ({imageryDate})
                </h2>
                <div className="flex items-center gap-1.5 text-xs">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  <select value={imageryDate} onChange={(e) => setImageryDate(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-mono">
                    <option value="2026-12-06">2026-12-06 (Latest)</option>
                    <option value="2026-11-21">2026-11-21</option>
                    <option value="2026-11-06">2026-11-06</option>
                  </select>
                </div>
              </div>
              <FarmMap lat={activeFarm.lat} lng={activeFarm.lng} farms={[activeFarm]} ndviOverlay height="340px" />

              {/* Spectral Scale Legend */}
              <div className="pt-2 space-y-1.5">
                <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                  <span>NDVI Spectral Scale</span>
                  <span className="font-mono text-agro-700">Current Field Index: {data.ndvi_latest}</span>
                </div>
                <div className="h-3 rounded-full bg-gradient-to-r from-rose-500 via-amber-400 via-lime-400 to-emerald-700" />
                <div className="flex justify-between text-[10px] font-mono text-slate-400">
                  <span>0.0 Barren / Water</span>
                  <span>0.3 Sparse</span>
                  <span>0.6 Moderate</span>
                  <span>0.9 Dense Canopy</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card flex items-center justify-between gap-4">
              <RadialGauge value={ndviPct} max={100} label="NDVI Score" sublabel={`Index ${data.ndvi_latest}`} color="#1b733e" size={120} />
              <div className="flex-1 space-y-2">
                <h3 className="font-bold text-slate-900 text-sm">Plot Canopy Health</h3>
                {(activeFarm.plots || []).map((p) => (
                  <div key={p.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{p.name}</span>
                      <span className="font-mono font-bold text-agro-700">{p.health_score}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full rounded-full bg-agro-600" style={{ width: `${p.health_score}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
              <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
                <TrendingUp className="h-4 w-4 text-agro-600" /> 6-Month Vegetation &amp; Moisture Curve
              </h3>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.ndvi_series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef2ef" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="ndvi" name="NDVI (Vegetation)" stroke="#1b733e" fill="#1b733e" fillOpacity={0.18} strokeWidth={2.5} />
                    <Area type="monotone" dataKey="moisture_idx" name="NDWI (Moisture)" stroke="#0284c7" fill="#0284c7" fillOpacity={0.12} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
              <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
                <AlertCircle className="h-4 w-4 text-amber-600" /> Field Condition Change Alerts
              </h3>
              <div className="space-y-2">
                {data.field_changes.map((c, idx) => (
                  <div key={idx} className={`rounded-xl p-3 text-xs border ${c.status === 'positive' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                    <p className="font-bold">{c.zone} · <span className="font-mono">{c.date}</span></p>
                    <p className="mt-0.5">{c.change}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
