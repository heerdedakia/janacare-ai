import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, FileHeart, Search } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, DemoNoticeBanner, EmptyState, ErrorState, LoadingSkeleton, StatusPill } from '../components/ui/CommonUI';

const CATEGORIES = [
  '',
  'Government Health Insurance Schemes',
  'Maternal Healthcare Schemes',
  'Child Vaccination Programmes',
  'Cancer Screening Programmes',
  'Cervical Cancer Screening Campaigns',
  'Free Surgery Programmes',
  'Diagnostic Assistance',
  'Free Medical Checkups',
  'Preventive Healthcare Campaigns',
];

const STATUSES = ['', 'Ongoing Scheme', 'Active', 'Upcoming', 'Registration Closing Soon', 'Expired'];

export default function SchemesPage() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [freeOnly, setFreeOnly] = useState(false);

  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchSchemes = async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        search,
        category,
        status,
        eligibility,
        free_only: String(freeOnly),
      });
      const res = await api.get(`/schemes?${qs.toString()}`);
      setSchemes(res.schemes || []);
    } catch (err) {
      setError(err.message || 'Could not load schemes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchemes();
  }, [category, status, freeOnly]);

  const handleToggleSave = async (schemeId) => {
    if (!isAuthenticated) {
      showToast('Sign in to save schemes and set deadline reminders.', 'info');
      return;
    }
    try {
      const res = await api.post(`/schemes/${schemeId}/save`, {});
      setSchemes((prev) => prev.map((s) => (s.id === schemeId ? { ...s, is_saved: res.is_saved } : s)));
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-teal-600">Karnataka & National Public Schemes</span>
        <h1 className="font-display font-extrabold text-3xl text-navy-900 mt-1">Government Healthcare Schemes</h1>
        <p className="text-sm text-slate-600 mt-1">
          Discover verified health insurance, maternal care, vaccination, and screening campaigns — save schemes and set custom reminders.
        </p>
      </div>

      <DemoNoticeBanner text="Permanent schemes (such as AB-ArK, JSY/JSSK, UIP, NPCDCS, RBSK) are marked 'Ongoing Scheme' using verified public guidelines. Entries labelled '[Sample Campaign]' are demonstration records with illustrative dates for testing reminders." />

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchSchemes();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search scheme name, benefit, or condition (e.g. Ayushman, Cancer, Maternal)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-500"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800"
          >
            Search
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-slate-50"
          >
            <option value="">All Categories</option>
            {CATEGORIES.filter(Boolean).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-slate-50"
          >
            <option value="">All Statuses</option>
            {STATUSES.filter(Boolean).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={eligibility}
            onChange={(e) => setEligibility(e.target.value)}
            onBlur={fetchSchemes}
            placeholder="Filter eligibility (e.g. BPL, Pregnant, Women)"
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:outline-none focus:border-teal-500"
          />

          <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={freeOnly}
              onChange={(e) => setFreeOnly(e.target.checked)}
              className="rounded text-teal-600"
            />
            Free Healthcare Services Only
          </label>
        </div>
      </Card>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchSchemes} />
      ) : schemes.length === 0 ? (
        <EmptyState
          icon={FileHeart}
          title="No schemes match these filters"
          description="Clear filters to browse all ongoing Karnataka & National government schemes."
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {schemes.map((s) => (
            <Card key={s.id} className="p-6 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <StatusPill status={s.status} />
                  <button
                    type="button"
                    onClick={() => handleToggleSave(s.id)}
                    className={`p-1.5 rounded-lg border transition ${
                      s.is_saved
                        ? 'bg-teal-50 border-teal-200 text-teal-700'
                        : 'border-slate-200 text-slate-400 hover:text-teal-600'
                    }`}
                    title={s.is_saved ? 'Saved Scheme' : 'Save Scheme'}
                  >
                    {s.is_saved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                  </button>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-teal-700 uppercase tracking-wider">{s.category}</span>
                  <h2 className="font-display font-bold text-lg text-navy-900 mt-1">{s.name}</h2>
                </div>

                <p className="text-sm text-slate-600 line-clamp-3">{s.short_description}</p>

                <div className="text-xs space-y-1.5 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <p>
                    <strong className="text-navy-900">Cost:</strong> <span className="text-emerald-700 font-semibold">{s.cost_info}</span>
                  </p>
                  <p className="line-clamp-2">
                    <strong className="text-navy-900">Eligibility:</strong> {s.eligibility}
                  </p>
                  {s.end_date && (
                    <p>
                      <strong className="text-navy-900">Dates:</strong> {s.start_date} to {s.end_date}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-500 truncate max-w-[160px]">{s.location}</span>
                <Link
                  to={`/schemes/${s.id}`}
                  className="px-3.5 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
                >
                  View Details &rarr;
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
