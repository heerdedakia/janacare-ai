import React, { useEffect, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Card, ErrorState, LoadingSkeleton, Modal, SpinnerButton, StatusPill } from '../components/ui/CommonUI';

const EMPTY_SCHEME = {
  name: '',
  category: 'Preventive Healthcare Campaigns',
  short_description: '',
  about: '',
  benefits: '',
  eligibility: '',
  start_date: new Date().toISOString().slice(0, 10),
  end_date: '',
  is_ongoing: false,
  status: 'Active',
  location: 'Bengaluru Govt Hospitals',
  cost_info: 'Free',
  official_source: 'Department of Health & Family Welfare, Karnataka',
  is_sample_data: true,
};

export default function AdminSchemesPage() {
  const { showToast } = useToast();
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_SCHEME);
  const [saving, setSaving] = useState(false);

  const loadSchemes = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/schemes');
      setSchemes(res.schemes || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchemes();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_SCHEME);
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditingId(s.id);
    setForm({
      name: s.name,
      category: s.category,
      short_description: s.short_description,
      about: s.about,
      benefits: s.benefits,
      eligibility: s.eligibility,
      start_date: s.start_date || '',
      end_date: s.end_date || '',
      is_ongoing: Boolean(s.is_ongoing),
      status: s.status,
      location: s.location,
      cost_info: s.cost_info,
      official_source: s.official_source,
      is_sample_data: Boolean(s.is_sample_data),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/admin/schemes/${editingId}`, form);
        showToast('Scheme updated! Citizens who saved this scheme have been notified if dates/status changed.', 'success');
      } else {
        await api.post('/admin/schemes', form);
        showToast('Scheme added successfully.', 'success');
      }
      setModalOpen(false);
      loadSchemes();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete scheme '${name}'?`)) return;
    try {
      await api.delete(`/admin/schemes/${id}`);
      showToast('Scheme deleted.', 'info');
      loadSchemes();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadSchemes} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-navy-900">Scheme Management</h1>
          <p className="text-sm text-slate-600 mt-1">
            Add or update schemes, official references, and dates. Updating dates automatically notifies citizens who saved the scheme.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700"
        >
          <Plus className="w-4 h-4" /> Add Scheme
        </button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Scheme Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Views</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {schemes.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-navy-900 max-w-xs">{s.name}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{s.category}</td>
                  <td className="px-4 py-3">
                    <StatusPill status={s.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {s.is_ongoing ? 'Ongoing' : `${s.start_date || '-'} to ${s.end_date || '-'}`}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-navy-900">{s.view_count}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button type="button" onClick={() => openEdit(s)} className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100">
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => handleDelete(s.id, s.name)} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Healthcare Scheme' : 'Add Healthcare Scheme'} maxWidth="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Scheme Name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="Ongoing Scheme">Ongoing Scheme</option>
                <option value="Active">Active</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Registration Closing Soon">Registration Closing Soon</option>
                <option value="Expired">Expired</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cost Information</label>
              <input
                type="text"
                value={form.cost_info}
                onChange={(e) => setForm({ ...form, cost_info: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End Date (if campaign)</label>
              <input
                type="date"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Short Description</label>
            <textarea
              rows={2}
              value={form.short_description}
              onChange={(e) => setForm({ ...form, short_description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Benefits</label>
              <textarea
                rows={2}
                value={form.benefits}
                onChange={(e) => setForm({ ...form, benefits: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Eligibility</label>
              <textarea
                rows={2}
                value={form.eligibility}
                onChange={(e) => setForm({ ...form, eligibility: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Official Source Reference</label>
            <input
              type="text"
              value={form.official_source}
              onChange={(e) => setForm({ ...form, official_source: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>

          <SpinnerButton
            loading={saving}
            type="submit"
            className="w-full py-3 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800"
          >
            {editingId ? 'Save & Notify Saved Citizens' : 'Create Scheme'}
          </SpinnerButton>
        </form>
      </Modal>
    </div>
  );
}
