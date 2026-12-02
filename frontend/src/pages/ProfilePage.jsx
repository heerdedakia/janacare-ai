import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Heart, Shield, UserCircle } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BENGALURU_LOCALITY_COORDS } from '../hooks/useGeolocation';
import { Card, LoadingSkeleton, SpinnerButton } from '../components/ui/CommonUI';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    locality: user?.locality || 'Jayanagar',
    preferred_language: user?.preferred_language || 'en',
    age: user?.age || '',
    gender: user?.gender || '',
  });
  const [saving, setSaving] = useState(false);
  const [dashData, setDashData] = useState(null);
  const [loadingDash, setLoadingDash] = useState(true);

  useEffect(() => {
    api
      .get('/dashboard/citizen')
      .then(setDashData)
      .finally(() => setLoadingDash(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile(form);
      showToast('Profile preferences updated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  // Build unified healthcare calendar timeline
  const calendarEvents = [];
  if (dashData) {
    (dashData.upcoming_appointments || []).forEach((a) => {
      calendarEvents.push({
        date: a.appointment_date,
        type: 'Appointment',
        title: `${a.hospital_name} (${a.department_name})`,
        detail: `${a.appointment_time} • Token ${a.token_number}`,
        color: 'bg-teal-50 border-teal-200 text-teal-800',
      });
    });
    (dashData.reminders || []).forEach((r) => {
      calendarEvents.push({
        date: r.reminder_date,
        type: 'Reminder',
        title: r.title,
        detail: `${r.reminder_time}${r.scheme_name ? ` • ${r.scheme_name}` : ''}`,
        color: 'bg-amber-50 border-amber-200 text-amber-800',
      });
    });
    (dashData.saved_schemes || [])
      .filter((s) => s.end_date)
      .forEach((s) => {
        calendarEvents.push({
          date: s.end_date,
          type: 'Scheme Deadline',
          title: s.name,
          detail: `Registration closes (${s.status})`,
          color: 'bg-rose-50 border-rose-200 text-rose-800',
        });
      });
  }
  calendarEvents.sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-extrabold text-3xl text-navy-900">Personal Healthcare Profile</h1>
        <p className="text-sm text-slate-600 mt-1">
          Manage your account preferences, favourite hospitals, and personal healthcare calendar.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <UserCircle className="w-7 h-7" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-navy-900">{user?.full_name}</h2>
              <p className="text-xs text-slate-500">{user?.email} &bull; Role: {user?.role}</p>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bengaluru Locality</label>
                <select
                  value={form.locality}
                  onChange={(e) => setForm({ ...form, locality: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {Object.keys(BENGALURU_LOCALITY_COORDS).map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Language</label>
                <select
                  value={form.preferred_language}
                  onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="en">English</option>
                  <option value="kn">Kannada</option>
                  <option value="hi">Hindi</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Age</label>
                <input
                  type="number"
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Gender</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="">Select</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <SpinnerButton
              loading={saving}
              type="submit"
              className="w-full py-3 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800"
            >
              Save Profile Changes
            </SpinnerButton>
          </form>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
            <Shield className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
            <span>Your personal data is kept private and only minimal details are stored for appointment booking and reminders.</span>
          </div>
        </Card>

        <div className="lg:col-span-7 space-y-6">
          {/* Healthcare Calendar */}
          <Card className="p-6 space-y-4">
            <h2 className="font-display font-bold text-lg text-navy-900 flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-teal-600" /> Personal Healthcare Calendar
            </h2>
            {loadingDash ? (
              <LoadingSkeleton rows={2} />
            ) : calendarEvents.length === 0 ? (
              <p className="text-sm text-slate-500">No scheduled appointments, campaign deadlines, or reminders yet.</p>
            ) : (
              <div className="space-y-2.5">
                {calendarEvents.map((ev, idx) => (
                  <div key={idx} className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${ev.color}`}>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider">{ev.type}</span>
                      <p className="font-bold text-sm">{ev.title}</p>
                      <p className="text-xs opacity-90">{ev.detail}</p>
                    </div>
                    <span className="text-xs font-extrabold shrink-0 bg-white/80 px-2.5 py-1 rounded-lg">
                      {ev.date}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Favourite Hospitals */}
          <Card className="p-6 space-y-4">
            <h2 className="font-display font-bold text-lg text-navy-900 flex items-center gap-2">
              <Heart className="w-5 h-5 text-rose-500" /> Favourite Hospitals
            </h2>
            {loadingDash ? (
              <LoadingSkeleton rows={1} />
            ) : (dashData?.favourite_hospitals || []).length === 0 ? (
              <p className="text-sm text-slate-500">No favourite hospitals saved yet. Star any hospital on its detail page.</p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {dashData.favourite_hospitals.map((h) => (
                  <Link
                    key={h.id}
                    to={`/hospitals/${h.id}`}
                    className="p-4 rounded-xl border border-slate-200 hover:border-teal-300 transition"
                  >
                    <p className="font-bold text-sm text-navy-900">{h.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{h.category} &bull; {h.locality}</p>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
