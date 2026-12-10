import React, { useEffect, useState } from 'react';
import { MapPin, Upload, FileCheck2, Plus, Layers, PenTool } from 'lucide-react';
import { api, apiUrl } from '../api';
import FarmMap from '../components/FarmMap';
import { PageHeader, StatusPill } from '../components/UI';

export default function LandRegistration() {
  const [farms, setFarms] = useState([]);
  const [form, setForm] = useState({
    name: '',
    survey_no: '',
    acres: '',
    location: 'Bhimavaram, Andhra Pradesh',
    lat: 16.5449,
    lng: 81.5212,
    crop: 'Paddy',
    soil_type: 'Alluvial Clay',
  });
  const [boundary, setBoundary] = useState([]);
  const [drawMode, setDrawMode] = useState(false);
  const [plotForm, setPlotForm] = useState({});
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    setFarms(await api('/farms'));
  };

  useEffect(() => {
    load();
  }, []);

  const submitFarm = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api('/farms', {
        method: 'POST',
        body: {
          ...form,
          acres: Number(form.acres),
          lat: Number(form.lat),
          lng: Number(form.lng),
          boundary_json: boundary.length >= 3 ? JSON.stringify(boundary) : '',
        },
      });
      setMsg('Agricultural land registered successfully!');
      setForm({ ...form, name: '', survey_no: '', acres: '' });
      setBoundary([]);
      setDrawMode(false);
      await load();
    } catch (ex) {
      setErr(ex.message);
    }
  };

  const uploadDoc = async (fid, file) => {
    if (!file) return;
    setErr('');
    setMsg('');
    const fd = new FormData();
    fd.append('file', file);
    try {
      await api(`/farms/${fid}/document`, { method: 'POST', body: fd });
      setMsg(`Ownership document uploaded for Farm #${fid}. Queued for Admin verification.`);
      await load();
    } catch (ex) {
      setErr(ex.message);
    }
  };

  const addPlot = async (fid) => {
    const pf = plotForm[fid] || {};
    setErr('');
    setMsg('');
    try {
      await api(`/farms/${fid}/plots`, {
        method: 'POST',
        body: {
          name: pf.name || '',
          acres: Number(pf.acres),
          crop: pf.crop || '',
          stage: pf.stage || 'Vegetative',
        },
      });
      setPlotForm({ ...plotForm, [fid]: {} });
      setMsg('Plot divided and crop assigned!');
      await load();
    } catch (ex) {
      setErr(ex.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Land Registration & Plot Management"
        subtitle="Register land survey records, mark GPS boundaries on interactive maps, upload ownership deeds, and divide farms into crop plots."
      />

      {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">{msg}</div>}
      {err && <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">{err}</div>}

      {/* Register New Farm + Interactive GIS Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={submitFarm} className="lg:col-span-5 rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-agro-600" /> Register New Agricultural Property
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Farm Name" className="col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required value={form.survey_no} onChange={(e) => setForm({ ...form, survey_no: e.target.value })} placeholder="Survey No. (e.g. SY-214)" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required type="number" step="0.1" min="0.1" value={form.acres} onChange={(e) => setForm({ ...form, acres: e.target.value })} placeholder="Total Acres" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Village / District / State" className="col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required type="number" step="any" value={form.lat} onChange={(e) => setForm({ ...form, lat: Number(e.target.value) })} placeholder="Latitude" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required type="number" step="any" value={form.lng} onChange={(e) => setForm({ ...form, lng: Number(e.target.value) })} placeholder="Longitude" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input value={form.crop} onChange={(e) => setForm({ ...form, crop: e.target.value })} placeholder="Primary Crop" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <select value={form.soil_type} onChange={(e) => setForm({ ...form, soil_type: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option>Alluvial Clay</option>
              <option>Fertile Loam</option>
              <option>Black Cotton Soil</option>
              <option>Red Sandy Loam</option>
            </select>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setDrawMode((d) => !d)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border ${
                drawMode ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-slate-50 border-slate-300 text-slate-700'
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              {drawMode ? `Drawing Boundary (${boundary.length} pts)` : 'Mark Land Boundary on Map'}
            </button>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-agro-600 px-4 py-2 text-sm font-semibold text-white hover:bg-agro-700">
              <Plus className="h-4 w-4" /> Register Land
            </button>
          </div>
        </form>

        <div className="lg:col-span-7">
          <FarmMap
            lat={form.lat}
            lng={form.lng}
            farms={farms}
            drawMode={drawMode}
            boundary={boundary}
            onPickLocation={(lat, lng) => setForm((f) => ({ ...f, lat, lng }))}
            onBoundaryChange={setBoundary}
            height="340px"
          />
        </div>
      </div>

      {/* Existing Registered Farms */}
      <div className="space-y-4">
        {farms.map((f) => {
          const allotted = (f.plots || []).reduce((s, p) => s + p.acres, 0);
          const pf = plotForm[f.id] || {};
          return (
            <div key={f.id} className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-lg font-bold text-slate-900">{f.name}</h3>
                    <StatusPill status={f.doc_verified ? 'verified' : 'pending'} />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Survey: <b>{f.survey_no}</b> · {f.acres} Acres ({allotted} ac plotted) · {f.location} · Soil: {f.soil_type}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {f.doc_filename && (
                    <a
                      href={apiUrl(`/uploads/${f.doc_filename}`)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700"
                    >
                      <FileCheck2 className="h-3.5 w-3.5" /> View Deed
                    </a>
                  )}
                  <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">
                    <Upload className="h-3.5 w-3.5" /> Upload Ownership Doc
                    <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" className="hidden" onChange={(e) => uploadDoc(f.id, e.target.files?.[0])} />
                  </label>
                </div>
              </div>

              {/* Plots Table */}
              <div>
                <p className="text-xs font-bold uppercase text-slate-400 mb-2 flex items-center gap-1">
                  <Layers className="h-3.5 w-3.5" /> Sub-Plots &amp; Crop Assignments
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-left text-xs text-slate-500">
                        <th className="p-2.5">Plot Name</th>
                        <th className="p-2.5">Acres</th>
                        <th className="p-2.5">Assigned Crop</th>
                        <th className="p-2.5">Growth Stage</th>
                        <th className="p-2.5">Health Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(f.plots || []).map((p) => (
                        <tr key={p.id} className="border-t border-slate-100">
                          <td className="p-2.5 font-medium">{p.name}</td>
                          <td className="p-2.5">{p.acres} ac</td>
                          <td className="p-2.5 text-agro-700 font-semibold">{p.crop}</td>
                          <td className="p-2.5 text-xs text-slate-600">{p.stage}</td>
                          <td className="p-2.5 font-semibold text-emerald-700">{p.health_score}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Add Plot */}
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2">
                <input
                  value={pf.name || ''}
                  onChange={(e) => setPlotForm({ ...plotForm, [f.id]: { ...pf, name: e.target.value } })}
                  placeholder="Plot Name (e.g. Plot D)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  step="0.1"
                  value={pf.acres || ''}
                  onChange={(e) => setPlotForm({ ...plotForm, [f.id]: { ...pf, acres: e.target.value } })}
                  placeholder={`Acres (max ${(f.acres - allotted).toFixed(1)})`}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  value={pf.crop || ''}
                  onChange={(e) => setPlotForm({ ...plotForm, [f.id]: { ...pf, crop: e.target.value } })}
                  placeholder="Crop (Paddy, Chilli...)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  value={pf.stage || ''}
                  onChange={(e) => setPlotForm({ ...plotForm, [f.id]: { ...pf, stage: e.target.value } })}
                  placeholder="Stage (Sowing / Tillering)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => addPlot(f.id)}
                  className="rounded-xl bg-agro-600 px-3 py-2 text-xs font-semibold text-white hover:bg-agro-700"
                >
                  + Divide Plot
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
