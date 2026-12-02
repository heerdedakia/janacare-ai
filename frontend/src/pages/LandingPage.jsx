import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  Building2,
  CalendarCheck,
  Clock,
  FileHeart,
  HeartPulse,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { api } from '../services/api';
import { BENGALURU_LOCALITY_COORDS, useGeolocation } from '../hooks/useGeolocation';
import { StatusPill } from '../components/ui/CommonUI';

const SEARCH_SUGGESTIONS = [
  'Ophthalmology near Jayanagar',
  'Free Blood Tests',
  'Cardiology',
  'Maternal Care & Gynaecology',
  'Cervical Cancer Screening',
  'Malleswaram',
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { location, detectLocation, setManualLocality } = useGeolocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [stats, setStats] = useState({
    hospitals_listed: 12,
    schemes_tracked: 10,
    specialties_covered: 16,
    prototype_bookings: 2,
  });
  const [nearbyHospitals, setNearbyHospitals] = useState([]);
  const [featuredSchemes, setFeaturedSchemes] = useState([]);

  useEffect(() => {
    api.get('/dashboard/public-stats').then(setStats).catch(() => {});
    api
      .get(`/hospitals?lat=${location.lat}&lng=${location.lng}&sort_by=nearest`)
      .then((res) => setNearbyHospitals((res.hospitals || []).slice(0, 3)))
      .catch(() => {});
    api
      .get('/schemes')
      .then((res) => setFeaturedSchemes((res.schemes || []).slice(0, 3)))
      .catch(() => {});
  }, [location.lat, location.lng]);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      navigate(`/hospitals?locality=${encodeURIComponent(location.label)}`);
      return;
    }
    navigate(`/hospitals?search=${encodeURIComponent(q)}&lat=${location.lat}&lng=${location.lng}`);
  };

  return (
    <div>
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-br from-sky-50 via-white to-teal-50/70 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-teal-600" />
              Bengaluru Citizen-First Public Healthcare Ecosystem
            </div>

            <h1 className="font-display font-extrabold text-4xl sm:text-5xl lg:text-[54px] text-navy-900 leading-[1.1] tracking-tight">
              Healthcare Access, <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-600 to-emerald-600">Simplified.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
              Discover government hospitals, access healthcare services and never miss a government health benefit. All in one intelligent platform.
            </p>

            {/* Prominent Location-Based Search */}
            <form onSubmit={handleSearch} className="bg-white p-2 rounded-2xl border border-slate-200 shadow-card space-y-2 sm:space-y-0 sm:flex items-center gap-2">
              <div className="flex items-center gap-2 px-3 py-2 sm:border-r border-slate-200 min-w-[180px]">
                <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
                <select
                  value={location.label}
                  onChange={(e) => setManualLocality(e.target.value)}
                  className="text-sm font-semibold text-navy-900 bg-transparent focus:outline-none w-full cursor-pointer"
                  aria-label="Select Bengaluru locality"
                >
                  {Object.keys(BENGALURU_LOCALITY_COORDS).map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={detectLocation}
                  className="text-[11px] font-semibold text-teal-600 hover:text-teal-800 whitespace-nowrap"
                  title="Detect GPS Location"
                >
                  GPS
                </button>
              </div>

              <div className="flex-1 flex items-center gap-2 px-3 py-2">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search hospital, eye checkup, blood test, or scheme..."
                  className="w-full text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition flex items-center justify-center gap-2"
              >
                Search <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium">Popular:</span>
              {SEARCH_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => navigate(`/ai-recommend?q=${encodeURIComponent(s)}`)}
                  className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-600 hover:border-teal-400 hover:text-teal-700 transition"
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/hospitals"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 text-white font-semibold text-sm shadow-soft hover:opacity-95 transition"
              >
                <Building2 className="w-4 h-4" />
                Find a Hospital
              </Link>
              <Link
                to="/schemes"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-slate-200 text-navy-900 font-semibold text-sm hover:border-teal-300 hover:bg-teal-50/40 transition"
              >
                <FileHeart className="w-4 h-4 text-teal-600" />
                Explore Healthcare Schemes
              </Link>
            </div>
          </motion.div>

          {/* Premium Healthcare SVG Illustration & Live Preview Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="relative bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                    <HeartPulse className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-teal-600 uppercase tracking-wider">Right Hospital. Right Treatment.</p>
                    <p className="text-sm font-bold text-navy-900">AI Smart Triage & Guidance</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold border border-emerald-200">
                  Bengaluru Live Map
                </span>
              </div>

              {/* Clean Healthcare Vector Scene */}
              <div className="rounded-2xl bg-gradient-to-br from-navy-900 to-navy-800 p-5 text-white relative overflow-hidden">
                <svg viewBox="0 0 360 120" className="w-full h-24 opacity-90" fill="none">
                  <path d="M10 85 H95 L112 45 L130 102 L148 24 L166 95 L182 65 L202 85 H350" stroke="#2DD4BF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="148" cy="24" r="5" fill="#34D399" />
                  <circle cx="295" cy="48" r="24" fill="#0D9488" fillOpacity="0.22" />
                  <path d="M295 36 V60 M283 48 H307" stroke="#5EEAD4" strokeWidth="4" strokeLinecap="round" />
                </svg>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-300">
                  <span>Query: &ldquo;Eye checkup near Jayanagar&rdquo;</span>
                  <span className="text-emerald-300 font-semibold">96.4% Match</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xs text-slate-500">Nearest Match</p>
                  <p className="text-sm font-bold text-navy-900 mt-0.5">Jayanagar GH</p>
                  <p className="text-xs text-teal-600 font-semibold mt-1">Ophthalmology &bull; Demo OPD</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xs text-slate-500">ML Wait Prediction</p>
                  <p className="text-sm font-bold text-navy-900 mt-0.5">~22 mins (Demo)</p>
                  <p className="text-xs text-emerald-600 font-semibold mt-1">AB-ArK Empanelled</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* PLATFORM STATS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-7 relative z-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Public Hospitals Listed', value: stats.hospitals_listed, icon: Building2 },
            { label: 'Medical Specialties', value: `${stats.specialties_covered}+`, icon: Stethoscope },
            { label: 'Govt Schemes & Drives', value: stats.schemes_tracked, icon: FileHeart },
            { label: 'Multilingual AI Support', value: 'EN / KN / HI', icon: Bot },
          ].map((stat) => (
            <div key={stat.label} className="bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                <stat.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="font-display font-extrabold text-xl text-navy-900">{stat.value}</p>
                <p className="text-xs text-slate-500 font-medium">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* QUICK ACCESS CARDS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              title: 'Smart Hospital Map',
              desc: 'Locate Bengaluru govt hospitals by department, X-ray, blood tests, and distance.',
              to: '/hospitals',
              icon: MapPin,
              color: 'bg-sky-50 text-sky-600',
            },
            {
              title: 'AI Hospital Recommender',
              desc: 'Describe what you need in plain words to get ranked, explained hospital matches.',
              to: '/ai-recommend',
              icon: Sparkles,
              color: 'bg-teal-50 text-teal-600',
            },
            {
              title: 'Prototype OPD Booking',
              desc: 'Reserve simulated OPD slots and receive a unique digital token & QR code.',
              to: '/book',
              icon: CalendarCheck,
              color: 'bg-emerald-50 text-emerald-600',
            },
            {
              title: 'Scheme Deadline Alerts',
              desc: 'Discover AB-ArK, JSY, screening camps, and set custom reminder notifications.',
              to: '/schemes',
              icon: ShieldCheck,
              color: 'bg-indigo-50 text-indigo-600',
            },
          ].map((card) => (
            <Link
              key={card.title}
              to={card.to}
              className="group bg-white rounded-2xl border border-slate-200 p-6 shadow-soft hover:border-teal-300 hover:-translate-y-0.5 transition"
            >
              <div className={`w-11 h-11 rounded-xl ${card.color} flex items-center justify-center mb-4`}>
                <card.icon className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-base text-navy-900 group-hover:text-teal-700 transition">
                {card.title}
              </h3>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{card.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* NEARBY GOVERNMENT HOSPITALS */}
      <section className="bg-white border-y border-slate-200/80 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-teal-600">Near {location.label}</span>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-navy-900 mt-1">
                Nearby Government Hospitals
              </h2>
            </div>
            <Link to="/hospitals" className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-600 hover:text-teal-800">
              View All on Interactive Map <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {nearbyHospitals.map((h) => (
              <div key={h.id} className="rounded-2xl border border-slate-200 p-5 bg-slate-50/50 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-semibold border border-teal-100">
                      {h.distance_km} km away
                    </span>
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> ~{h.estimated_wait?.estimated_minutes}m (demo)
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-lg text-navy-900 mt-3">{h.name}</h3>
                  <p className="text-xs font-medium text-slate-500 mt-0.5">{h.category}</p>
                  <p className="text-sm text-slate-600 mt-2 line-clamp-2">{h.address}</p>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {(h.departments || []).slice(0, 3).map((d) => (
                      <span key={d.id} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-700">
                        {d.name}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between gap-2">
                  <Link
                    to={`/hospitals/${h.id}`}
                    className="text-sm font-semibold text-navy-900 hover:text-teal-600"
                  >
                    Hospital Details &rarr;
                  </Link>
                  <Link
                    to={`/book?hospitalId=${h.id}`}
                    className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
                  >
                    Book Demo Slot
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURED GOVERNMENT SCHEMES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-teal-600">Public Welfare & Coverage</span>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-navy-900 mt-1">
              Featured Government Healthcare Schemes
            </h2>
          </div>
          <Link to="/schemes" className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-600 hover:text-teal-800">
            Explore All Schemes <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {featuredSchemes.map((s) => (
            <div key={s.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-soft flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <StatusPill status={s.status} />
                  <span className="text-xs font-semibold text-emerald-700">{s.cost_info}</span>
                </div>
                <h3 className="font-display font-bold text-lg text-navy-900">{s.name}</h3>
                <p className="text-sm text-slate-600 mt-2 line-clamp-3">{s.short_description}</p>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500 truncate max-w-[160px]">{s.official_source}</span>
                <Link to={`/schemes/${s.id}`} className="text-sm font-semibold text-teal-600 hover:text-teal-800 shrink-0">
                  Read More &rarr;
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* HOW JANACARE AI WORKS */}
      <section className="bg-navy-900 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="font-display font-bold text-3xl">How JanaCare AI Works</h2>
            <p className="text-slate-300 mt-2 text-sm sm:text-base">
              Three intelligent steps from healthcare need to confirmed public care.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                step: '01',
                title: 'Describe Need or Share Location',
                desc: 'Search in English, Kannada, or Hindi — or share your Bengaluru locality to discover nearby public hospitals and diagnostics.',
              },
              {
                step: '02',
                title: 'AI Ranks & Predicts Wait Times',
                desc: 'Our recommendation engine scores department match, distance, demo OPD availability, and ML-estimated waiting time.',
              },
              {
                step: '03',
                title: 'Book Token & Track Schemes',
                desc: 'Reserve a prototype OPD slot with a QR token, save eligible govt schemes like AB-ArK, and set deadline reminders.',
              },
            ].map((item) => (
              <div key={item.step} className="bg-navy-800/80 border border-navy-700 rounded-2xl p-6">
                <span className="inline-block text-xs font-extrabold text-teal-400 tracking-widest mb-2">
                  STEP {item.step}
                </span>
                <h3 className="font-display font-bold text-lg text-white">{item.title}</h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
