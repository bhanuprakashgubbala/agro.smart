import React, { useEffect, useState } from 'react';
import { Store, Search, MessageCircle, Plus, CheckCircle2 } from 'lucide-react';
import { api } from '../api';
import { PageHeader, StatusPill } from '../components/UI';

export default function CropMarketplace({ user }) {
  const [listings, setListings] = useState([]);
  const [search, setSearch] = useState('');
  const [sellForm, setSellForm] = useState({ crop: '', variety: '', qty_kg: '', price_per_kg: '', location: 'Bhimavaram, AP', quality_grade: 'Grade A' });
  const [activeListing, setActiveListing] = useState(null);
  const [inquiries, setInquiries] = useState([]);
  const [offerForm, setOfferForm] = useState({ buyer_name: user.name, buyer_contact: user.phone || '+91-98480-00000', offer_price_per_kg: '', qty_kg: '', message: '' });
  const [msg, setMsg] = useState('');

  const load = async (q = search) => {
    setListings(await api(`/market?search=${encodeURIComponent(q)}`));
  };

  useEffect(() => {
    load('');
  }, []);

  const createListing = async (e) => {
    e.preventDefault();
    await api('/market', {
      method: 'POST',
      body: { ...sellForm, qty_kg: Number(sellForm.qty_kg), price_per_kg: Number(sellForm.price_per_kg) },
    });
    setSellForm({ ...sellForm, crop: '', variety: '', qty_kg: '', price_per_kg: '' });
    setMsg('Crop listed in marketplace!');
    await load();
  };

  const openInquiries = async (listing) => {
    setActiveListing(listing);
    setInquiries(await api(`/market/${listing.id}/inquiries`));
    setOfferForm((o) => ({ ...o, offer_price_per_kg: listing.price_per_kg, qty_kg: Math.min(1000, listing.qty_kg) }));
  };

  const sendOffer = async (e) => {
    e.preventDefault();
    await api(`/market/${activeListing.id}/inquiries`, {
      method: 'POST',
      body: {
        ...offerForm,
        offer_price_per_kg: Number(offerForm.offer_price_per_kg),
        qty_kg: Number(offerForm.qty_kg),
      },
    });
    setOfferForm({ ...offerForm, message: '' });
    setInquiries(await api(`/market/${activeListing.id}/inquiries`));
    await load();
  };

  const updateOffer = async (iid, status) => {
    await api(`/market/inquiries/${iid}`, { method: 'PATCH', body: { status } });
    setInquiries(await api(`/market/${activeListing.id}/inquiries`));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Crop Selling Marketplace & Buyer Network"
        subtitle="Connect remote farmers directly with rice millers, wholesale buyers, and agri-traders."
        right={
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); load(e.target.value); }}
              placeholder="Search crop or location..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
          </div>
        }
      />

      {msg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {msg}
        </div>
      )}

      {user.role === 'farmer' && (
        <form onSubmit={createListing} className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Store className="h-4 w-4 text-agro-600" /> List Harvest Produce for Direct Sale
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
            <input required value={sellForm.crop} onChange={(e) => setSellForm({ ...sellForm, crop: e.target.value })} placeholder="Crop (e.g. Paddy)" className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            <input value={sellForm.variety} onChange={(e) => setSellForm({ ...sellForm, variety: e.target.value })} placeholder="Variety (MTU-1010)" className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            <input required type="number" min="1" value={sellForm.qty_kg} onChange={(e) => setSellForm({ ...sellForm, qty_kg: e.target.value })} placeholder="Quantity (kg)" className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            <input required type="number" min="1" step="0.5" value={sellForm.price_per_kg} onChange={(e) => setSellForm({ ...sellForm, price_per_kg: e.target.value })} placeholder="₹ per kg" className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            <input required value={sellForm.location} onChange={(e) => setSellForm({ ...sellForm, location: e.target.value })} placeholder="Location" className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            <button className="inline-flex items-center justify-center gap-1 rounded-xl bg-agro-600 px-3 py-2 text-xs font-semibold text-white hover:bg-agro-700">
              <Plus className="h-3.5 w-3.5" /> Publish Listing
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`${activeListing ? 'lg:col-span-7' : 'lg:col-span-12'} grid grid-cols-1 md:grid-cols-2 gap-4`}>
          {listings.map((m) => (
            <div key={m.id} className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900">{m.crop} {m.variety ? `(${m.variety})` : ''}</h3>
                    <p className="text-xs text-slate-500">{m.location} · Seller: {m.seller}</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-agro-700">
                    ₹{m.price_per_kg}/kg
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Available: <b>{Number(m.qty_kg).toLocaleString()} kg</b> · Quality: {m.quality_grade}
                </p>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-xs text-slate-500">{m.inquiry_count} buyer offer(s)</span>
                <button
                  onClick={() => openInquiries(m)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-agro-50 border border-agro-200 px-3 py-1.5 text-xs font-semibold text-agro-700 hover:bg-agro-100"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Buyer Offers / Connect
                </button>
              </div>
            </div>
          ))}
        </div>

        {activeListing && (
          <div className="lg:col-span-5 rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm">Offers for {activeListing.crop}</h3>
              <button onClick={() => setActiveListing(null)} className="text-xs text-slate-400 hover:text-slate-700">Close</button>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {inquiries.map((inq) => (
                <div key={inq.id} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <b>{inq.buyer_name}</b>
                    <StatusPill status={inq.status} />
                  </div>
                  <p>Offer: <b>₹{inq.offer_price_per_kg}/kg</b> for {inq.qty_kg} kg · {inq.buyer_contact}</p>
                  {inq.message && <p className="text-slate-600">{inq.message}</p>}
                  {user.role === 'farmer' && inq.status === 'pending' && (
                    <div className="flex gap-2 pt-1">
                      <button onClick={() => updateOffer(inq.id, 'accepted')} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-white font-semibold">Accept</button>
                      <button onClick={() => updateOffer(inq.id, 'declined')} className="rounded-lg bg-rose-600 px-2.5 py-1 text-white font-semibold">Decline</button>
                    </div>
                  )}
                </div>
              ))}
              {inquiries.length === 0 && <p className="text-xs text-slate-400">No offers yet.</p>}
            </div>

            <form onSubmit={sendOffer} className="border-t border-slate-100 pt-3 space-y-2">
              <p className="text-xs font-bold text-slate-700">Send Buyer Offer / Inquiry</p>
              <div className="grid grid-cols-2 gap-2">
                <input required value={offerForm.buyer_name} onChange={(e) => setOfferForm({ ...offerForm, buyer_name: e.target.value })} placeholder="Buyer Name" className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs" />
                <input required value={offerForm.buyer_contact} onChange={(e) => setOfferForm({ ...offerForm, buyer_contact: e.target.value })} placeholder="Phone / Email" className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs" />
                <input required type="number" step="0.5" value={offerForm.offer_price_per_kg} onChange={(e) => setOfferForm({ ...offerForm, offer_price_per_kg: e.target.value })} placeholder="Offer ₹/kg" className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs" />
                <input required type="number" value={offerForm.qty_kg} onChange={(e) => setOfferForm({ ...offerForm, qty_kg: e.target.value })} placeholder="Qty kg" className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs" />
              </div>
              <input value={offerForm.message} onChange={(e) => setOfferForm({ ...offerForm, message: e.target.value })} placeholder="Pickup / Moisture terms message..." className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs" />
              <button className="w-full rounded-xl bg-agro-600 py-2 text-xs font-semibold text-white hover:bg-agro-700">Submit Buyer Inquiry</button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
