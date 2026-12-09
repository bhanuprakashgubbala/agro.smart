import React, { useEffect, useState } from 'react';
import { Wallet, TrendingUp, Plus, Trash2 } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { api } from '../api';
import { DemoBadge, PageHeader, StatCard } from '../components/UI';

const COLORS = ['#1f6b3a', '#0284c7', '#d97706', '#7c3aed', '#dc2626', '#0d9488'];

export default function ExpensesHarvest({ selectedFarmId, setSelectedFarmId }) {
  const [farms, setFarms] = useState([]);
  const [exp, setExp] = useState({ items: [], total: 0, by_category: {} });
  const [harvest, setHarvest] = useState(null);
  const [form, setForm] = useState({
    farm_id: selectedFarmId || '',
    category: 'Fertilizer',
    description: '',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
  });

  const load = async (fidArg) => {
    const fList = await api('/farms');
    setFarms(fList);
    const fid = fidArg || selectedFarmId || fList[0]?.id;
    if (fid) {
      setSelectedFarmId(fid);
      setForm((f) => ({ ...f, farm_id: fid }));
      const [eData, hData] = await Promise.all([api(`/expenses?farm_id=${fid}`), api(`/harvest/${fid}`)]);
      setExp(eData);
      setHarvest(hData);
    }
  };

  useEffect(() => {
    load();
  }, [selectedFarmId]);

  const addExp = async (e) => {
    e.preventDefault();
    await api('/expenses', {
      method: 'POST',
      body: { ...form, farm_id: Number(form.farm_id), amount: Number(form.amount) },
    });
    setForm({ ...form, description: '', amount: '' });
    await load(Number(form.farm_id));
  };

  const delExp = async (id) => {
    await api(`/expenses/${id}`, { method: 'DELETE' });
    await load();
  };

  const pieData = Object.entries(exp.by_category || {}).map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Farming Expenses & Harvest Prediction"
        subtitle="Track input costs (seeds, labor, drones, fertilizer, irrigation) and compare against predicted harvest revenue."
        right={
          farms.length > 0 && (
            <select
              value={selectedFarmId || farms[0]?.id}
              onChange={(e) => setSelectedFarmId(Number(e.target.value))}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium"
            >
              {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Farm Expenses" value={`₹${exp.total.toLocaleString()}`} subtitle="Logged input & service costs" icon={Wallet} accent="amber" />
        <StatCard
          title="Predicted Harvest Yield"
          value={harvest ? `${harvest.total_estimated_kg.toLocaleString()} kg` : '—'}
          subtitle={harvest ? `Est. Revenue: ₹${harvest.estimated_revenue_inr.toLocaleString()}` : ''}
          icon={TrendingUp}
          accent="emerald"
          badge={<DemoBadge demo label="YIELD MODEL" />}
        />
        <StatCard
          title="Estimated Net Profit"
          value={harvest ? `₹${harvest.estimated_net_profit_inr.toLocaleString()}` : '—'}
          subtitle="Projected Revenue − Total Expenses"
          icon={TrendingUp}
          accent="sky"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-5">
          <form onSubmit={addExp} className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
            <h2 className="font-bold text-slate-900">Record Farm Expense</h2>
            <div className="grid grid-cols-2 gap-3">
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option>Seeds</option>
                <option>Labor</option>
                <option>Fertilizer</option>
                <option>Drone</option>
                <option>Irrigation</option>
                <option>Equipment</option>
              </select>
              <input required type="number" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="Amount (₹)" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description (e.g. Urea top dressing)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <button className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-agro-600 py-2.5 text-sm font-semibold text-white hover:bg-agro-700">
              <Plus className="h-4 w-4" /> Add Expense
            </button>
          </form>

          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
            <h3 className="font-bold text-slate-900 mb-2">Expense Breakdown by Category</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={46} outerRadius={78} paddingAngle={3}>
                    {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {harvest && (
            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
              <h3 className="font-bold text-slate-900 mb-2">Cost vs Projected Revenue (₹)</h3>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[
                    { label: 'Expenses', amount: harvest.total_expenses_inr },
                    { label: 'Est. Revenue', amount: harvest.estimated_revenue_inr },
                    { label: 'Net Profit', amount: Math.max(0, harvest.estimated_net_profit_inr) },
                  ]}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef2ef" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="amount" fill="#1b733e" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-900 mb-3">Expense Ledger</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 text-left text-xs text-slate-500">
                  <th className="p-2.5">Date</th>
                  <th className="p-2.5">Category</th>
                  <th className="p-2.5">Description</th>
                  <th className="p-2.5">Amount</th>
                  <th className="p-2.5"></th>
                </tr>
              </thead>
              <tbody>
                {exp.items.map((x) => (
                  <tr key={x.id} className="border-t border-slate-100">
                    <td className="p-2.5 text-slate-500">{x.date}</td>
                    <td className="p-2.5 font-semibold text-agro-700">{x.category}</td>
                    <td className="p-2.5">{x.description}</td>
                    <td className="p-2.5 font-bold">₹{x.amount.toLocaleString()}</td>
                    <td className="p-2.5 text-right">
                      <button onClick={() => delExp(x.id)} className="text-slate-400 hover:text-rose-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
