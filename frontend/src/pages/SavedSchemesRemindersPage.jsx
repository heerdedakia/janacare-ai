import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellPlus, BookmarkCheck, Edit3, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  Card,
  DemoNoticeBanner,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  SpinnerButton,
  StatusPill,
} from '../components/ui/CommonUI';

export default function SavedSchemesRemindersPage() {
  const { showToast } = useToast();
  const [savedSchemes, setSavedSchemes] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    scheme_id: '',
    title: '',
    reminder_date: new Date().toISOString().slice(0, 10),
    reminder_time: '09:00',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [sRes, rRes, nRes] = await Promise.all([
        api.get('/schemes/saved'),
        api.get('/reminders'),
        api.get('/notifications'),
      ]);
      setSavedSchemes(sRes.schemes || []);
      setReminders(rRes.reminders || []);
      setNotifications(nRes.notifications || []);
    } catch (err) {
      setError(err.message || 'Failed to load saved schemes and reminders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openCreateModal = (schemeId = '') => {
    setEditingId(null);
    setForm({
      scheme_id: schemeId,
      title: '',
      reminder_date: new Date().toISOString().slice(0, 10),
      reminder_time: '09:00',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (rem) => {
    setEditingId(rem.id);
    setForm({
      scheme_id: rem.scheme_id || '',
      title: rem.title,
      reminder_date: rem.reminder_date,
      reminder_time: rem.reminder_time || '09:00',
      notes: rem.notes || '',
    });
    setModalOpen(true);
  };

  const handleSaveReminder = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        scheme_id: form.scheme_id ? Number(form.scheme_id) : null,
      };
      if (editingId) {
        await api.put(`/reminders/${editingId}`, payload);
        showToast('Reminder updated.', 'success');
      } else {
        await api.post('/reminders', payload);
        showToast('Reminder scheduled!', 'success');
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteReminder = async (id) => {
    try {
      await api.delete(`/reminders/${id}`);
      showToast('Reminder deleted.', 'info');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUnsave = async (schemeId) => {
    try {
      const res = await api.post(`/schemes/${schemeId}/save`, {});
      showToast(res.message, 'info');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const requestBrowserNotif = async () => {
    if (!('Notification' in window)) {
      showToast('Browser notifications are not supported on this device.', 'warning');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification('JanaCare AI Reminders Enabled', {
        body: 'In-app and active-session browser alerts are enabled for your saved healthcare schemes.',
      });
      showToast('Browser notification permission granted for active sessions.', 'success');
    } else {
      showToast('Browser notification permission was not granted. In-app alerts remain active.', 'info');
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadAll} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-navy-900">Saved Schemes & Reminders</h1>
          <p className="text-sm text-slate-600 mt-1">Track deadlines, customize reminders, and review scheme alerts.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={requestBrowserNotif}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-navy-900 hover:bg-slate-50"
          >
            <Bell className="w-4 h-4 text-teal-600" /> Enable Browser Alerts
          </button>
          <button
            type="button"
            onClick={() => openCreateModal('')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
          >
            <BellPlus className="w-4 h-4" /> New Reminder
          </button>
        </div>
      </div>

      <DemoNoticeBanner text="Notifications are delivered in-app whenever you access JanaCare AI. Optional browser alerts work while the browser tab/session is active." />

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Saved Schemes */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-navy-900 flex items-center gap-2">
              <BookmarkCheck className="w-5 h-5 text-teal-600" /> Saved Healthcare Schemes ({savedSchemes.length})
            </h2>
            <Link to="/schemes" className="text-xs font-semibold text-teal-600 hover:underline">
              Browse All
            </Link>
          </div>
          {savedSchemes.length === 0 ? (
            <EmptyState
              title="No saved schemes yet"
              description="Save any government scheme or health campaign to track deadlines and set reminders."
            />
          ) : (
            <div className="space-y-3">
              {savedSchemes.map((s) => (
                <div key={s.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <StatusPill status={s.status} />
                    <button
                      type="button"
                      onClick={() => handleUnsave(s.id)}
                      className="text-xs text-slate-400 hover:text-rose-600 font-semibold"
                    >
                      Remove
                    </button>
                  </div>
                  <Link to={`/schemes/${s.id}`} className="block font-bold text-sm text-navy-900 hover:text-teal-700">
                    {s.name}
                  </Link>
                  {s.end_date && <p className="text-xs text-slate-500">Campaign dates: {s.start_date} to {s.end_date}</p>}
                  <button
                    type="button"
                    onClick={() => openCreateModal(String(s.id))}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:underline"
                  >
                    <BellPlus className="w-3.5 h-3.5" /> Add Reminder for this scheme
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Reminders */}
        <Card className="p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-navy-900 flex items-center gap-2">
            <Bell className="w-5 h-5 text-amber-500" /> Custom Reminders ({reminders.length})
          </h2>
          {reminders.length === 0 ? (
            <EmptyState
              title="No reminders scheduled"
              description="Click 'New Reminder' to schedule a personalized healthcare reminder."
            />
          ) : (
            <div className="space-y-3">
              {reminders.map((r) => (
                <div key={r.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm text-navy-900">{r.title}</p>
                    <p className="text-xs font-semibold text-teal-700 mt-0.5">
                      {r.reminder_date} at {r.reminder_time}
                    </p>
                    {r.scheme_name && <p className="text-xs text-slate-500 mt-1">Scheme: {r.scheme_name}</p>}
                    {r.notes && <p className="text-xs text-slate-600 mt-1">{r.notes}</p>}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(r)}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-navy-900"
                      title="Edit"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteReminder(r.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Notification History */}
      <Card className="p-6 space-y-3">
        <h2 className="font-display font-bold text-lg text-navy-900">Notification History</h2>
        <div className="divide-y divide-slate-100">
          {notifications.slice(0, 12).map((n) => (
            <div key={n.id} className="py-3 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-navy-900">{n.title}</p>
                <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
              </div>
              <span className="text-[11px] text-slate-400 shrink-0">{n.created_at?.slice(0, 10)}</span>
            </div>
          ))}
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Reminder' : 'Create Reminder'}>
        <form onSubmit={handleSaveReminder} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Linked Scheme (Optional)</label>
            <select
              value={form.scheme_id}
              onChange={(e) => setForm({ ...form, scheme_id: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="">General Healthcare Reminder</option>
              {savedSchemes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Visit Jayanagar GH for Blood Test"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={form.reminder_date}
                onChange={(e) => setForm({ ...form, reminder_date: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Time</label>
              <input
                type="time"
                value={form.reminder_time}
                onChange={(e) => setForm({ ...form, reminder_time: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <SpinnerButton
            loading={saving}
            type="submit"
            className="w-full py-3 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700"
          >
            {editingId ? 'Save Changes' : 'Create Reminder'}
          </SpinnerButton>
        </form>
      </Modal>
    </div>
  );
}
