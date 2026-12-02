import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { api } from '../services/api';
import { Card, ErrorState, LoadingSkeleton } from '../components/ui/CommonUI';

export default function AdminAnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/analytics');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Metric', 'Value'],
      ...Object.entries(data.summary || {}).map(([k, v]) => [k, String(v)]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'janacare-analytics-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadAnalytics} />;

  const {
    summary = {},
    most_searched_services = [],
    most_viewed_schemes = [],
    scheme_reminder_stats = [],
  } = data || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-navy-900">Analytics & Reports</h1>
          <p className="text-sm text-slate-600 mt-1">
            Real-time database insights into service search demand, scheme views, cancellations, and reminder adoption.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800"
        >
          <Download className="w-4 h-4" /> Export Summary CSV
        </button>
      </div>

      <div className="grid sm:grid-cols-4 gap-4">
        <Card className="p-5">
          <span className="text-xs font-semibold text-slate-500">Cancellation Rate</span>
          <p className="font-display font-extrabold text-2xl text-rose-600 mt-1">{summary.cancellation_rate_pct}%</p>
          <span className="text-xs text-slate-500">{summary.cancelled_appointments} cancelled total</span>
        </Card>
        <Card className="p-5">
          <span className="text-xs font-semibold text-slate-500">Completed Visits</span>
          <p className="font-display font-extrabold text-2xl text-emerald-600 mt-1">{summary.completed_appointments}</p>
        </Card>
        <Card className="p-5">
          <span className="text-xs font-semibold text-slate-500">Total Saved Schemes</span>
          <p className="font-display font-extrabold text-2xl text-teal-600 mt-1">{summary.total_saved_schemes}</p>
        </Card>
        <Card className="p-5">
          <span className="text-xs font-semibold text-slate-500">Active Scheme Reminders</span>
          <p className="font-display font-extrabold text-2xl text-amber-600 mt-1">{summary.active_reminders}</p>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="font-display font-bold text-lg text-navy-900 mb-4">Most Searched Medical Services</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={most_searched_services} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis dataKey="service" type="category" width={130} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="searches" fill="#0D9488" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-display font-bold text-lg text-navy-900 mb-4">Scheme Saves & Reminder Engagement</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scheme_reminder_stats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="scheme" tick={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="saves" fill="#0B1F3A" name="Saves" radius={[6, 6, 0, 0]} />
                <Bar dataKey="reminders" fill="#10B981" name="Reminders" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <h2 className="font-display font-bold text-lg text-navy-900 mb-4">Most Viewed Healthcare Schemes</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Scheme</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Page Views</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {most_viewed_schemes.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-semibold text-navy-900">{s.name}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{s.category}</td>
                  <td className="px-4 py-3 text-xs">{s.status}</td>
                  <td className="px-4 py-3 text-right font-bold text-teal-700">{s.view_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
