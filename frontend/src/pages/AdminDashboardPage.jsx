import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  AreaChart,
  Area,
} from 'recharts';
import {
  BarChart3,
  Bell,
  Building2,
  CalendarCheck,
  FileHeart,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import { Card, ErrorState, LoadingSkeleton } from '../components/ui/CommonUI';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/analytics');
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load admin analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const { summary = {}, department_demand = [], daily_trends = [], most_searched_services = [] } = data || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-600">
            <ShieldCheck className="w-4 h-4" /> Healthcare Operations Portal
          </span>
          <h1 className="font-display font-extrabold text-3xl text-navy-900 mt-1">Administrator Dashboard</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/hospitals" className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-navy-900 hover:bg-slate-50">
            Manage Hospitals
          </Link>
          <Link to="/admin/appointments" className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-navy-900 hover:bg-slate-50">
            Manage Appointments
          </Link>
          <Link to="/admin/schemes" className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800">
            Manage Schemes
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Registered Users', val: summary.total_users, icon: Users, color: 'text-sky-600' },
          { label: 'Hospitals Listed', val: summary.total_hospitals, icon: Building2, color: 'text-teal-600' },
          { label: 'Total Appointments', val: summary.total_appointments, icon: CalendarCheck, color: 'text-emerald-600' },
          { label: 'Upcoming Bookings', val: summary.upcoming_appointments, icon: BarChart3, color: 'text-indigo-600' },
          { label: 'Active Reminders', val: summary.active_reminders, icon: Bell, color: 'text-amber-600' },
        ].map((k) => (
          <Card key={k.label} className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{k.label}</span>
              <k.icon className={`w-5 h-5 ${k.color}`} />
            </div>
            <p className="font-display font-extrabold text-2xl text-navy-900 mt-2">{k.val ?? 0}</p>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="font-display font-bold text-lg text-navy-900 mb-4">Daily Appointment Trends</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily_trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="confirmed" stroke="#0D9488" fill="#CCFBF1" name="Confirmed/Completed" />
                <Area type="monotone" dataKey="cancelled" stroke="#E11D48" fill="#FFE4E6" name="Cancelled" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-display font-bold text-lg text-navy-900 mb-4">Department-wise Patient Demand</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={department_demand}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="department" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="bookings" fill="#0B1F3A" radius={[6, 6, 0, 0]} name="Bookings" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-bold text-lg text-navy-900">Most Searched Medical Services</h2>
          <Link to="/admin/analytics" className="text-xs font-semibold text-teal-600 hover:underline">
            Full Analytics & Reports &rarr;
          </Link>
        </div>
        <div className="grid sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {most_searched_services.map((s) => (
            <div key={s.service} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="text-xs font-bold text-navy-900">{s.service}</span>
              <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 text-xs font-bold">{s.searches}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
