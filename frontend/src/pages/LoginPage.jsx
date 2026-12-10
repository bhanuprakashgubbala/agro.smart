import React, { useState } from 'react';
import { Sprout, ShieldCheck, ArrowRight, UserPlus, LogIn, Globe, Satellite, Cpu, Plane, Server } from 'lucide-react';
import { api, getApiOrigin, setApiOrigin, setToken } from '../api';

const DEMO_ACCOUNTS = [
  { role: 'Farmer / Landowner', uid: 'FARM001', pw: 'Farm@123', badge: 'NRI Estate · 14.5 ac', color: 'bg-emerald-50/80 border-emerald-200 hover:border-emerald-400 text-emerald-900' },
  { role: 'Agricultural Worker', uid: 'WORK001', pw: 'Work@123', badge: 'Field Workforce', color: 'bg-lime-50/80 border-lime-200 hover:border-lime-400 text-lime-900' },
  { role: 'Agricultural Expert', uid: 'EXP001', pw: 'Expert@123', badge: 'Agronomist Review', color: 'bg-teal-50/80 border-teal-200 hover:border-teal-400 text-teal-900' },
  { role: 'Drone Operator', uid: 'DRONE001', pw: 'Drone@123', badge: 'DGCA Flight Ops', color: 'bg-sky-50/80 border-sky-200 hover:border-sky-400 text-sky-900' },
  { role: 'Equipment Manager', uid: 'EQ001', pw: 'Equip@123', badge: 'Fleet & Machinery', color: 'bg-amber-50/80 border-amber-200 hover:border-amber-400 text-amber-900' },
  { role: 'Super Administrator', uid: 'ADMIN001', pw: 'Admin@123', badge: 'Platform Governance', color: 'bg-slate-100 border-slate-300 hover:border-slate-500 text-slate-900' },
];

export default function LoginPage({ onLogin, lang, setLang }) {
  const [mode, setMode] = useState('login');
  const [uid, setUid] = useState('');
  const [password, setPassword] = useState('');
  const [reg, setReg] = useState({
    uid: '',
    name: '',
    role: 'farmer',
    password: '',
    location: '',
    phone: '',
    skills: '',
    rate: 0,
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [showServerCfg, setShowServerCfg] = useState(false);
  const [serverUrl, setServerUrl] = useState(getApiOrigin());
  const [serverSaved, setServerSaved] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const res = await api('/login', { method: 'POST', body: { user_id: uid, password } });
      setToken(res.token);
      onLogin(res.user);
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const res = await api('/register', { method: 'POST', body: { ...reg, rate: Number(reg.rate) || 0 } });
      setToken(res.token);
      onLogin(res.user);
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50">
      {/* Left Visual Showcase */}
      <div className="lg:col-span-7 relative overflow-hidden bg-agro-950 text-white p-8 sm:p-12 lg:p-14 flex flex-col justify-between">
        <img
          src="/assets/images/hero-farm.jpg"
          alt="Aerial paddy estate"
          className="absolute inset-0 h-full w-full object-cover opacity-55 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-agro-950/95 via-agro-900/80 to-agro-800/65" />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-emerald-500/20 backdrop-blur-md flex items-center justify-center border border-emerald-300/30 shadow-lg">
              <Sprout className="h-6 w-6 text-emerald-300" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">AGROCONNECT</h1>
              <p className="text-[11px] font-medium text-emerald-200/90 uppercase tracking-widest">Precision Remote Agriculture</p>
            </div>
          </div>
          <button
            onClick={() => setLang(lang === 'en' ? 'te' : 'en')}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-4 py-1.5 text-xs font-semibold hover:bg-white/20 transition"
          >
            <Globe className="h-3.5 w-3.5 text-emerald-300" />
            {lang === 'en' ? 'తెలుగు' : 'English'}
          </button>
        </div>

        <div className="relative z-10 my-10 max-w-xl space-y-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 backdrop-blur px-3.5 py-1 text-xs font-semibold text-emerald-200 border border-emerald-300/30">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" /> Bhimavaram · Coastal Andhra · Global NRI Access
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold leading-[1.1] tracking-tight">
            Your Land, Our Responsibility – <span className="text-emerald-300">Farming Without Distance.</span>
          </h2>
          <p className="text-sm sm:text-base text-emerald-50/85 leading-relaxed">
            A unified operations platform connecting remote landowners with live ESP32 soil telemetry, automated pump
            irrigation, 360° PTZ security monitoring, satellite NDVI vegetation analytics, AI + Agronomist crop health
            verification, and DGCA-compliant drone &amp; workforce dispatch.
          </p>

          {/* Live Glass Telemetry Preview Strip */}
          <div className="grid grid-cols-3 gap-3 pt-2">
            {[
              { icon: Cpu, title: 'IoT + Irrigation', desc: 'ESP32 / MQTT Telemetry' },
              { icon: Satellite, title: 'Satellite NDVI', desc: 'GIS Polygon Health' },
              { icon: Plane, title: 'Drone & Crew', desc: 'Verified Field Ops' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5">
                  <Icon className="h-4 w-4 text-emerald-300 mb-1.5" />
                  <p className="text-xs font-bold text-white">{item.title}</p>
                  <p className="text-[11px] text-emerald-200/80">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-emerald-200/75 border-t border-white/15 pt-4">
          <span>AGROCONNECT Platform v2.0</span>
          <span className="font-mono">16.5449° N, 81.5212° E</span>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="lg:col-span-5 p-6 sm:p-10 flex items-center justify-center bg-topo">
        <div className="w-full max-w-md space-y-5">
          <div className="flex rounded-2xl bg-slate-200/80 p-1 border border-slate-300/60">
            <button
              onClick={() => { setMode('login'); setErr(''); }}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-bold transition ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <LogIn className="h-4 w-4" /> Sign In
            </button>
            <button
              onClick={() => { setMode('register'); setErr(''); }}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-bold transition ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <UserPlus className="h-4 w-4" /> Create Account
            </button>
          </div>

          {err && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium">
              {err}
            </div>
          )}

          {mode === 'login' ? (
            <>
              <form onSubmit={handleLogin} className="space-y-4 bg-white p-6 rounded-2xl shadow-card border border-slate-200/80">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">Sign in to Command Center</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Enter your ID &amp; password, or pick a demo role below</p>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">User ID</label>
                  <input
                    required
                    value={uid}
                    onChange={(e) => setUid(e.target.value)}
                    placeholder="e.g. FARM001"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-agro-600 focus:ring-2 focus:ring-agro-500/20 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-agro-600 focus:ring-2 focus:ring-agro-500/20 focus:outline-none"
                  />
                </div>
                <button
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-agro-600 py-2.5 text-sm font-bold text-white hover:bg-agro-700 shadow-sm disabled:opacity-50 transition"
                >
                  {busy ? 'Authenticating...' : 'Access Dashboard'} <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-card">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                  One-Click Demo Roles (6 Portals)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map((d) => (
                    <button
                      key={d.uid}
                      type="button"
                      onClick={() => { setUid(d.uid); setPassword(d.pw); }}
                      className={`text-left rounded-xl border p-2.5 transition-all hover:shadow-sm ${d.color}`}
                    >
                      <p className="text-xs font-bold leading-tight">{d.role}</p>
                      <p className="text-[11px] opacity-85 font-mono mt-0.5">{d.uid} · {d.pw}</p>
                      <p className="text-[10px] opacity-70 mt-0.5">{d.badge}</p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3 bg-white p-6 rounded-2xl shadow-card border border-slate-200/80">
              <h3 className="text-lg font-extrabold text-slate-900">Register New Account</h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">User ID</label>
                  <input required value={reg.uid} onChange={(e) => setReg({ ...reg, uid: e.target.value })} placeholder="FARM009" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Role</label>
                  <select value={reg.role} onChange={(e) => setReg({ ...reg, role: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                    <option value="farmer">Farmer / Landowner</option>
                    <option value="worker">Agricultural Worker</option>
                    <option value="expert">Agricultural Expert</option>
                    <option value="drone">Drone Operator</option>
                    <option value="equipment">Equipment Manager</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input required value={reg.name} onChange={(e) => setReg({ ...reg, name: e.target.value })} placeholder="Suresh Varma" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Location</label>
                  <input value={reg.location} onChange={(e) => setReg({ ...reg, location: e.target.value })} placeholder="Bhimavaram, AP" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Password (6+ chars)</label>
                  <input required type="password" value={reg.password} onChange={(e) => setReg({ ...reg, password: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
              {['worker', 'drone'].includes(reg.role) && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Skills</label>
                    <input value={reg.skills} onChange={(e) => setReg({ ...reg, skills: e.target.value })} placeholder="planting, spraying" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Rate (₹)</label>
                    <input type="number" value={reg.rate} onChange={(e) => setReg({ ...reg, rate: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                </div>
              )}
              <button disabled={busy} className="w-full rounded-xl bg-agro-600 py-2.5 text-sm font-bold text-white hover:bg-agro-700">
                {busy ? 'Creating...' : 'Create Account'}
              </button>
            </form>
          )}

          {/* Optional Remote Backend URL Configuration (for Netlify + Render/Railway split deploys) */}
          <div className="text-center">
            <button
              type="button"
              onClick={() => { setShowServerCfg((s) => !s); setServerSaved(''); }}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-agro-700"
            >
              <Server className="h-3 w-3" />
              {getApiOrigin() ? `Backend: ${getApiOrigin()}` : 'Configure Remote Backend Server URL (for Netlify)'}
            </button>
            {showServerCfg && (
              <div className="mt-2 bg-white p-3 rounded-xl border border-slate-200 shadow-sm text-left space-y-2">
                <p className="text-[11px] text-slate-500">
                  Leave empty when running locally. On Netlify, paste your deployed Render/Railway FastAPI backend URL:
                </p>
                <div className="flex gap-2">
                  <input
                    value={serverUrl}
                    onChange={(e) => setServerUrl(e.target.value)}
                    placeholder="https://agroconnect-api.onrender.com"
                    className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => { setApiOrigin(serverUrl); setServerSaved('Saved!'); }}
                    className="rounded-lg bg-agro-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Save
                  </button>
                </div>
                {serverSaved && <p className="text-[11px] font-semibold text-emerald-700">{serverSaved}</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
