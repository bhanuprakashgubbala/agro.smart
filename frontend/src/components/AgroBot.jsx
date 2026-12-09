import React, { useState } from 'react';
import { Bot, Send, X, MessageSquare } from 'lucide-react';
import { api } from '../api';

export default function AgroBot({ lang = 'en' }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([
    {
      from: 'bot',
      text:
        lang === 'te'
          ? 'నమస్కారం! నేను AgroBot. పంటలు, నేల తేమ, డ్రోన్ బుకింగ్ లేదా తెగుళ్ల గురించి అడగండి.'
          : 'Hello! I am AgroBot. Ask me about Paddy/Maize care, irrigation thresholds, pest verification, or booking drones & workers.',
    },
  ]);

  const send = async (e) => {
    e.preventDefault();
    const msg = input.trim();
    if (!msg || busy) return;
    setMessages((m) => [...m, { from: 'user', text: msg }]);
    setInput('');
    setBusy(true);
    try {
      const res = await api('/chat', { method: 'POST', body: { message: msg, lang } });
      setMessages((m) => [...m, { from: 'bot', text: res.reply }]);
    } catch {
      setMessages((m) => [...m, { from: 'bot', text: 'Unable to reach AgroBot right now.' }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="w-80 sm:w-96 rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="bg-agro-700 text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              <div>
                <p className="text-sm font-bold leading-tight">AgroBot Assistant</p>
                <p className="text-[11px] text-emerald-200">Rule-based AI Demo · EN / తెలుగు</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-agro-600">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="h-72 overflow-y-auto p-3 space-y-2.5 bg-slate-50">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                    m.from === 'user'
                      ? 'bg-agro-600 text-white rounded-br-sm'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm shadow-sm'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={send} className="p-2.5 bg-white border-t border-slate-200 flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={lang === 'te' ? 'మీ ప్రశ్నను టైప్ చేయండి...' : 'Ask about moisture, pests, drones...'}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:border-agro-600"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-agro-600 px-3 py-2 text-white hover:bg-agro-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-agro-700 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-agro-800 transition-transform hover:scale-105"
        >
          <MessageSquare className="h-4 w-4" />
          AgroBot AI
        </button>
      )}
    </div>
  );
}
