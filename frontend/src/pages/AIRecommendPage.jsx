import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Brain, CalendarCheck, Clock, MapPin, Search, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { useGeolocation } from '../hooks/useGeolocation';
import { Card, DemoNoticeBanner, ErrorState, LoadingSkeleton, SpinnerButton } from '../components/ui/CommonUI';

const SAMPLE_QUERIES = [
  'I need an eye checkup near Jayanagar',
  'Where can I get free blood tests near Malleswaram?',
  'Heart specialist cardiology checkup near Koramangala',
  'Maternal care and pregnancy scan near KR Market',
  'Cervical cancer screening near Dairy Circle',
];

export default function AIRecommendPage() {
  const [searchParams] = useSearchParams();
  const { location } = useGeolocation();

  const [query, setQuery] = useState(searchParams.get('q') || 'I need an eye checkup near Jayanagar');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runRecommendation = async (customQuery) => {
    const qText = (customQuery ?? query).trim();
    if (!qText) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/hospitals/recommend', {
        query: qText,
        lat: location.lat,
        lng: location.lng,
        limit: 6,
      });
      setResult(res);
    } catch (err) {
      setError(err.message || 'Recommendation engine error.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runRecommendation(query);
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    runRecommendation(query);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="space-y-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-600">
          <Brain className="w-4 h-4" /> Scikit-learn NLP & Multi-Factor Ranking
        </span>
        <h1 className="font-display font-extrabold text-3xl text-navy-900">
          AI-Powered Hospital Recommendation
        </h1>
        <p className="text-sm text-slate-600">
          Enter your medical need and area in natural language (English, Kannada, or Hindi). Our engine extracts service intent, resolves Bengaluru coordinates, ranks hospitals, and predicts waiting time.
        </p>
      </div>

      <Card className="p-5 space-y-4">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. I need an eye checkup near Jayanagar..."
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-500"
              required
            />
          </div>
          <SpinnerButton
            loading={loading}
            type="submit"
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 text-white font-semibold text-sm shadow-soft"
          >
            <Sparkles className="w-4 h-4" /> Analyze & Recommend
          </SpinnerButton>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-500">Try queries:</span>
          {SAMPLE_QUERIES.map((sq) => (
            <button
              key={sq}
              type="button"
              onClick={() => {
                setQuery(sq);
                runRecommendation(sq);
              }}
              className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-slate-700 transition font-medium"
            >
              {sq}
            </button>
          ))}
        </div>
      </Card>

      {loading && <LoadingSkeleton rows={3} />}
      {error && <ErrorState message={error} onRetry={() => runRecommendation(query)} />}

      {!loading && result && (
        <div className="space-y-6">
          {/* NLP Extraction Breakdown */}
          <div className="bg-gradient-to-r from-navy-900 to-navy-800 rounded-2xl p-5 text-white grid sm:grid-cols-4 gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-teal-300 font-bold">Required Service</p>
              <p className="text-base font-bold mt-1">{result.nlp_analysis?.required_service}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-teal-300 font-bold">Detected Location</p>
              <p className="text-base font-bold mt-1">{result.nlp_analysis?.reference_location}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-teal-300 font-bold">Facility Preference</p>
              <p className="text-base font-bold mt-1">{result.nlp_analysis?.facility_preference}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-teal-300 font-bold">Detected Intent</p>
              <p className="text-base font-bold mt-1 capitalize">{result.nlp_analysis?.intent?.replace('_', ' ')}</p>
            </div>
          </div>

          <DemoNoticeBanner text="Demonstration prediction based on sample OPD data. Actual waiting times and live hospital counter availability may vary." />

          {/* Ranked Results */}
          <div className="space-y-4">
            <h2 className="font-display font-bold text-xl text-navy-900">Recommended for You</h2>
            {(result.recommendations || []).map((rec, index) => (
              <Card key={rec.hospital_id} className="p-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-navy-900 text-white text-xs font-bold">
                        #{index + 1} Match &bull; Score {rec.recommendation_score}/100
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-xs font-semibold">
                        {rec.matched_service}
                      </span>
                      <span className="text-xs font-semibold text-slate-600 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-teal-600" /> {rec.distance_km} km
                      </span>
                    </div>

                    <h3 className="font-display font-bold text-xl text-navy-900">{rec.name}</h3>
                    <p className="text-xs text-slate-500">{rec.address}</p>

                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-sm text-emerald-950">
                      <strong>Why recommended:</strong> {rec.explanation}
                    </div>

                    <div className="flex flex-wrap gap-4 pt-1 text-xs">
                      <span className="font-semibold text-amber-800 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        Estimated waiting time: {rec.estimated_wait_minutes} minutes (demo prediction)
                      </span>
                      <span className="font-semibold text-teal-700">{rec.appointment_availability}</span>
                    </div>
                  </div>

                  <div className="flex sm:flex-row lg:flex-col gap-2.5 shrink-0">
                    <Link
                      to={`/book?hospitalId=${rec.hospital_id}`}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 transition"
                    >
                      <CalendarCheck className="w-4 h-4" /> Book OPD Slot
                    </Link>
                    <Link
                      to={`/hospitals/${rec.hospital_id}`}
                      className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl border border-slate-200 text-navy-900 text-xs font-semibold hover:bg-slate-50 transition"
                    >
                      View Hospital
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
