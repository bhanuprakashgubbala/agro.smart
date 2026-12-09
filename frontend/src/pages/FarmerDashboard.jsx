import React, { useEffect, useState } from 'react';
import {
  MapPin, Droplets, Thermometer, CloudRain, Video, Plane, Users,
  Sparkles, Wallet, TrendingUp, Bell, AlertTriangle, CheckCircle2,
  Sun, Wind, ArrowUpRight, ShieldCheck,
} from 'lucide-react';
import {
  ResponsiveContainer, ComposedChart, Area, Line, BarChart, Bar,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts';
import { api } from '../api';
import FarmMap from '../components/FarmMap';
import { DemoBadge, RadialGauge, StatCard, StatusPill } from '../components/UI';
import { tr } from '../i18n';

export default function FarmerDashboard({ user, lang, onNavigate, selectedFarmId, setSelectedFarmId }) {
  const [farms, setFarms] = useState([]);
  const [sensors, setSensors] = useState(null);
  const [weather, setWeather] = useState(null);
  const [harvest, setHarvest] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [advisories, setAdvisories] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sosMsg, setSosMsg] = useState('');

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [fList, bk, adv, notes] = await Promise.all([
          api('/farms'),
          api('/bookings'),
          api('/advisories'),
          api('/notifications'),
        ]);
        setFarms(fList);
        setBookings(bk);
        setAdvisories(adv);
        setNotifications(notes);
        const fid = selectedFarmId && fList.some((f) => f.id === selectedFarmId) ? selectedFarmId : fList[0]?.id;
        if (fid) {
          setSelectedFarmId(fid);
          const [s, w, h] = await Promise.all([
            api(`/sensors/${fid}`),
            api(`/weather/${fid}`),
            api(`/harvest/${fid}`),
          ]);
          setSensors(s);
          setWeather(w);
          setHarvest(h);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [selectedFarmId]);

  const sendSos = async () => {
    const msg = window.prompt('Describe farm emergency (e.g., canal breach, power loss, intrusion):');
    if (!msg) return;
    await api('/notifications/emergency', { method: 'POST', body: { message: msg } });
    setSosMsg('Emergency SOS dispatched to Platform Admin & Support Team.');
    setNotifications(await api('/notifications'));
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-44 rounded-3xl bg-slate-200" />
        <div className="grid grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-28 rounded-2xl bg-slate-200" />)}
        </div>
      </div>
    );
  }

  const activeFarm = farms.find((f) => f.id === selectedFarmId) || farms[0];
  const totalAcres = farms.reduce((s, f) => s + f.acres, 0);
  const latest = sensors?.latest || {};
  const avgHealth = activeFarm?.plots?.length
    ? Math.round(activeFarm.plots.reduce((s, p) => s + (p.health_score || 85), 0) / activeFarm.plots.length)
    : 88;
  const droneBookings = bookings.filter((b) => b.kind === 'drone');
  const workerBookings = bookings.filter((b) => b.kind === 'worker');

  return (
    <div className="space-y-6">
      {/* Flagship Estate Hero Banner */}
      <div className="relative rounded-3xl overflow-hidden bg-agro-950 text-white shadow-elevated border border-agro-800/60">
        <img
          src="/assets/images/hero-farm.jpg"
          alt="Farm aerial panorama"
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-agro-950/95 via-agro-900/80 to-agro-900/40" />

        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 border border-emerald-300/30 px-3 py-0.5 text-[11px] font-bold text-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" /> {user.plan} PLAN · REMOTE MONITORING ACTIVE
              </span>
              {activeFarm && (
                <span className="font-mono text-[11px] text-emerald-200/80 bg-black/30 px-2.5 py-0.5 rounded-full">
                  {activeFarm.lat}°N, {activeFarm.lng}°E · Survey {activeFarm.survey_no}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {tr(lang, 'welcomeBack')} · {user.name}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/85">
              Managing <b>{totalAcres} acres</b> across <b>{farms.length} registered estates</b> from {user.location || 'Remote Hub'}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {farms.length > 0 && (
              <select
                value={selectedFarmId || farms[0]?.id}
                onChange={(e) => setSelectedFarmId(Number(e.target.value))}
                className="rounded-xl border border-white/25 bg-white/15 backdrop-blur-md text-white px-3.5 py-2 text-sm font-semibold focus:outline-none"
              >
                {farms.map((f) => (
                  <option key={f.id} value={f.id} className="text-slate-900">
                    {f.name} ({f.acres} ac)
                  </option>
                ))}
              </select>
            )}
            <button
              onClick={() => onNavigate('droneBooking')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-agro-950 px-3.5 py-2 text-xs font-extrabold shadow-sm transition"
            >
              <Plane className="h-3.5 w-3.5" /> Dispatch Drone
            </button>
            <button
              onClick={sendSos}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {tr(lang, 'emergencySos')}
            </button>
          </div>
        </div>
      </div>

      {sosMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {sosMsg}
        </div>
      )}

      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={tr(lang, 'totalAcres')}
          value={`${totalAcres} ac`}
          subtitle={`${farms.length} farms · ${farms.reduce((s, f) => s + (f.plots?.length || 0), 0)} crop plots`}
          icon={MapPin}
          accent="emerald"
        />
        <StatCard
          title={tr(lang, 'soilMoisture')}
          value={latest.moisture !== undefined ? `${latest.moisture}%` : '—'}
          subtitle={`Tank/Canal: ${latest.water_level ?? '—'}% · Soil pH ${latest.ph ?? '—'}`}
          icon={Droplets}
          accent="sky"
          badge={<DemoBadge demo={sensors?.demo ?? true} />}
        />
        <StatCard
          title={tr(lang, 'tempHumidity')}
          value={latest.air_temp !== undefined ? `${latest.air_temp}°C / ${latest.humidity}%` : '—'}
          subtitle={`Soil Temp: ${latest.soil_temp ?? '—'}°C · Rain: ${latest.rain ?? 0} mm`}
          icon={Thermometer}
          accent="amber"
        />
        <StatCard
          title="Harvest Est. & Net Profit"
          value={harvest ? `₹${(harvest.estimated_revenue_inr / 1000).toFixed(1)}k` : '—'}
          subtitle={harvest ? `Net: ₹${(harvest.estimated_net_profit_inr / 1000).toFixed(1)}k · ${harvest.total_estimated_kg} kg` : ''}
          icon={TrendingUp}
          accent="violet"
          badge={<DemoBadge demo label="YIELD PROJECTION" />}
        />
      </div>

      {/* Precision Telemetry Gauges + 24h Combined Sensor Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-bold text-slate-900">Estate Bio-Physical Gauges</h2>
              <p className="text-xs text-slate-500">Live threshold status for {activeFarm?.name}</p>
            </div>
            <DemoBadge demo={sensors?.demo ?? true} />
          </div>
          <div className="grid grid-cols-3 gap-2 py-2">
            <RadialGauge value={latest.moisture ?? 42} max={100} label="Moisture" sublabel="Target 35–65%" color="#1b733e" size={112} />
            <RadialGauge value={latest.water_level ?? 72} max={100} label="Water" sublabel="Canal/Bore" color="#0284c7" size={112} />
            <RadialGauge value={avgHealth} max={100} label="Canopy" sublabel="NDVI Vigour" color="#7c3aed" size={112} />
          </div>
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Soil pH: <b className="font-mono text-slate-900">{latest.ph ?? 6.7}</b></span>
            <button onClick={() => onNavigate('irrigation')} className="font-bold text-agro-600 hover:underline inline-flex items-center gap-1">
              Pump Controls <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-bold text-slate-900">24-Hour Soil Moisture &amp; Micro-Climate Trend</h2>
              <p className="text-xs text-slate-500">Correlated moisture, ambient temperature &amp; humidity telemetry</p>
            </div>
            <button onClick={() => onNavigate('sensors')} className="text-xs font-bold text-agro-600 hover:underline inline-flex items-center gap-1">
              All 7 Sensors <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {sensors && (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={sensors.data}>
                  <defs>
                    <linearGradient id="moistGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1b733e" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#1b733e" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2ef" />
                  <XAxis dataKey="t" tick={{ fontSize: 10 }} interval={3} />
                  <YAxis tick={{ fontSize: 10 }} width={30} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="moisture" name="Soil Moisture %" stroke="#1b733e" fill="url(#moistGrad)" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="air_temp" name="Air Temp °C" stroke="#dc2626" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="humidity" name="Humidity %" stroke="#0284c7" strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Weather Strip + Live CCTV Visual Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CloudRain className="h-5 w-5 text-sky-600" />
              <h2 className="font-bold text-slate-900">5-Day Agronomic Weather &amp; Drone Flight Window</h2>
            </div>
            <DemoBadge demo label="SIMULATED WEATHER" />
          </div>
          {weather && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {weather.forecast.map((d) => {
                  const sprayOk = d.wind_kmh <= 14 && d.rain_prob < 40;
                  return (
                    <div key={d.day} className="rounded-xl bg-slate-50/90 border border-slate-200/70 p-3 text-center flex flex-col justify-between">
                      <p className="text-xs font-bold text-slate-700">{d.day}</p>
                      <div className="my-1.5 flex justify-center">
                        {d.rain_prob >= 40 ? <CloudRain className="h-5 w-5 text-sky-600" /> : <Sun className="h-5 w-5 text-amber-500" />}
                      </div>
                      <p className="text-lg font-extrabold text-agro-700 tabular-nums">{d.temp_max}°C</p>
                      <p className="text-[11px] text-slate-500">Min {d.temp_min}°C · {d.rain_prob}% rain</p>
                      <div className={`mt-2 rounded-md px-1.5 py-0.5 text-[10px] font-bold flex items-center justify-center gap-1 ${
                        sprayOk ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        <Wind className="h-2.5 w-2.5" /> {d.wind_kmh}km/h · {sprayOk ? 'FLY' : 'HOLD'}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 grid sm:grid-cols-2 gap-2">
                {weather.alerts.map((a, i) => (
                  <p key={i} className="text-xs text-amber-900 bg-amber-50/80 border border-amber-200/80 rounded-xl px-3 py-2">
                    ⚡ {a}
                  </p>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Visual Simulated CCTV Card */}
        <div className="lg:col-span-5 rounded-2xl bg-slate-950 text-white p-5 flex flex-col justify-between shadow-card border border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
              <Video className="h-4 w-4" /> CAM-1 · North Canal 360° PTZ
            </span>
            <span className="rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 px-2.5 py-0.5 text-[10px] font-bold">
              SIMULATED DEMO FEED
            </span>
          </div>
          <div className="relative h-44 rounded-xl overflow-hidden border border-slate-700">
            <img src="/assets/images/cctv-field.jpg" alt="Simulated CCTV view" className="h-full w-full object-cover brightness-90" />
            <div className="absolute inset-0 cctv-scanlines pointer-events-none" />
            <div className="absolute top-2 left-2 font-mono text-[10px] bg-black/60 px-2 py-0.5 rounded text-emerald-300">
              REC ● SIMULATED · IR READY
            </div>
            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[10px] font-mono bg-black/60 px-2.5 py-1 rounded">
              <span className="text-emerald-300">Motion Zone: Gate &amp; Pump Shed</span>
              <span className="text-amber-300">RTSP Placeholder</span>
            </div>
          </div>
          <button
            onClick={() => onNavigate('monitor')}
            className="mt-3 w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold hover:bg-emerald-500 transition"
          >
            Launch 360° PTZ Surveillance Console →
          </button>
        </div>
      </div>

      {/* Interactive GIS Estate Map + Bookings + AI & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Estate GIS Map &amp; Plots</h2>
            <button onClick={() => onNavigate('farms')} className="text-xs font-bold text-agro-600 hover:underline">
              Edit Boundaries →
            </button>
          </div>
          {activeFarm && <FarmMap lat={activeFarm.lat} lng={activeFarm.lng} farms={farms} height="220px" />}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {(activeFarm?.plots || []).map((p) => (
              <span key={p.id} className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-900">
                {p.name}: {p.crop} ({p.acres} ac · {p.health_score}%)
              </span>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3 rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Field Dispatch</h2>
            <button onClick={() => onNavigate('bookings')} className="text-xs font-bold text-agro-600 hover:underline">
              All →
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-sky-50 border border-sky-200/70 p-3">
              <Plane className="h-4 w-4 text-sky-700" />
              <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">{droneBookings.length}</p>
              <p className="text-[11px] text-slate-600">Drone Jobs</p>
            </div>
            <div className="rounded-xl bg-emerald-50 border border-emerald-200/70 p-3">
              <Users className="h-4 w-4 text-emerald-700" />
              <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">{workerBookings.length}</p>
              <p className="text-[11px] text-slate-600">Worker Shifts</p>
            </div>
          </div>
          <div className="space-y-2 max-h-44 overflow-y-auto">
            {bookings.slice(0, 4).map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
                <div className="min-w-0 pr-2">
                  <p className="font-bold text-slate-800 capitalize truncate">{b.kind}: {b.service}</p>
                  <p className="text-[11px] text-slate-500 truncate">{b.provider} · {b.date}</p>
                </div>
                <StatusPill status={b.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-agro-600" /> AI Alerts &amp; Feed
            </h2>
            <button onClick={() => onNavigate('advisory')} className="text-xs font-bold text-agro-600 hover:underline">
              AI Advisor →
            </button>
          </div>
          <div className="space-y-2">
            {advisories.slice(0, 2).map((a) => (
              <div key={a.id} className="rounded-xl bg-emerald-50/60 border border-emerald-200/70 p-3 text-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900">{a.crop || 'Crop'} Advisory #{a.id}</span>
                  <StatusPill status={a.status} />
                </div>
                <p className="text-slate-700 line-clamp-2">{a.verified_prescription || a.ai_diagnosis}</p>
              </div>
            ))}
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 mb-2">
              <Bell className="h-3.5 w-3.5" /> Live Activity Log
            </p>
            <div className="space-y-1.5 max-h-32 overflow-y-auto">
              {notifications.slice(0, 5).map((n) => (
                <div key={n.id} className="text-xs text-slate-700 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100">
                  {n.msg}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Harvest Yield & Revenue BarChart */}
      {harvest && harvest.plots?.length > 0 && (
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-agro-600" />
              <h2 className="font-bold text-slate-900">Plot-wise Yield &amp; Revenue Projection ({harvest.farm})</h2>
            </div>
            <button onClick={() => onNavigate('expenses')} className="text-xs font-bold text-agro-600 hover:underline">
              Expenses &amp; ROI Breakdown →
            </button>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={harvest.plots}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2ef" />
                <XAxis dataKey="plot" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="est_kg" name="Estimated Yield (kg)" fill="#1b733e" radius={[8, 8, 0, 0]} />
                <Bar dataKey="health_score" name="Plot Health Score (%)" fill="#0284c7" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
