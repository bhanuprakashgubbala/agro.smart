import React, { useEffect, useState } from 'react';
import { LifeBuoy, Send } from 'lucide-react';
import { api } from '../api';
import { PageHeader, StatusPill } from '../components/UI';

export default function ComplaintsSupport({ user }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ subject: '', category: 'Service', description: '' });
  const [replyMap, setReplyMap] = useState({});

  const load = async () => setItems(await api('/complaints'));
  useEffect(() => {
    load();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    await api('/complaints', { method: 'POST', body: form });
    setForm({ subject: '', category: 'Service', description: '' });
    await load();
  };

  const resolve = async (id, status) => {
    const reply = replyMap[id] || 'Reviewed and resolved by Admin team.';
    await api(`/complaints/${id}`, { method: 'PATCH', body: { status, admin_reply: reply } });
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Complaints & Support Desk"
        subtitle="Submit land verification requests, service disputes, or technical support tickets."
      />

      {user.role !== 'admin' && (
        <form onSubmit={submit} className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <LifeBuoy className="h-4 w-4 text-agro-600" /> File a Support Ticket / Complaint
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Subject" className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option>Service</option>
              <option>Land Verification</option>
              <option>IoT Hardware</option>
              <option>Billing</option>
            </select>
          </div>
          <textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe your issue..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <button className="inline-flex items-center gap-1.5 rounded-xl bg-agro-600 px-4 py-2 text-sm font-semibold text-white hover:bg-agro-700">
            <Send className="h-4 w-4" /> Submit Ticket
          </button>
        </form>
      )}

      <div className="space-y-3">
        {items.map((c) => (
          <div key={c.id} className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900">#{c.id} · {c.subject}</p>
                <p className="text-xs text-slate-500">
                  Category: {c.category} {c.user_name ? `· Raised by ${c.user_name} (${c.role})` : ''} · {c.created_at}
                </p>
              </div>
              <StatusPill status={c.status} />
            </div>
            <p className="text-sm text-slate-700">{c.description}</p>
            {c.admin_reply && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">
                <b>Admin Response:</b> {c.admin_reply}
              </div>
            )}
            {user.role === 'admin' && c.status !== 'resolved' && (
              <div className="flex flex-wrap gap-2 pt-2">
                <input
                  value={replyMap[c.id] || ''}
                  onChange={(e) => setReplyMap({ ...replyMap, [c.id]: e.target.value })}
                  placeholder="Write admin resolution note..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button onClick={() => resolve(c.id, 'in_review')} className="rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white">Mark In Review</button>
                <button onClick={() => resolve(c.id, 'resolved')} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">Resolve</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
