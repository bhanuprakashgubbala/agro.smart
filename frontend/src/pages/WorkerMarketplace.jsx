import React, { useEffect, useState } from 'react';
import { Users, ShieldCheck, Star, Search, MapPin, CheckCircle2 } from 'lucide-react';
import { api } from '../api';
import { PageHeader, StatusPill } from '../components/UI';

const WORKER_SERVICES = [
  'planting',
  'harvesting',
  'irrigation',
  'fertilizer application',
  'field maintenance',
  'general labour',
];

export default function WorkerMarketplace({ selectedFarmId }) {
  const [farms, setFarms] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [skillFilter, setSkillFilter] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [form, setForm] = useState({
    farm_id: selectedFarmId || '',
    service: 'planting',
    date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    qty: 2,
    provider_id: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadWorkers = async () => {
    const params = new URLSearchParams({
      date: form.date,
      ...(skillFilter ? { skill: skillFilter } : {}),
      ...(verifiedOnly ? { verified_only: 'true' } : {}),
    });
    const list = await api(`/providers/worker?${params.toString()}`);
    setWorkers(list);
    if (list.length && !list.some((w) => w.id === Number(form.provider_id))) {
      setForm((f) => ({ ...f, provider_id: list[0].id }));
    }
  };

  const loadAll = async () => {
    const [fList, bList] = await Promise.all([api('/farms'), api('/bookings')]);
    setFarms(fList);
    setBookings(bList.filter((b) => b.kind === 'worker'));
    if (fList[0] && !form.farm_id) setForm((f) => ({ ...f, farm_id: fList[0].id }));
    await loadWorkers();
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    loadWorkers();
  }, [skillFilter, verifiedOnly, form.date]);

  const bookWorker = async (worker) => {
    setErr('');
    setMsg('');
    try {
      const res = await api('/bookings', {
        method: 'POST',
        body: {
          kind: 'worker',
          provider_id: worker.id,
          farm_id: Number(form.farm_id),
          service: form.service,
          date: form.date,
          qty: Number(form.qty),
          compliance: false,
        },
      });
      setMsg(`Booked ${worker.name} for ${form.service} (#${res.id}) — Total ₹${res.price}`);
      setBookings((await api('/bookings')).filter((b) => b.kind === 'worker'));
    } catch (ex) {
      setErr(ex.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agricultural Worker Marketplace"
        subtitle="Hire verified planting, harvesting, irrigation, fertilizer, and field maintenance workers with transparent daily rates."
      />

      {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">{msg}</div>}
      {err && <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">{err}</div>}

      {/* Booking Parameters & Filters */}
      <div className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
        <div>
          <label className="text-xs font-semibold text-slate-600">Target Farm</label>
          <select value={form.farm_id} onChange={(e) => setForm({ ...form, farm_id: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm">
            {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600">Work Category</label>
          <select value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm capitalize">
            {WORKER_SERVICES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600">Start Date</label>
          <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600">Worker-Days</label>
          <input type="number" min="1" max="60" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 flex items-center gap-1"><Search className="h-3 w-3" /> Filter by Skill</label>
          <input value={skillFilter} onChange={(e) => setSkillFilter(e.target.value)} placeholder="planting, irrigation..." className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pb-2 cursor-pointer">
          <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} />
          Verified Only
        </label>
      </div>

      {/* Worker Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {workers.map((w) => (
          <div key={w.id} className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-slate-900">{w.name}</h3>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="h-3 w-3" /> {w.location} · {w.experience_years} yrs exp
                  </p>
                </div>
                {w.verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                    <ShieldCheck className="h-3 w-3" /> Verified
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500">Unverified</span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(w.skills || '').split(',').map((s) => (
                  <span key={s} className="rounded-md bg-agro-50 border border-agro-200/70 px-2 py-0.5 text-[11px] font-medium text-agro-800 capitalize">
                    {s.trim()}
                  </span>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
              <div>
                <p className="text-lg font-extrabold text-agro-700">₹{w.rate}<span className="text-xs font-normal text-slate-500">/day</span></p>
                <p className="text-[11px] text-amber-600 font-semibold flex items-center gap-1">
                  <Star className="h-3 w-3 fill-amber-400" /> {w.rating} · {w.completed_jobs} jobs done
                </p>
              </div>
              <button
                disabled={!w.slot_available}
                onClick={() => bookWorker(w)}
                className="rounded-xl bg-agro-600 px-4 py-2 text-xs font-semibold text-white hover:bg-agro-700 disabled:opacity-40"
              >
                {w.slot_available ? `Book (₹${w.rate * (Number(form.qty) || 1)})` : 'Booked Full'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Worker Booking History */}
      <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
        <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
          <Users className="h-4 w-4 text-agro-600" /> Worker Booking History
        </h3>
        <div className="space-y-2">
          {bookings.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
              <div>
                <p className="font-bold text-slate-900">#{b.id} · {b.provider} — {b.service}</p>
                <p className="text-slate-500">{b.farm} · {b.date} · {b.qty} days · ₹{b.price}</p>
                {b.report && (
                  <p className="text-emerald-700 mt-1 flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> {b.report}</p>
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
