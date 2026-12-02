import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bot, Building2, FileHeart, Languages, Send, User } from 'lucide-react';
import { api } from '../services/api';
import { useGeolocation } from '../hooks/useGeolocation';
import { Card, SpinnerButton } from '../components/ui/CommonUI';

const QUICK_PROMPTS = {
  en: [
    'Find the nearest government hospital offering eye checkups.',
    'Which hospitals provide free blood tests?',
    'Show me active government healthcare schemes.',
    'Where can I get a cervical cancer screening?',
    'Am I eligible for Ayushman Bharat Arogya Karnataka?',
  ],
  kn: [
    'ಜಯನಗರ ಹತ್ತಿರ ಕಣ್ಣಿನ ಪರೀಕ್ಷೆ ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ ಹುಡುಕಿ',
    'ರಕ್ತ ಪರೀಕ್ಷೆ ಸೌಲಭ್ಯವಿರುವ ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆಗಳು ಯಾವುವು?',
    'ಸರ್ಕಾರಿ ಆರೋಗ್ಯ ಯೋಜನೆಗಳ ಮಾಹಿತಿ ತೋರಿಸಿ',
  ],
  hi: [
    'जयनगर के पास आँख की जांच के लिए नजदीकी सरकारी अस्पताल खोजें',
    'मुफ्त खून की जांच किस अस्पताल में उपलब्ध है?',
    'सक्रिय सरकारी स्वास्थ्य योजनाएं दिखाएं',
  ],
};

export default function AssistantPage() {
  const { location } = useGeolocation();
  const [language, setLanguage] = useState('en');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Namaskara! I am JanaCare Assistant. Ask me in English, Kannada (ಕನ್ನಡ), or Hindi (हिन्दी) about nearby Bengaluru government hospitals, diagnostic facilities, OPD booking, or government health schemes.',
      disclaimer:
        'JanaCare Assistant provides healthcare facility navigation and public scheme information only — not medical diagnosis or clinical advice.',
      links: [
        { label: 'Hospital Finder Map', path: '/hospitals' },
        { label: 'Explore Schemes', path: '/schemes' },
      ],
    },
  ]);

  const sendMessage = async (textOverride) => {
    const msgText = (textOverride ?? input).trim();
    if (!msgText) return;

    setMessages((prev) => [...prev, { role: 'user', text: msgText }]);
    if (!textOverride) setInput('');
    setSending(true);

    try {
      const res = await api.post('/assistant/chat', {
        message: msgText,
        language,
        lat: location.lat,
        lng: location.lng,
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          hospitals: res.recommended_hospitals || [],
          schemes: res.related_schemes || [],
          links: res.navigation_links || [],
          disclaimer: res.disclaimer,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err.message || 'Unable to process query right now.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-teal-600">Multilingual Healthcare Guide</span>
          <h1 className="font-display font-extrabold text-3xl text-navy-900 mt-1">JanaCare Assistant</h1>
        </div>

        <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-soft">
          <Languages className="w-4 h-4 text-teal-600" />
          <span className="text-xs font-semibold text-slate-500">Language:</span>
          {[
            { code: 'en', label: 'English' },
            { code: 'kn', label: 'ಕನ್ನಡ' },
            { code: 'hi', label: 'हिन्दी' },
          ].map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setLanguage(l.code)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                language === l.code ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Non-Medical-Advice Disclaimer */}
      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          <strong>Healthcare Service Navigation Only:</strong> JanaCare Assistant helps you locate government hospitals, diagnostic facilities, and verified scheme information. It does not diagnose medical conditions or prescribe medicines. For medical emergencies, call <strong>108</strong>.
        </span>
      </div>

      {/* Chat Area */}
      <Card className="p-4 sm:p-6 flex flex-col h-[540px]">
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0 mt-1">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl p-4 space-y-3 text-sm ${
                  m.role === 'user'
                    ? 'bg-navy-900 text-white rounded-tr-sm'
                    : 'bg-slate-50 border border-slate-200 text-slate-800 rounded-tl-sm'
                }`}
              >
                <p className="leading-relaxed">{m.text}</p>

                {m.hospitals && m.hospitals.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {m.hospitals.map((h) => (
                      <div key={h.hospital_id} className="bg-white p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-xs text-navy-900 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-teal-600" /> {h.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {h.distance_km} km &bull; {h.matched_service} &bull; ~{h.estimated_wait_minutes}m (demo wait)
                          </p>
                        </div>
                        <Link
                          to={`/hospitals/${h.hospital_id}`}
                          className="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 text-[11px] font-semibold hover:bg-teal-100 shrink-0"
                        >
                          Details
                        </Link>
                      </div>
                    ))}
                  </div>
                )}

                {m.schemes && m.schemes.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {m.schemes.map((s) => (
                      <div key={s.id} className="bg-white p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-xs text-navy-900 flex items-center gap-1.5">
                            <FileHeart className="w-3.5 h-3.5 text-emerald-600" /> {s.name}
                          </p>
                          <p className="text-[11px] text-slate-500">{s.status} &bull; {s.cost_info}</p>
                        </div>
                        <Link
                          to={`/schemes/${s.id}`}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-semibold hover:bg-emerald-100 shrink-0"
                        >
                          View
                        </Link>
                      </div>
                    ))}
                  </div>
                )}

                {m.links && m.links.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {m.links.map((lk) => (
                      <Link
                        key={lk.path + lk.label}
                        to={lk.path}
                        className="px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-teal-700 text-xs font-semibold hover:bg-teal-50"
                      >
                        {lk.label} &rarr;
                      </Link>
                    ))}
                  </div>
                )}

                {m.disclaimer && (
                  <p className="text-[10px] text-slate-400 border-t border-slate-200 pt-2">{m.disclaimer}</p>
                )}
              </div>

              {m.role === 'user' && (
                <div className="w-8 h-8 rounded-xl bg-slate-200 text-navy-900 flex items-center justify-center shrink-0 mt-1">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Quick Prompts */}
        <div className="pt-3 border-t border-slate-100 mt-3 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {(QUICK_PROMPTS[language] || QUICK_PROMPTS.en).map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => sendMessage(qp)}
                className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-[11px] font-medium text-slate-700 transition"
              >
                {qp}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                language === 'kn'
                  ? 'ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ...'
                  : language === 'hi'
                  ? 'अपना प्रश्न यहाँ लिखें...'
                  : 'Ask about hospitals, eye checkups, blood tests, or schemes...'
              }
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-500"
            />
            <SpinnerButton
              loading={sending}
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700"
            >
              <Send className="w-4 h-4" /> Send
            </SpinnerButton>
          </form>
        </div>
      </Card>
    </div>
  );
}
