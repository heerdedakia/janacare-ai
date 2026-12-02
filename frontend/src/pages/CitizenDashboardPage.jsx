import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  BookmarkCheck,
  Bot,
  Building2,
  CalendarCheck,
  CalendarClock,
  Clock,
  FileHeart,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import { Card, ErrorState, LoadingSkeleton, StatusPill } from '../components/ui/CommonUI';

function getTimeGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning!';
  if (hr < 17) return 'Good afternoon!';
  return 'Good evening!';
}

export default function CitizenDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/citizen');
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;

  const {
    user,
    upcoming_appointments = [],
    saved_schemes = [],
    reminders = [],
    notifications = [],
    active_campaigns = [],
    recommended_hospitals = [],
  } = data || {};

  const activeReminders = reminders.filter((r) => r.status === 'Active');

  return (
    <div className="space-y-7">
      {/* WELCOME BANNER */}
      <div className="rounded-3xl bg-gradient-to-r from-navy-900 via-navy-800 to-teal-900 p-6 sm:p-8 text-white shadow-card flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-teal-200 text-xs font-semibold mb-3">
            <MapPin className="w-3.5 h-3.5" /> {user?.locality || 'Bengaluru'}, Karnataka
          </span>
          <h1 className="font-display font-bold text-2xl sm:text-3xl">
            {getTimeGreeting()} How can we help you today?
          </h1>
          <p className="text-slate-300 text-sm mt-1.5">
            Signed in as <span className="text-white font-semibold">{user?.full_name}</span> &bull; Your unified Bengaluru public healthcare hub
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/hospitals"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-white text-sm font-semibold transition"
          >
            <Building2 className="w-4 h-4" /> Find Nearby Hospital
          </Link>
          <Link
            to="/book"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition"
          >
            <CalendarCheck className="w-4 h-4" /> Book Appointment
          </Link>
          <Link
            to="/schemes"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition"
          >
            <FileHeart className="w-4 h-4" /> Explore Schemes
          </Link>
          <Link
            to="/assistant"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 hover:bg-emerald-500/30 text-emerald-100 text-sm font-semibold transition"
          >
            <Bot className="w-4 h-4" /> Ask AI Assistant
          </Link>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/appointments" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-soft hover:border-teal-300 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Upcoming Appointments</span>
            <CalendarClock className="w-5 h-5 text-teal-600" />
          </div>
          <p className="font-display font-extrabold text-2xl text-navy-900 mt-2">{upcoming_appointments.length}</p>
          <p className="text-xs text-teal-600 font-medium mt-1">View tokens & QR &rarr;</p>
        </Link>

        <Link to="/reminders" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-soft hover:border-teal-300 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Saved Schemes</span>
            <BookmarkCheck className="w-5 h-5 text-emerald-600" />
          </div>
          <p className="font-display font-extrabold text-2xl text-navy-900 mt-2">{saved_schemes.length}</p>
          <p className="text-xs text-emerald-600 font-medium mt-1">Manage saved &rarr;</p>
        </Link>

        <Link to="/reminders" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-soft hover:border-teal-300 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Scheme Reminders</span>
            <Bell className="w-5 h-5 text-amber-500" />
          </div>
          <p className="font-display font-extrabold text-2xl text-navy-900 mt-2">{activeReminders.length}</p>
          <p className="text-xs text-amber-600 font-medium mt-1">Deadline tracking &rarr;</p>
        </Link>

        <Link to="/hospitals" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-soft hover:border-teal-300 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Nearby Govt Hospitals</span>
            <Building2 className="w-5 h-5 text-sky-600" />
          </div>
          <p className="font-display font-extrabold text-2xl text-navy-900 mt-2">{recommended_hospitals.length}</p>
          <p className="text-xs text-sky-600 font-medium mt-1">Open map finder &rarr;</p>
        </Link>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Recommended Hospitals */}
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-teal-600" />
              <h2 className="font-display font-bold text-lg text-navy-900">
                Recommended Hospitals near {user?.locality || 'You'}
              </h2>
            </div>
            <Link to="/ai-recommend" className="text-xs font-semibold text-teal-600 hover:underline">
              Custom AI Search &rarr;
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {recommended_hospitals.map((h) => (
              <div key={h.hospital_id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-teal-700">{h.distance_km} km</span>
                    <span className="text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> ~{h.estimated_wait_minutes}m (demo)
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-navy-900">{h.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{h.category}</p>
                  <p className="text-xs text-slate-600 mt-2 line-clamp-2">{h.explanation}</p>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-200 flex items-center justify-between">
                  <Link to={`/hospitals/${h.hospital_id}`} className="text-xs font-semibold text-navy-900 hover:text-teal-600">
                    Details
                  </Link>
                  <Link
                    to={`/book?hospitalId=${h.hospital_id}`}
                    className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
                  >
                    Book OPD
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Recent Notifications & Reminders */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-lg text-navy-900">Recent Notifications</h2>
            <Link to="/reminders" className="text-xs font-semibold text-teal-600 hover:underline">
              Reminders
            </Link>
          </div>
          <div className="space-y-3">
            {notifications.slice(0, 5).map((n) => (
              <Link
                key={n.id}
                to={n.link || '/reminders'}
                className={`block p-3 rounded-xl border transition ${
                  n.is_read ? 'border-slate-100 bg-slate-50/50' : 'border-teal-200 bg-teal-50/40'
                }`}
              >
                <p className="text-xs font-bold text-navy-900">{n.title}</p>
                <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>
              </Link>
            ))}
            {notifications.length === 0 && (
              <p className="text-xs text-slate-500 py-4 text-center">No recent notifications.</p>
            )}
          </div>
        </Card>
      </div>

      {/* Upcoming Appointments & Active Campaigns */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-lg text-navy-900">Upcoming Healthcare Activities</h2>
            <Link to="/appointments" className="text-xs font-semibold text-teal-600 hover:underline">
              All Appointments &rarr;
            </Link>
          </div>
          {upcoming_appointments.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No upcoming OPD bookings.{' '}
              <Link to="/book" className="text-teal-600 font-semibold underline">
                Book a demonstration slot
              </Link>
            </p>
          ) : (
            <div className="space-y-3">
              {upcoming_appointments.map((a) => (
                <div key={a.id} className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-navy-900 text-white">{a.token_number}</span>
                      <StatusPill status={a.status} />
                    </div>
                    <p className="font-bold text-sm text-navy-900 mt-1.5">{a.hospital_name}</p>
                    <p className="text-xs text-slate-600">
                      {a.department_name} &bull; {a.appointment_date} at {a.appointment_time}
                    </p>
                  </div>
                  <Link to="/appointments" className="text-xs font-semibold text-teal-600 hover:underline shrink-0">
                    View QR
                  </Link>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-lg text-navy-900">Active & Upcoming Campaigns</h2>
            <Link to="/schemes" className="text-xs font-semibold text-teal-600 hover:underline">
              Explore Schemes &rarr;
            </Link>
          </div>
          <div className="space-y-3">
            {active_campaigns.map((c) => (
              <Link
                key={c.id}
                to={`/schemes/${c.id}`}
                className="block p-4 rounded-xl border border-slate-200 hover:border-teal-300 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <StatusPill status={c.status} />
                  {c.end_date && <span className="text-xs text-slate-500">Ends: {c.end_date}</span>}
                </div>
                <p className="font-bold text-sm text-navy-900 mt-2">{c.name}</p>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2">{c.short_description}</p>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
