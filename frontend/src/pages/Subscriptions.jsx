import React, { useEffect, useState } from 'react';
import { CreditCard, Check, Receipt } from 'lucide-react';
import { api } from '../api';
import { DemoBadge, PageHeader } from '../components/UI';

export default function Subscriptions({ user, refreshUser }) {
  const [plans, setPlans] = useState([]);
  const [payments, setPayments] = useState([]);
  const [edits, setEdits] = useState({});
  const [msg, setMsg] = useState('');

  const load = async () => {
    const [pList, payList] = await Promise.all([api('/plans'), api('/payments')]);
    setPlans(pList);
    setPayments(payList);
    const eMap = {};
    pList.forEach((p) => { eMap[p.id] = { price: p.price, service_fee_pct: p.service_fee_pct }; });
    setEdits(eMap);
  };

  useEffect(() => {
    load();
  }, []);

  const subscribe = async (planId) => {
    await api(`/subscribe/${planId}`, { method: 'POST' });
    setMsg(`Switched to ${planId} plan (Simulated Demo Checkout — no real charge made).`);
    await refreshUser();
    await load();
  };

  const updatePlanPrice = async (planId) => {
    const e = edits[planId];
    await api(`/plans/${planId}`, {
      method: 'PUT',
      body: { price: Number(e.price), service_fee_pct: Number(e.service_fee_pct) },
    });
    setMsg(`Updated ${planId} pricing & service fee.`);
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription Packages & Billing"
        subtitle="Flexible remote farm management plans. Upgrade anytime; administrators can configure plan pricing and platform service fees."
        right={<DemoBadge demo label="SIMULATED CHECKOUT" />}
      />

      {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">{msg}</div>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.map((p) => {
          const isCurrent = user.role === 'farmer' && user.plan === p.id;
          const features = (p.features || '').split(',').map((s) => s.trim()).filter(Boolean);
          return (
            <div
              key={p.id}
              className={`rounded-2xl bg-white p-6 border shadow-sm flex flex-col justify-between ${
                p.id === 'PRO' ? 'border-agro-600 ring-2 ring-agro-500/20' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-extrabold text-slate-900">{p.id}</h3>
                  {p.id === 'PRO' && <span className="rounded-full bg-agro-100 text-agro-800 px-2.5 py-0.5 text-[10px] font-bold">RECOMMENDED</span>}
                </div>
                <p className="mt-3 text-3xl font-extrabold text-agro-700">
                  ₹{p.price}<span className="text-xs font-normal text-slate-500">/month</span>
                </p>
                <p className="text-xs text-slate-500 mt-1">Platform booking fee: {p.service_fee_pct}% · Max farms: {p.max_farms}</p>
                <ul className="mt-4 space-y-2 text-xs text-slate-700">
                  {features.map((f, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-agro-600 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100">
                {user.role === 'farmer' && (
                  <button
                    disabled={isCurrent}
                    onClick={() => subscribe(p.id)}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold ${
                      isCurrent ? 'bg-slate-100 text-slate-500 cursor-default' : 'bg-agro-600 text-white hover:bg-agro-700'
                    }`}
                  >
                    <CreditCard className="h-4 w-4" />
                    {isCurrent ? 'Current Active Plan' : `Activate ${p.id} (Demo)`}
                  </button>
                )}
                {user.role === 'admin' && edits[p.id] && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-semibold text-slate-500">Price (₹)</label>
                        <input
                          type="number"
                          value={edits[p.id].price}
                          onChange={(e) => setEdits({ ...edits, [p.id]: { ...edits[p.id], price: e.target.value } })}
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-slate-500">Service Fee (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          value={edits[p.id].service_fee_pct}
                          onChange={(e) => setEdits({ ...edits, [p.id]: { ...edits[p.id], service_fee_pct: e.target.value } })}
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                    <button onClick={() => updatePlanPrice(p.id)} className="w-full rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800">
                      Save Plan Settings
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Payment Receipts */}
      <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
        <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
          <Receipt className="h-4 w-4 text-agro-600" /> Payment &amp; Transaction History (Simulated)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 text-left text-slate-500">
                <th className="p-2.5">Ref ID</th>
                <th className="p-2.5">Type</th>
                <th className="p-2.5">Amount (₹)</th>
                <th className="p-2.5">Mode</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((pay) => (
                <tr key={pay.id} className="border-t border-slate-100">
                  <td className="p-2.5 font-mono">{pay.reference_id}</td>
                  <td className="p-2.5 capitalize">{pay.kind.replace('_', ' ')}</td>
                  <td className="p-2.5 font-bold">₹{pay.amount}</td>
                  <td className="p-2.5 text-slate-500">{pay.mode}</td>
                  <td className="p-2.5 text-emerald-700 font-semibold">{pay.status}</td>
                  <td className="p-2.5 text-slate-400">{pay.created_at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
