import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BellPlus,
  Bookmark,
  BookmarkCheck,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Card,
  DemoNoticeBanner,
  ErrorState,
  LoadingSkeleton,
  Modal,
  SpinnerButton,
  StatusPill,
} from '../components/ui/CommonUI';

export default function SchemeDetailPage() {
  const { id } = useParams();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [scheme, setScheme] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [reminderModal, setReminderModal] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const [remDate, setRemDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [remTime, setRemTime] = useState('09:00');
  const [remNotes, setRemNotes] = useState('');
  const [savingRem, setSavingRem] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/schemes/${id}`);
      setScheme(res.scheme);
      setRemTitle(`Reminder: ${res.scheme.name}`);
    } catch (err) {
      setError(err.message || 'Scheme not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const handleSaveScheme = async () => {
    if (!isAuthenticated) {
      showToast('Please sign in to save schemes.', 'info');
      return;
    }
    try {
      const res = await api.post(`/schemes/${id}/save`, {});
      setScheme((prev) => ({ ...prev, is_saved: res.is_saved }));
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateReminder = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      showToast('Please sign in to schedule reminders.', 'info');
      return;
    }
    setSavingRem(true);
    try {
      await api.post('/reminders', {
        scheme_id: Number(id),
        title: remTitle,
        reminder_date: remDate,
        reminder_time: remTime,
        notes: remNotes,
      });
      showToast('Personalised reminder created! Check your dashboard or reminders page.', 'success');
      setReminderModal(false);
      loadDetail();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingRem(false);
    }
  };

  if (loading) return <div className="max-w-5xl mx-auto p-6"><LoadingSkeleton rows={4} /></div>;
  if (error || !scheme) return <div className="max-w-5xl mx-auto p-6"><ErrorState message={error} onRetry={loadDetail} /></div>;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link to="/schemes" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-navy-900">
        <ArrowLeft className="w-4 h-4" /> Back to Healthcare Schemes
      </Link>

      <div className="bg-gradient-to-br from-navy-900 to-teal-900 rounded-3xl p-6 sm:p-8 text-white shadow-card">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={scheme.status} />
              <span className="px-3 py-0.5 rounded-full bg-white/10 text-teal-200 text-xs font-semibold">
                {scheme.category}
              </span>
              {scheme.is_sample_data && (
                <span className="px-3 py-0.5 rounded-full bg-amber-500/20 border border-amber-300/40 text-amber-200 text-xs font-semibold">
                  Sample Campaign Data
                </span>
              )}
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl">{scheme.name}</h1>
            <p className="text-sm text-slate-200 max-w-2xl">{scheme.short_description}</p>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleSaveScheme}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold transition ${
                scheme.is_saved
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white text-navy-900 hover:bg-slate-100'
              }`}
            >
              {scheme.is_saved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              {scheme.is_saved ? 'Saved' : 'Save Scheme'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) {
                  showToast('Please sign in to set a reminder.', 'info');
                  return;
                }
                setReminderModal(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-white text-sm font-semibold transition"
            >
              <BellPlus className="w-4 h-4" /> Set Reminder
            </button>
          </div>
        </div>
      </div>

      {scheme.is_sample_data && (
        <DemoNoticeBanner
          variant="amber"
          text="This entry is clearly marked as Sample Campaign Data to demonstrate campaign status labels, launch dates, and automated reminder notifications."
        />
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="p-6 space-y-3">
          <h2 className="font-display font-bold text-lg text-navy-900">About the Scheme</h2>
          <p className="text-sm text-slate-700 leading-relaxed">{scheme.about}</p>
          <div className="pt-2 text-xs text-slate-500 flex items-center gap-1.5">
            <ExternalLink className="w-3.5 h-3.5 text-teal-600" />
            <span>
              <strong>Official Source:</strong> {scheme.official_source}
            </span>
          </div>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="font-display font-bold text-lg text-navy-900">Who Can Apply & Benefits</h2>
          <p className="text-sm text-slate-700">
            <strong>Eligibility:</strong> {scheme.eligibility}
          </p>
          <p className="text-sm text-slate-700">
            <strong>Benefits:</strong> {scheme.benefits}
          </p>
          <p className="text-sm font-semibold text-emerald-700">Cost: {scheme.cost_info}</p>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="font-display font-bold text-lg text-navy-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-teal-600" /> Required Documents
          </h2>
          <ul className="space-y-2">
            {(scheme.required_documents || []).map((doc) => (
              <li key={doc} className="flex items-center gap-2 text-sm text-slate-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                {doc}
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="font-display font-bold text-lg text-navy-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-teal-600" /> Important Dates & How to Apply
          </h2>
          <p className="text-sm text-slate-700">
            <strong>Schedule:</strong>{' '}
            {scheme.is_ongoing
              ? 'Ongoing Permanent Government Scheme (No Expiry)'
              : `${scheme.start_date || 'N/A'} to ${scheme.end_date || 'Ongoing'}`}
          </p>
          <p className="text-sm text-slate-700 leading-relaxed">
            <strong>Registration Procedure:</strong> {scheme.registration_procedure}
          </p>
        </Card>
      </div>

      <Card className="p-6 space-y-3">
        <h2 className="font-display font-bold text-lg text-navy-900 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-teal-600" /> Participating Government Hospitals
        </h2>
        <div className="flex flex-wrap gap-2">
          {(scheme.participating_hospitals || []).map((hosp) => (
            <span
              key={hosp}
              className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-navy-900"
            >
              {hosp}
            </span>
          ))}
        </div>
      </Card>

      <Modal open={reminderModal} onClose={() => setReminderModal(false)} title="Set Personalised Scheme Reminder">
        <form onSubmit={handleCreateReminder} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Reminder Title</label>
            <input
              type="text"
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reminder Date</label>
              <input
                type="date"
                value={remDate}
                onChange={(e) => setRemDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Time</label>
              <input
                type="time"
                value={remTime}
                onChange={(e) => setRemTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes (Documents, Hospital Counter)</label>
            <textarea
              rows={2}
              value={remNotes}
              onChange={(e) => setRemNotes(e.target.value)}
              placeholder="Carry Aadhaar and Ration Card..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <SpinnerButton
            loading={savingRem}
            type="submit"
            className="w-full py-3 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700"
          >
            Save Reminder
          </SpinnerButton>
        </form>
      </Modal>
    </div>
  );
}
