import React, { useEffect, useState } from 'react';
import { Cpu, Droplets, Thermometer, Wind, CloudRain, FlaskConical, RefreshCw } from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, LineChart, Line,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts';
import { api } from '../api';
import { DemoBadge, PageHeader, PhSpectrumBar } from '../components/UI';

const METRICS = [
  { key: 'moisture', label: 'Soil Moisture (%)', color: '#1b733e', icon: Droplets, unit: '%', opt: '30–65%' },
  { key: 'soil_temp', label: 'Soil Temperature (°C)', color: '#d97706', icon: Thermometer, unit: '°C', opt: '20–30°C' },
  { key: 'air_temp', label: 'Air Temperature (°C)', color: '#dc2626', icon: Thermometer, unit: '°C', opt: '22–36°C' },
  { key: 'humidity', label: 'Relative Humidity (%)', color: '#0284c7', icon: Wind, unit: '%', opt: '50–80%' },
  { key: 'water_level', label: 'Water Tank / Canal (%)', color: '#0d9488', icon: Droplets, unit: '%', opt: '> 25%' },
  { key: 'rain', label: 'Rainfall (mm)', color: '#4f46e5', icon: CloudRain, unit: 'mm', opt: '0–50 mm' },
  { key: 'ph', label: 'Soil pH', color: '#7c3aed', icon: FlaskConical, unit: 'pH', opt: '6.0–7.5' },
];

export default function IoTSensors({ selectedFarmId, setSelectedFarmId }) {
  const [farms, setFarms] = useState([]);
  const [sensors, setSensors] = useState(null);
  const [showEsp, setShowEsp] = useState(false);

  const load = async (fidParam) => {
    const fList = await api('/farms');
    setFarms(fList);
    const fid = fidParam || selectedFarmId || fList[0]?.id;
    if (fid) {
      setSelectedFarmId(fid);
      setSensors(await api(`/sensors/${fid}`));
    }
  };

  useEffect(() => {
    load();
  }, [selectedFarmId]);

  const latest = sensors?.latest || {};
  const statsFor = (key) => {
    const arr = (sensors?.data || []).map((d) => Number(d[key])).filter((n) => !Number.isNaN(n));
    if (!arr.length) return { min: '—', avg: '—', max: '—' };
    const sum = arr.reduce((a, b) => a + b, 0);
    return {
      min: Math.min(...arr).toFixed(1),
      avg: (sum / arr.length).toFixed(1),
      max: Math.max(...arr).toFixed(1),
    };
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="IoT Smart Agriculture Telemetry"
        subtitle="Multi-node ESP32 & MQTT sensor visualization across soil moisture, temperatures, humidity, water level, rainfall, and pH."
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
            <DemoBadge demo={sensors?.demo ?? true} />
            <button onClick={() => load()} className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50">
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            <button onClick={() => setShowEsp((s) => !s)} className="inline-flex items-center gap-1.5 rounded-xl bg-agro-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-agro-700">
              <Cpu className="h-3.5 w-3.5" /> ESP32 / MQTT Setup
            </button>
          </>
        }
      />

      {sensors?.alerts?.length > 0 && (
        <div className="space-y-1.5">
          {sensors.alerts.map((a, i) => (
            <div key={i} className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-semibold text-amber-900">
              ⚠ {a}
            </div>
          ))}
        </div>
      )}

      {showEsp && (
        <div className="rounded-2xl bg-slate-950 text-slate-100 p-5 text-xs space-y-2 border border-slate-800 shadow-card">
          <p className="font-bold text-emerald-400">ESP32 / MQTT Hardware Integration Ready</p>
          <p className="text-slate-300">
            Flash <code>iot/esp32_agroconnect.ino</code> onto your ESP32 or run <code>iot/mqtt_http_bridge.py</code>.
            As soon as a device posts to <code>POST /api/ingest</code> with header <code>X-Device-Key</code>, this dashboard
            automatically switches from <b>SIMULATED DEMO</b> to <b>LIVE DEVICE DATA</b>.
          </p>
          <pre className="bg-black/60 p-3 rounded-xl overflow-x-auto text-emerald-300 font-mono">
{`curl -X POST http://localhost:8050/api/ingest -H "X-Device-Key: dev-device-key" -H "Content-Type: application/json" \\
  -d '{"farm_id": ${selectedFarmId || 1}, "moisture": 42.5, "soil_temp": 25.8, "air_temp": 30.4, "humidity": 66, "water_level": 78, "rain": 0, "ph": 6.7}'`}
          </pre>
        </div>
      )}

      {/* Master Telemetry Comparison + Soil pH Spectrum */}
      {sensors && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
            <h2 className="font-bold text-slate-900 mb-3">Correlated 24-Hour Field Telemetry</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sensors.data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2ef" />
                  <XAxis dataKey="t" tick={{ fontSize: 10 }} interval={3} />
                  <YAxis tick={{ fontSize: 10 }} width={30} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="moisture" name="Moisture %" stroke="#1b733e" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="water_level" name="Water Level %" stroke="#0d9488" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="humidity" name="Humidity %" stroke="#0284c7" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="air_temp" name="Air Temp °C" stroke="#dc2626" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-4 rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card flex flex-col justify-between space-y-4">
            <div>
              <h2 className="font-bold text-slate-900">Soil Chemistry &amp; Moisture Health</h2>
              <p className="text-xs text-slate-500 mt-0.5">Nutrient availability &amp; root-zone balance</p>
            </div>
            <PhSpectrumBar ph={latest.ph ?? 6.7} />
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
              <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                <p className="text-slate-500">Root Zone Temp</p>
                <p className="text-lg font-extrabold text-slate-900 tabular-nums">{latest.soil_temp}°C</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                <p className="text-slate-500">24h Rainfall</p>
                <p className="text-lg font-extrabold text-indigo-700 tabular-nums">{latest.rain} mm</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Individual Sensor Cards */}
      {sensors && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {METRICS.map((m) => {
            const Icon = m.icon;
            const val = latest[m.key];
            const st = statsFor(m.key);
            return (
              <div key={m.key} className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="rounded-xl p-2.5 bg-slate-100">
                      <Icon className="h-4 w-4" style={{ color: m.color }} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500">{m.label}</p>
                      <p className="text-xl font-extrabold text-slate-900 tabular-nums">{val} {m.unit}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                    Opt: {m.opt}
                  </span>
                </div>
                <div className="h-28">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={sensors.data}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="t" tick={{ fontSize: 10 }} interval={5} />
                      <YAxis tick={{ fontSize: 10 }} width={28} domain={['auto', 'auto']} />
                      <Tooltip />
                      <Area type="monotone" dataKey={m.key} stroke={m.color} fill={m.color} fillOpacity={0.16} strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex justify-between text-[11px] font-mono text-slate-500">
                  <span>MIN {st.min}</span>
                  <span>AVG {st.avg}</span>
                  <span>MAX {st.max}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
