import React, { useEffect, useState } from 'react';
import { Sparkles, Camera, ShieldCheck, CalendarDays, Plus, CheckCircle2 } from 'lucide-react';
import { api, apiUrl } from '../api';
import { DemoBadge, PageHeader, StatusPill } from '../components/UI';

export default function AICropAdvisory({ selectedFarmId }) {
  const [farms, setFarms] = useState([]);
  const [advisories, setAdvisories] = useState([]);
  const [calendar, setCalendar] = useState([]);
  const [form, setForm] = useState({
    farm_id: selectedFarmId || '',
    crop: 'Paddy',
    soil: 'Alluvial Clay',
    season: 'Rabi',
    question: '',
    escalate_to_expert: true,
  });
  const [photo, setPhoto] = useState(null);
  const [result, setResult] = useState(null);
  const [calForm, setCalForm] = useState({ farm_id: 1, crop: 'Paddy', stage: 'Flowering', start_date: '2026-12-20', end_date: '2026-12-30', task: '' });
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [fList, advList, calList] = await Promise.all([api('/farms'), api('/advisories'), api('/calendar')]);
    setFarms(fList);
    setAdvisories(advList);
    setCalendar(calList);
    if (fList[0] && !form.farm_id) {
      setForm((f) => ({ ...f, farm_id: fList[0].id }));
      setCalForm((c) => ({ ...c, farm_id: fList[0].id }));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submitAdvice = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, val]) => fd.append(k, String(val)));
      if (photo) fd.append('file', photo);
      const res = await api('/advisory', { method: 'POST', body: fd });
      setResult(res);
      setPhoto(null);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const addCalendar = async (e) => {
    e.preventDefault();
    await api('/calendar', { method: 'POST', body: { ...calForm, farm_id: Number(calForm.farm_id) } });
    setCalForm({ ...calForm, task: '' });
    await load();
  };

  const toggleCalStatus = async (c) => {
    const next = c.status === 'scheduled' ? 'in_progress' : c.status === 'in_progress' ? 'completed' : 'scheduled';
    await api(`/calendar/${c.id}`, { method: 'PATCH', body: { status: next } });
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Crop Advisory & Photo Disease Detection"
        subtitle="Crop & seed recommendations, uploaded leaf photo CV pre-screening, expert verification for pesticides, and crop calendar."
        right={<DemoBadge demo label="CV DEMO + EXPERT REVIEW" />}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={submitAdvice} className="lg:col-span-6 rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-agro-600" /> Ask AI Agronomist / Upload Crop Photo
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <select value={form.farm_id} onChange={(e) => setForm({ ...form, farm_id: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <input value={form.crop} onChange={(e) => setForm({ ...form, crop: e.target.value })} placeholder="Crop (Paddy, Maize, Chilli...)" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input value={form.soil} onChange={(e) => setForm({ ...form, soil: e.target.value })} placeholder="Soil Type" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <select value={form.season} onChange={(e) => setForm({ ...form, season: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option>Kharif</option>
              <option>Rabi</option>
              <option>Zaid</option>
            </select>
          </div>
          <textarea
            rows={3}
            value={form.question}
            onChange={(e) => setForm({ ...form, question: e.target.value })}
            placeholder="Describe leaf spots, yellowing, pest symptoms, or ask about seeds & fertilizer..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-xl p-3 border border-slate-200">
            <label className="cursor-pointer inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Camera className="h-4 w-4 text-agro-600" />
              {photo ? `Selected: ${photo.name}` : 'Upload Leaf/Crop Photo (JPG/PNG)'}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={form.escalate_to_expert}
                onChange={(e) => setForm({ ...form, escalate_to_expert: e.target.checked })}
              />
              Submit for Expert Verification
            </label>
          </div>
          <button disabled={busy} className="w-full rounded-xl bg-agro-600 py-2.5 text-sm font-semibold text-white hover:bg-agro-700">
            {busy ? 'Analyzing...' : 'Generate AI Crop Advisory'}
          </button>
        </form>

        {/* Result & Verification Policy */}
        <div className="lg:col-span-6 rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> AI Analysis &amp; Safety Gate
            </h2>
            <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-0.5">
              Expert Verification Required for Pesticides
            </span>
          </div>
          {result ? (
            <div className="space-y-3 text-sm">
              {result.cv_analysis && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs space-y-1">
                  <p className="font-bold text-emerald-900">{result.cv_analysis.diagnosis}</p>
                  <p className="text-emerald-800">
                    Green Canopy: {result.cv_analysis.metrics.healthy_green_pct}% · Chlorosis: {result.cv_analysis.metrics.chlorosis_yellow_pct}% · Lesions: {result.cv_analysis.metrics.necrotic_lesion_pct}%
                  </p>
                </div>
              )}
              <ul className="space-y-2 list-disc pl-5 text-xs text-slate-700">
                {result.advice.map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Enter crop details or upload a photo on the left. All chemical/pesticide suggestions are routed to our
              licensed Agricultural Expert (Dr. Anitha Reddy) for safe dosage verification.
            </p>
          )}
        </div>
      </div>

      {/* Past Advisories & Expert Prescriptions */}
      <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-bold text-slate-900">Advisory History &amp; Expert Prescriptions</h3>
        <div className="space-y-2.5">
          {advisories.map((a) => (
            <div key={a.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-900">#{a.id} · {a.crop} ({a.season}) — {a.ai_diagnosis}</span>
                <StatusPill status={a.status} />
              </div>
              {a.question && <p className="text-slate-600">Query: {a.question}</p>}
              {a.photo_filename && (
                <a href={apiUrl(`/uploads/${a.photo_filename}`)} target="_blank" rel="noreferrer" className="text-agro-700 font-semibold underline inline-block">
                  View Uploaded Leaf Photo
                </a>
              )}
              {a.verified_prescription && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-emerald-900">
                  <b>Expert Verified Prescription ({a.expert_name}):</b> {a.verified_prescription}
                  {a.expert_notes && <p className="text-emerald-700 mt-0.5">Note: {a.expert_notes}</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Crop Calendar */}
      <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-bold text-slate-900 flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-agro-600" /> Crop Growth Calendar
        </h3>
        <form onSubmit={addCalendar} className="grid grid-cols-2 sm:grid-cols-6 gap-2">
          <select value={calForm.farm_id} onChange={(e) => setCalForm({ ...calForm, farm_id: e.target.value })} className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs">
            {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          <input required value={calForm.crop} onChange={(e) => setCalForm({ ...calForm, crop: e.target.value })} placeholder="Crop" className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
          <input required value={calForm.stage} onChange={(e) => setCalForm({ ...calForm, stage: e.target.value })} placeholder="Stage" className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
          <input required type="date" value={calForm.start_date} onChange={(e) => setCalForm({ ...calForm, start_date: e.target.value })} className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
          <input required value={calForm.task} onChange={(e) => setCalForm({ ...calForm, task: e.target.value })} placeholder="Scheduled Task" className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
          <button className="inline-flex items-center justify-center gap-1 rounded-xl bg-agro-600 px-3 py-2 text-xs font-semibold text-white">
            <Plus className="h-3.5 w-3.5" /> Add Task
          </button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 text-left text-slate-500">
                <th className="p-2.5">Farm</th>
                <th className="p-2.5">Crop &amp; Stage</th>
                <th className="p-2.5">Window</th>
                <th className="p-2.5">Task</th>
                <th className="p-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {calendar.map((c) => (
                <tr key={c.id} className="border-t border-slate-100">
                  <td className="p-2.5 font-medium">{c.farm_name}</td>
                  <td className="p-2.5 font-semibold text-agro-700">{c.crop} · {c.stage}</td>
                  <td className="p-2.5 text-slate-500">{c.start_date} → {c.end_date}</td>
                  <td className="p-2.5">{c.task}</td>
                  <td className="p-2.5">
                    <button onClick={() => toggleCalStatus(c)} className="inline-flex items-center gap-1">
                      <StatusPill status={c.status} />
                      <CheckCircle2 className="h-3.5 w-3.5 text-slate-400 hover:text-agro-600" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
