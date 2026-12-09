import React, { useEffect, useState } from 'react';
import { Plane, ShieldCheck, Star, Calendar, CheckCircle2 } from 'lucide-react';
import { api } from '../api';
import { PageHeader, StatusPill } from '../components/UI';

const DRONE_SERVICES = [
  { id: 'spraying', label: 'Precision Pesticide / Nutrient Spraying' },
  { id: 'mapping', label: '2D/3D Boundary & Elevation Mapping' },
  { id: 'crop health survey', label: 'Multispectral NDVI Crop Health Survey' },
  { id: 'seeding', label: 'Aerial Direct Seeding' },
];

export default function DroneBooking({ selectedFarmId, onBooked }) {
  const [farms, setFarms] = useState([]);
  const [operators, setOperators] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [form, setForm] = useState({
    farm_id: selectedFarmId || '',
    plot_id: '',
    service: 'spraying',
    date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    time_slot: '07:30 AM',
    qty: 2,
    provider_id: '',
    compliance: false,
    notes: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadProviders = async (date) => {
    const list = await api(`/providers/drone?date=${date}`);
    setOperators(list);
    if (list.length && !form.provider_id) {
      const avail = list.find((o) => o.slot_available) || list[0];
      setForm((f) => ({ ...f, provider_id: avail.id }));
    }
  };

  const load = async () => {
    const [fList, bList] = await Promise.all([api('/farms'), api('/bookings')]);
    setFarms(fList);
    setBookings(bList.filter((b) => b.kind === 'drone'));
    const fid = selectedFarmId || fList[0]?.id;
    if (fid) {
      setForm((f) => ({ ...f, farm_id: fid }));
    }
    await loadProviders(form.date);
  };

  useEffect(() => {
    load();
  }, []);

  const activeFarm = farms.find((f) => f.id === Number(form.farm_id));
  const selectedOp = operators.find((o) => o.id === Number(form.provider_id));
  const estPrice = selectedOp ? Math.round(selectedOp.rate * (Number(form.qty) || 0)) : 0;

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await api('/bookings', {
        method: 'POST',
        body: {
          kind: 'drone',
          provider_id: Number(form.provider_id),
          farm_id: Number(form.farm_id),
          plot_id: form.plot_id ? Number(form.plot_id) : null,
          service: form.service,
          date: form.date,
          time_slot: form.time_slot,
          qty: Number(form.qty),
          compliance: form.compliance,
          notes: form.notes,
        },
      });
      setMsg(`Drone booking #${res.id} confirmed! Estimated cost: ₹${res.price}`);
      setForm((f) => ({ ...f, compliance: false, notes: '' }));
      await load();
      onBooked && onBooked();
    } catch (ex) {
      setErr(ex.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agricultural Drone Service Booking"
        subtitle="Select your farm & plot, choose certified DGCA drone operators, verify compliance checks, and track flight reports."
      />

      {/* Visual Aerial Operations Banner */}
      <div className="relative rounded-2xl overflow-hidden bg-agro-950 text-white border border-agro-800/60 shadow-card">
        <img src="/assets/images/drone-spray.jpg" alt="Precision agricultural spraying drone" className="absolute inset-0 h-full w-full object-cover opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-r from-agro-950/95 via-agro-900/75 to-transparent" />
        <div className="relative z-10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 border border-emerald-300/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200 uppercase tracking-wider">
              <ShieldCheck className="h-3 w-3" /> DGCA Green-Zone Verified Fleet
            </span>
            <h2 className="mt-2 text-lg sm:text-xl font-extrabold">Precision Aerial Spraying, Multispectral Mapping &amp; Seeding</h2>
            <p className="text-xs text-emerald-100/80 mt-0.5">Covers up to 10 acres/hour with automated flight logs &amp; expert-verified spray inputs.</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <div className="rounded-xl bg-white/10 backdrop-blur border border-white/15 px-3 py-2 text-center">
              <p className="text-[10px] text-emerald-200 uppercase">Starting From</p>
              <p className="text-base font-extrabold tabular-nums">₹450/ac</p>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur border border-white/15 px-3 py-2 text-center">
              <p className="text-[10px] text-emerald-200 uppercase">Operators</p>
              <p className="text-base font-extrabold tabular-nums">{operators.length} Active</p>
            </div>
          </div>
        </div>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">{msg}</div>}
      {err && <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">{err}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={submit} className="lg:col-span-7 rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Plane className="h-4 w-4 text-agro-600" /> Schedule a Drone Flight
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">Select Registered Farm</label>
              <select
                value={form.farm_id}
                onChange={(e) => setForm({ ...form, farm_id: e.target.value, plot_id: '' })}
                className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>{f.name} ({f.acres} ac)</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Select Plot (Optional)</label>
              <select
                value={form.plot_id}
                onChange={(e) => setForm({ ...form, plot_id: e.target.value })}
                className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Entire Farm</option>
                {(activeFarm?.plots || []).map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.acres} ac · {p.crop})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Drone Service</label>
              <select
                value={form.service}
                onChange={(e) => setForm({ ...form, service: e.target.value })}
                className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {DRONE_SERVICES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Area to Cover (Acres)</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max={activeFarm?.acres || 100}
                value={form.qty}
                onChange={(e) => setForm({ ...form, qty: e.target.value })}
                className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Appointment Date</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => { setForm({ ...form, date: e.target.value }); loadProviders(e.target.value); }}
                className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Preferred Window</label>
              <select value={form.time_slot} onChange={(e) => setForm({ ...form, time_slot: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option>06:30 AM</option>
                <option>07:30 AM</option>
                <option>04:30 PM</option>
              </select>
            </div>
          </div>

          {/* Compliance Gate */}
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5">
            <label className="flex items-start gap-2.5 text-xs text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={form.compliance}
                onChange={(e) => setForm({ ...form, compliance: e.target.checked })}
                className="mt-0.5"
              />
              <span>
                <b>Mandatory Drone Safety &amp; Compliance Check:</b> I confirm the field is in a permitted green airspace
                zone (not near restricted airports/defense areas), wind/weather is safe, and any spray inputs are
                verified by an Agricultural Expert.
              </span>
            </label>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <div>
              <p className="text-xs text-slate-500">Estimated Total Price</p>
              <p className="text-2xl font-extrabold text-agro-700">₹{estPrice.toLocaleString()}</p>
            </div>
            <button type="submit" className="rounded-xl bg-agro-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-agro-700">
              Confirm Drone Booking
            </button>
          </div>
        </form>

        {/* Available Drone Operators */}
        <div className="lg:col-span-5 space-y-3">
          <h3 className="font-bold text-slate-900">Select Available Drone Operator</h3>
          {operators.map((op) => (
            <div
              key={op.id}
              onClick={() => op.slot_available && setForm({ ...form, provider_id: op.id })}
              className={`rounded-2xl p-4 border transition cursor-pointer ${
                Number(form.provider_id) === op.id
                  ? 'bg-agro-50 border-agro-600 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-agro-300'
              } ${!op.slot_available ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm text-slate-900">{op.name}</p>
                    {op.verified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <ShieldCheck className="h-3 w-3" /> DGCA Verified
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{op.location} · {op.experience_years} yrs exp</p>
                  <p className="text-xs text-slate-600 mt-1">Skills: {op.skills}</p>
                </div>
                <div className="text-right">
                  <p className="text-base font-extrabold text-agro-700">₹{op.rate}/ac</p>
                  <p className="inline-flex items-center gap-1 text-xs text-amber-600 font-semibold">
                    <Star className="h-3.5 w-3.5 fill-amber-400" /> {op.rating}
                  </p>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-100 pt-2">
                <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" /> {op.available_slots} slots open on {form.date}</span>
                <span>{op.completed_jobs} flights completed</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Drone Bookings */}
      <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
        <h3 className="font-bold text-slate-900 mb-3">Your Drone Bookings &amp; Flight Reports</h3>
        <div className="space-y-2.5">
          {bookings.map((b) => (
            <div key={b.id} className="rounded-xl border border-slate-200 p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900">#{b.id} · {b.service.toUpperCase()} · {b.farm} ({b.qty} ac)</p>
                <p className="text-slate-500">Operator: {b.provider} · {b.date} ({b.time_slot}) · ₹{b.price}</p>
                {b.report && (
                  <p className="mt-1.5 text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Report: {b.report}
                  </p>
                )}
              </div>
              <StatusPill status={b.status} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
