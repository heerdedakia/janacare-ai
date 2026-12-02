import React, { useEffect, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Card, ErrorState, LoadingSkeleton, Modal, SpinnerButton } from '../components/ui/CommonUI';

const EMPTY_FORM = {
  name: '',
  category: 'General Hospital',
  address: '',
  locality: 'Jayanagar',
  latitude: '12.9300',
  longitude: '77.5900',
  phone: '',
  operating_hours: 'OPD: 9:00 AM - 4:30 PM | Emergency: 24x7',
  emergency_services: true,
  pharmacy_info: 'In-house Govt Dispensary (Demo)',
  description: '',
  departments: 'General Medicine, Ophthalmology, Paediatrics',
  facilities: 'Blood Tests, X-ray',
};

export default function AdminHospitalsPage() {
  const { showToast } = useToast();
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadHospitals = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/hospitals');
      setHospitals(res.hospitals || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHospitals();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (h) => {
    setEditingId(h.id);
    setForm({
      name: h.name,
      category: h.category,
      address: h.address,
      locality: h.locality,
      latitude: String(h.latitude),
      longitude: String(h.longitude),
      phone: h.phone,
      operating_hours: h.operating_hours,
      emergency_services: Boolean(h.emergency_services),
      pharmacy_info: h.pharmacy_info || '',
      description: h.description || '',
      departments: (h.departments || []).map((d) => d.name).join(', '),
      facilities: (h.facilities || []).map((f) => f.name).join(', '),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        latitude: parseFloat(form.latitude),
        longitude: parseFloat(form.longitude),
        departments: form.departments.split(',').map((s) => s.trim()).filter(Boolean),
        facilities: form.facilities.split(',').map((s) => s.trim()).filter(Boolean),
      };
      if (editingId) {
        await api.put(`/admin/hospitals/${editingId}`, payload);
        showToast('Hospital updated successfully.', 'success');
      } else {
        await api.post('/admin/hospitals', payload);
        showToast('Hospital added successfully.', 'success');
      }
      setModalOpen(false);
      loadHospitals();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete hospital '${name}'?`)) return;
    try {
      await api.delete(`/admin/hospitals/${id}`);
      showToast('Hospital deleted.', 'info');
      loadHospitals();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadHospitals} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-navy-900">Hospital Management</h1>
          <p className="text-sm text-slate-600 mt-1">Add, edit, or remove government hospitals, departments, and facilities.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700"
        >
          <Plus className="w-4 h-4" /> Add Hospital
        </button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Hospital Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Locality</th>
                <th className="px-4 py-3">Departments</th>
                <th className="px-4 py-3">Open Demo Slots</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hospitals.map((h) => (
                <tr key={h.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-navy-900">{h.name}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{h.category}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{h.locality}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{(h.departments || []).length} depts</td>
                  <td className="px-4 py-3 text-xs font-semibold text-teal-700">{h.open_demo_slots}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => openEdit(h)}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                      title="Edit"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(h.id, h.name)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Hospital' : 'Add Government Hospital'} maxWidth="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Hospital Name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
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
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Locality</label>
              <input
                type="text"
                value={form.locality}
                onChange={(e) => setForm({ ...form, locality: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Operating Hours</label>
              <input
                type="text"
                value={form.operating_hours}
                onChange={(e) => setForm({ ...form, operating_hours: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Departments (comma separated)</label>
            <input
              type="text"
              value={form.departments}
              onChange={(e) => setForm({ ...form, departments: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Facilities (comma separated)</label>
            <input
              type="text"
              value={form.facilities}
              onChange={(e) => setForm({ ...form, facilities: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <SpinnerButton
            loading={saving}
            type="submit"
            className="w-full py-3 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800"
          >
            {editingId ? 'Save Hospital Changes' : 'Create Hospital'}
          </SpinnerButton>
        </form>
      </Modal>
    </div>
  );
}
