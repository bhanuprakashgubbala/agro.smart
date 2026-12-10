import React, { useEffect, useState } from 'react';
import { Users, MapPin, DollarSign, ShieldAlert, Send, Search, CheckCircle2 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { api, apiUrl } from '../api';
import { PageHeader, StatCard, StatusPill } from '../components/UI';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [farms, setFarms] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [broadcast, setBroadcast] = useState({ role: 'all', message: '' });
  const [msg, setMsg] = useState('');

  const load = async (s = search, r = roleFilter) => {
    const [st, us, fm] = await Promise.all([
      api('/admin/stats'),
      api(`/admin/users?search=${encodeURIComponent(s)}&role=${encodeURIComponent(r)}`),
      api('/farms'),
    ]);
    setStats(st);
    setUsers(us);
    setFarms(fm);
  };

  useEffect(() => {
    load();
  }, []);

  const toggleUser = async (uid, action) => {
    await api(`/admin/users/${uid}?action=${action}`, { method: 'PATCH' });
    await load();
  };

  const verifyFarm = async (fid) => {
    await api(`/admin/farms/${fid}/verify`, { method: 'PATCH' });
    await load();
  };

  const sendBroadcast = async (e) => {
    e.preventDefault();
    const res = await api('/admin/broadcast', { method: 'POST', body: broadcast });
    setBroadcast({ ...broadcast, message: '' });
    setMsg(`Platform notification sent to ${res.sent} user(s).`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Super Administrator Control Center"
        subtitle="Manage farmers, workers, experts, drone operators, equipment managers, land verifications, analytics & broadcasts."
      />

      {msg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {msg}
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Platform Users" value={stats.users} subtitle={`${stats.pending_advisories} pending AI reviews`} icon={Users} accent="emerald" />
          <StatCard title="Registered Land" value={`${stats.acres} ac`} subtitle={`${stats.farms} registered farms`} icon={MapPin} accent="sky" />
          <StatCard title="Platform Payments" value={`₹${stats.revenue_payments.toLocaleString()}`} subtitle={`${stats.bookings} service bookings`} icon={DollarSign} accent="violet" />
          <StatCard title="Open Complaints" value={stats.open_complaints} subtitle="Support desk queue" icon={ShieldAlert} accent="amber" />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Role Analytics Chart */}
        {stats && (
          <div className="lg:col-span-6 rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
            <h2 className="font-bold text-slate-900 mb-3">Platform Users by Role</h2>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.role_breakdown}>
                  <XAxis dataKey="role" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#1f6b3a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Broadcast Notification */}
        <form onSubmit={sendBroadcast} className="lg:col-span-6 rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Send className="h-4 w-4 text-agro-600" /> Broadcast Platform Notification
          </h2>
          <select value={broadcast.role} onChange={(e) => setBroadcast({ ...broadcast, role: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            <option value="all">All Platform Users</option>
            <option value="farmer">Farmers / Landowners Only</option>
            <option value="worker">Agricultural Workers Only</option>
            <option value="drone">Drone Operators Only</option>
            <option value="expert">Agricultural Experts Only</option>
            <option value="equipment">Equipment Managers Only</option>
          </select>
          <textarea
            required
            rows={4}
            value={broadcast.message}
            onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })}
            placeholder="Write weather advisory, subsidy notice, or maintenance announcement..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button className="rounded-xl bg-agro-600 px-4 py-2 text-sm font-semibold text-white hover:bg-agro-700">
            Send Broadcast
          </button>
        </form>
      </div>

      {/* User Directory & Governance */}
      <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-slate-900">User &amp; Role Management</h2>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); load(e.target.value, roleFilter); }}
                placeholder="Search ID, name, role..."
                className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => { setRoleFilter(e.target.value); load(search, e.target.value); }}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
            >
              <option value="">All Roles</option>
              <option value="farmer">Farmer</option>
              <option value="worker">Worker</option>
              <option value="expert">Expert</option>
              <option value="drone">Drone</option>
              <option value="equipment">Equipment</option>
              <option value="admin">Admin</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs text-slate-500">
                <th className="p-2.5">User ID</th>
                <th className="p-2.5">Name</th>
                <th className="p-2.5">Role</th>
                <th className="p-2.5">Plan</th>
                <th className="p-2.5">Verified</th>
                <th className="p-2.5">Account Status</th>
                <th className="p-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-slate-100">
                  <td className="p-2.5 font-mono text-xs">{u.uid}</td>
                  <td className="p-2.5 font-semibold">{u.name}</td>
                  <td className="p-2.5 capitalize">{u.role}</td>
                  <td className="p-2.5">{u.plan}</td>
                  <td className="p-2.5">
                    <button onClick={() => toggleUser(u.id, 'toggle_verified')} className="underline text-xs font-semibold text-agro-700">
                      {u.verified ? '✔ Verified' : 'Verify'}
                    </button>
                  </td>
                  <td className="p-2.5"><StatusPill status={u.active ? 'available' : 'maintenance'} /></td>
                  <td className="p-2.5">
                    <button
                      onClick={() => toggleUser(u.id, 'toggle_active')}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                    >
                      {u.active ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Land Registration Verification */}
      <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
        <h2 className="font-bold text-slate-900">Land Registrations &amp; Ownership Document Verification</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs text-slate-500">
                <th className="p-2.5">Farm</th>
                <th className="p-2.5">Owner</th>
                <th className="p-2.5">Survey No.</th>
                <th className="p-2.5">Acres</th>
                <th className="p-2.5">Deed Document</th>
                <th className="p-2.5">Verification</th>
              </tr>
            </thead>
            <tbody>
              {farms.map((f) => (
                <tr key={f.id} className="border-t border-slate-100">
                  <td className="p-2.5 font-semibold">{f.name}</td>
                  <td className="p-2.5">{f.owner_name}</td>
                  <td className="p-2.5 font-mono">{f.survey_no}</td>
                  <td className="p-2.5">{f.acres} ac</td>
                  <td className="p-2.5">
                    {f.doc_filename ? (
                      <a href={apiUrl(`/uploads/${f.doc_filename}`)} target="_blank" rel="noreferrer" className="text-agro-700 underline">View Upload</a>
                    ) : 'No upload'}
                  </td>
                  <td className="p-2.5">
                    <button
                      onClick={() => verifyFarm(f.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        f.doc_verified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {f.doc_verified ? '✔ Verified Land' : 'Approve Verification'}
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
