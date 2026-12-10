import React, { useEffect, useState } from 'react';
import {
  Stethoscope, Plane, Users, Wrench, ShieldCheck, CheckCircle2, XCircle, Plus, Clock,
} from 'lucide-react';
import { api, apiUrl } from '../api';
import { PageHeader, StatCard, StatusPill } from '../components/UI';

/* ============================================================================
 * 1. AGRICULTURAL EXPERT DASHBOARD (EXP001)
 * ========================================================================== */
export function ExpertDashboard({ user }) {
  const [advisories, setAdvisories] = useState([]);
  const [farms, setFarms] = useState([]);
  const [formMap, setFormMap] = useState({});
  const [msg, setMsg] = useState('');

  const load = async () => {
    const [adv, f] = await Promise.all([api('/advisories'), api('/farms')]);
    setAdvisories(adv);
    setFarms(f);
  };

  useEffect(() => {
    load();
  }, []);

  const verify = async (id) => {
    const f = formMap[id] || {};
    if (!f.prescription || !f.notes) return;
    await api(`/advisories/${id}/verify`, {
      method: 'PATCH',
      body: { expert_notes: f.notes, verified_prescription: f.prescription },
    });
    setMsg(`Advisory #${id} verified and prescription sent to farmer.`);
    await load();
  };

  const pending = advisories.filter((a) => a.status === 'pending_expert');

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Agricultural Expert Desk · ${user.name}`}
        subtitle={`Specialization: ${user.skills} · Review AI crop diagnoses and authorize safe pesticide & nutrient treatments.`}
      />

      {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">{msg}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Pending Verification" value={pending.length} subtitle="Awaiting safe treatment approval" icon={Clock} accent="amber" />
        <StatCard title="Verified Advisories" value={advisories.filter((a) => a.status === 'verified').length} subtitle="Completed prescriptions" icon={CheckCircle2} accent="emerald" />
        <StatCard title="Monitored Farms" value={farms.length} subtitle="Active agricultural estates" icon={Stethoscope} accent="sky" />
      </div>

      <div className="space-y-4">
        <h2 className="font-bold text-slate-900">AI Crop Health &amp; Pesticide Verification Queue</h2>
        {advisories.map((a) => {
          const fm = formMap[a.id] || { notes: '', prescription: '' };
          return (
            <div key={a.id} className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900">
                    Advisory #{a.id} · {a.crop} ({a.season}) — Farmer: {a.farmer_name}
                  </h3>
                  <p className="text-xs text-slate-500">AI Pre-Screen: {a.ai_diagnosis} (Confidence {Math.round((a.ai_confidence || 0.75) * 100)}%)</p>
                </div>
                <StatusPill status={a.status} />
              </div>
              {a.question && <p className="text-sm text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-100">Farmer Question: {a.question}</p>}
              {a.photo_filename && (
                <img src={apiUrl(`/uploads/${a.photo_filename}`)} alt="Uploaded crop leaf" className="h-36 rounded-xl border border-slate-200 object-cover" />
              )}

              {a.status === 'verified' ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">
                  <b>Verified Prescription:</b> {a.verified_prescription} <br />
                  <span className="text-emerald-700">Notes: {a.expert_notes}</span>
                </div>
              ) : (
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <input
                    value={fm.prescription}
                    onChange={(e) => setFormMap({ ...formMap, [a.id]: { ...fm, prescription: e.target.value } })}
                    placeholder="Verified safe pesticide / nutrient prescription & dosage..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      value={fm.notes}
                      onChange={(e) => setFormMap({ ...formMap, [a.id]: { ...fm, notes: e.target.value } })}
                      placeholder="Agronomist notes & spray safety window..."
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <button onClick={() => verify(a.id)} className="rounded-xl bg-agro-600 px-4 py-2 text-xs font-semibold text-white hover:bg-agro-700">
                      Approve &amp; Send Prescription
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. DRONE OPERATOR DASHBOARD (DRONE001)
 * ========================================================================== */
export function DroneDashboard({ user, refreshUser }) {
  const [bookings, setBookings] = useState([]);
  const [reports, setReports] = useState({});
  const [avail, setAvail] = useState(Boolean(user.available));
  const [rate, setRate] = useState(user.rate || 450);

  const load = async () => setBookings(await api('/bookings'));
  useEffect(() => {
    load();
  }, []);

  const actBooking = async (id, status, report = '') => {
    await api(`/bookings/${id}`, { method: 'PATCH', body: { status, report } });
    await load();
  };

  const saveProfile = async () => {
    await api('/me/availability', { method: 'PATCH', body: { available: avail, rate: Number(rate) } });
    await refreshUser();
  };

  const completed = bookings.filter((b) => b.status === 'completed');

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Drone Operations Console · ${user.name}`}
        subtitle="Manage flight schedules, DGCA safety compliance checks, active spraying assignments, and completion reports."
        right={
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs">
            <label className="flex items-center gap-1.5 font-semibold">
              <input type="checkbox" checked={avail} onChange={(e) => setAvail(e.target.checked)} />
              Available
            </label>
            <input type="number" value={rate} onChange={(e) => setRate(e.target.value)} className="w-20 rounded-lg border border-slate-300 px-2 py-1" />
            <button onClick={saveProfile} className="rounded-lg bg-agro-600 px-2.5 py-1 text-white font-semibold">Save</button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Pending Requests" value={bookings.filter((b) => b.status === 'pending').length} icon={Clock} accent="amber" />
        <StatCard title="Scheduled Flights" value={bookings.filter((b) => b.status === 'accepted').length} icon={Plane} accent="sky" />
        <StatCard title="Completed Revenue" value={`₹${completed.reduce((s, b) => s + b.price, 0).toLocaleString()}`} subtitle={`${completed.length} flights`} icon={ShieldCheck} accent="emerald" />
      </div>

      <div className="space-y-3">
        {bookings.map((b) => (
          <div key={b.id} className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900">Flight #{b.id} · {b.service.toUpperCase()} — {b.farm}</p>
                <p className="text-xs text-slate-500">
                  Farmer: {b.farmer} · Date: {b.date} ({b.time_slot}) · {b.qty} acres · Payout: <b>₹{b.price}</b> · Compliance: {b.compliance ? '✔ Confirmed' : 'Pending'}
                </p>
              </div>
              <StatusPill status={b.status} />
            </div>

            {b.status === 'pending' && (
              <div className="flex gap-2">
                <button onClick={() => actBooking(b.id, 'accepted')} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Accept Flight
                </button>
                <button onClick={() => actBooking(b.id, 'rejected')} className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white">
                  <XCircle className="h-3.5 w-3.5" /> Reject
                </button>
              </div>
            )}

            {b.status === 'accepted' && (
              <div className="flex flex-wrap gap-2">
                <input
                  value={reports[b.id] || ''}
                  onChange={(e) => setReports({ ...reports, [b.id]: e.target.value })}
                  placeholder="Enter flight telemetry & spray completion report (min 5 chars)..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  onClick={() => reports[b.id] && actBooking(b.id, 'completed', reports[b.id])}
                  className="rounded-xl bg-agro-600 px-4 py-2 text-xs font-semibold text-white hover:bg-agro-700"
                >
                  Submit Flight Report
                </button>
              </div>
            )}

            {b.report && (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                <b>Completion Report:</b> {b.report}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. AGRICULTURAL WORKER DASHBOARD (WORK001)
 * ========================================================================== */
export function WorkerDashboard({ user, refreshUser }) {
  const [bookings, setBookings] = useState([]);
  const [notes, setNotes] = useState({});
  const [avail, setAvail] = useState(Boolean(user.available));
  const [rate, setRate] = useState(user.rate || 600);

  const load = async () => setBookings(await api('/bookings'));
  useEffect(() => {
    load();
  }, []);

  const actBooking = async (id, status, report = '') => {
    await api(`/bookings/${id}`, { method: 'PATCH', body: { status, report } });
    await load();
  };

  const saveProfile = async () => {
    await api('/me/availability', { method: 'PATCH', body: { available: avail, rate: Number(rate) } });
    await refreshUser();
  };

  const completed = bookings.filter((b) => b.status === 'completed');

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Worker Operations Hub · ${user.name}`}
        subtitle={`Skills: ${user.skills} · Manage shift availability, accept farm tasks, and submit completion updates.`}
        right={
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs">
            <label className="flex items-center gap-1.5 font-semibold">
              <input type="checkbox" checked={avail} onChange={(e) => setAvail(e.target.checked)} />
              Open for Work
            </label>
            <input type="number" value={rate} onChange={(e) => setRate(e.target.value)} className="w-20 rounded-lg border border-slate-300 px-2 py-1" />
            <button onClick={saveProfile} className="rounded-lg bg-agro-600 px-2.5 py-1 text-white font-semibold">Save</button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="New Job Requests" value={bookings.filter((b) => b.status === 'pending').length} icon={Clock} accent="amber" />
        <StatCard title="Active Shifts" value={bookings.filter((b) => b.status === 'accepted').length} icon={Users} accent="sky" />
        <StatCard title="Earned Wages" value={`₹${completed.reduce((s, b) => s + b.price, 0).toLocaleString()}`} subtitle={`${completed.length} completed jobs`} icon={CheckCircle2} accent="emerald" />
      </div>

      <div className="space-y-3">
        {bookings.map((b) => (
          <div key={b.id} className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900 capitalize">Job #{b.id} · {b.service} — {b.farm}</p>
                <p className="text-xs text-slate-500">Landowner: {b.farmer} · {b.date} · {b.qty} day(s) · Wage: <b>₹{b.price}</b></p>
              </div>
              <StatusPill status={b.status} />
            </div>

            {b.status === 'pending' && (
              <div className="flex gap-2">
                <button onClick={() => actBooking(b.id, 'accepted')} className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white">Accept Shift</button>
                <button onClick={() => actBooking(b.id, 'rejected')} className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white">Decline</button>
              </div>
            )}

            {b.status === 'accepted' && (
              <div className="flex flex-wrap gap-2">
                <input
                  value={notes[b.id] || ''}
                  onChange={(e) => setNotes({ ...notes, [b.id]: e.target.value })}
                  placeholder="Enter work completion summary..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  onClick={() => notes[b.id] && actBooking(b.id, 'completed', notes[b.id])}
                  className="rounded-xl bg-agro-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  Mark Completed
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. EQUIPMENT MANAGER DASHBOARD (EQ001)
 * ========================================================================== */
export function EquipmentDashboard({ user }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ name: '', type: 'Tractor', location: 'Bhimavaram Depot', hourly_rate: 500, notes: '' });

  const load = async () => setItems(await api('/equipment'));
  useEffect(() => {
    load();
  }, []);

  const addEq = async (e) => {
    e.preventDefault();
    await api('/equipment', { method: 'POST', body: { ...form, hourly_rate: Number(form.hourly_rate) } });
    setForm({ name: '', type: 'Tractor', location: 'Bhimavaram Depot', hourly_rate: 500, notes: '' });
    await load();
  };

  const setStatus = async (id, status) => {
    await api(`/equipment/${id}`, { method: 'PATCH', body: { status } });
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Equipment Fleet Management · ${user.name}`}
        subtitle="Manage tractors, irrigation pumps, combine harvesters, drone battery packs, and maintenance schedules."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Available Units" value={items.filter((i) => i.status === 'available').length} icon={CheckCircle2} accent="emerald" />
        <StatCard title="Deployed In Field" value={items.filter((i) => i.status === 'in-use').length} icon={Wrench} accent="sky" />
        <StatCard title="Under Maintenance" value={items.filter((i) => i.status === 'maintenance').length} icon={Clock} accent="amber" />
      </div>

      <form onSubmit={addEq} className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
        <h2 className="font-bold text-slate-900">Register New Machinery / Equipment</h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Equipment Name" className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-xs">
            <option>Tractor</option>
            <option>Pump</option>
            <option>Harvester</option>
            <option>Sprayer</option>
            <option>Drone Gear</option>
          </select>
          <input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Depot / Farm" className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
          <input required type="number" value={form.hourly_rate} onChange={(e) => setForm({ ...form, hourly_rate: e.target.value })} placeholder="₹/hr" className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
          <button className="inline-flex items-center justify-center gap-1 rounded-xl bg-agro-600 px-3 py-2 text-xs font-semibold text-white">
            <Plus className="h-3.5 w-3.5" /> Add Unit
          </button>
        </div>
      </form>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-xs text-slate-500">
              <th className="p-3">Equipment</th>
              <th className="p-3">Type</th>
              <th className="p-3">Location / Farm</th>
              <th className="p-3">Rate (₹/hr)</th>
              <th className="p-3">Next Service</th>
              <th className="p-3">Status Control</th>
            </tr>
          </thead>
          <tbody>
            {items.map((eq) => (
              <tr key={eq.id} className="border-t border-slate-100">
                <td className="p-3 font-semibold text-slate-900">
                  {eq.name}
                  {eq.notes && <p className="text-[11px] font-normal text-slate-500">{eq.notes}</p>}
                </td>
                <td className="p-3">{eq.type}</td>
                <td className="p-3 text-slate-600">{eq.assigned_farm_name || eq.location}</td>
                <td className="p-3 font-semibold">₹{eq.hourly_rate}</td>
                <td className="p-3 text-slate-500">{eq.next_service_date || 'Scheduled'}</td>
                <td className="p-3">
                  <select
                    value={eq.status}
                    onChange={(e) => setStatus(eq.id, e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="available">available</option>
                    <option value="in-use">in-use</option>
                    <option value="maintenance">maintenance</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
