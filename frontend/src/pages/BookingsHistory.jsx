import React, { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { api } from '../api';
import { PageHeader, StatusPill } from '../components/UI';

export default function BookingsHistory({ user }) {
  const [bookings, setBookings] = useState([]);
  const [filterKind, setFilterKind] = useState('all');

  const load = async () => setBookings(await api('/bookings'));
  useEffect(() => {
    load();
  }, []);

  const downloadCsv = async () => {
    const res = await api('/report.csv', { raw: true });
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'agroconnect-bookings-report.csv';
    a.click();
  };

  const downloadSummary = async () => {
    const data = await api('/summary-report');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'agroconnect-farm-summary.json';
    a.click();
  };

  const filtered = filterKind === 'all' ? bookings : bookings.filter((b) => b.kind === filterKind);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Bookings & Completion Reports"
        subtitle="Track drone flights, worker shifts, completion reports, and download farm records."
        right={
          <>
            <select value={filterKind} onChange={(e) => setFilterKind(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold">
              <option value="all">All Types</option>
              <option value="drone">Drone Bookings</option>
              <option value="worker">Worker Bookings</option>
            </select>
            <button onClick={downloadCsv} className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50">
              <Download className="h-3.5 w-3.5" /> CSV Report
            </button>
            {user.role === 'farmer' && (
              <button onClick={downloadSummary} className="inline-flex items-center gap-1.5 rounded-xl bg-agro-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-agro-700">
                <FileText className="h-3.5 w-3.5" /> Full Farm Summary
              </button>
            )}
          </>
        }
      />

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs text-slate-500">
                <th className="p-3">#</th>
                <th className="p-3">Type</th>
                <th className="p-3">Farm</th>
                <th className="p-3">Provider</th>
                <th className="p-3">Service</th>
                <th className="p-3">Date</th>
                <th className="p-3">Qty</th>
                <th className="p-3">Cost (₹)</th>
                <th className="p-3">Status</th>
                <th className="p-3">Completion Report</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id} className="border-t border-slate-100">
                  <td className="p-3 font-mono text-xs">{b.id}</td>
                  <td className="p-3 uppercase font-bold text-xs text-agro-700">{b.kind}</td>
                  <td className="p-3 font-medium">{b.farm}</td>
                  <td className="p-3">{b.provider}</td>
                  <td className="p-3 capitalize">{b.service}</td>
                  <td className="p-3 text-slate-500">{b.date}</td>
                  <td className="p-3">{b.qty}</td>
                  <td className="p-3 font-semibold">₹{b.price}</td>
                  <td className="p-3"><StatusPill status={b.status} /></td>
                  <td className="p-3 text-xs text-slate-600 max-w-xs">{b.report || '—'}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={10} className="p-6 text-center text-slate-400">No bookings recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
