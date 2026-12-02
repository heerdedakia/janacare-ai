import React, { useEffect, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Card, ErrorState, LoadingSkeleton, Modal, SpinnerButton, StatusPill } from '../components/ui/CommonUI';

export default function AdminAppointmentsPage() {
  const { showToast } = useToast();
  const [appointments, setAppointments] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [filterHospital, setFilterHospital] = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [slotModal, setSlotModal] = useState(false);
  const [slotHospitalId, setSlotHospitalId] = useState('');
  const [slotDepts, setSlotDepts] = useState([]);
  const [slotDeptId, setSlotDeptId] = useState('');
  const [slotDate, setSlotDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [slotTime, setSlotTime] = useState('04:15 PM');
  const [savingSlot, setSavingSlot] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (filterHospital) qs.set('hospital_id', filterHospital);
      if (filterDept) qs.set('department', filterDept);
      if (filterStatus) qs.set('status', filterStatus);
      const [aRes, hRes] = await Promise.all([
        api.get(`/admin/appointments?${qs.toString()}`),
        api.get('/hospitals'),
      ]);
      setAppointments(aRes.appointments || []);
      const hList = hRes.hospitals || [];
      setHospitals(hList);
      if (!slotHospitalId && hList.length > 0) {
        setSlotHospitalId(String(hList[0].id));
        setSlotDepts(hList[0].departments || []);
        if ((hList[0].departments || []).length > 0) setSlotDeptId(String(hList[0].departments[0].id));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterHospital, filterStatus]);

  const handleStatusChange = async (apptId, newStatus) => {
    try {
      await api.put(`/admin/appointments/${apptId}/status`, { status: newStatus });
      showToast(`Status updated to ${newStatus}`, 'success');
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateSlot = async (e) => {
    e.preventDefault();
    setSavingSlot(true);
    try {
      await api.post('/admin/slots', {
        action: 'create',
        hospital_id: Number(slotHospitalId),
        department_id: Number(slotDeptId),
        slot_date: slotDate,
        slot_time: slotTime,
      });
      showToast('OPD appointment slot added!', 'success');
      setSlotModal(false);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingSlot(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-navy-900">Appointment & Slot Management</h1>
          <p className="text-sm text-slate-600 mt-1">Filter citizen prototype appointments, update statuses, and open new OPD slots.</p>
        </div>
        <button
          type="button"
          onClick={() => setSlotModal(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700"
        >
          <CalendarPlus className="w-4 h-4" /> Add OPD Slot
        </button>
      </div>

      <Card className="p-4 grid sm:grid-cols-4 gap-3">
        <select
          value={filterHospital}
          onChange={(e) => setFilterHospital(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50"
        >
          <option value="">All Hospitals</option>
          {hospitals.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={filterDept}
          onChange={(e) => setFilterDept(e.target.value)}
          placeholder="Filter department..."
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50"
        />
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50"
        >
          <option value="">All Statuses</option>
          <option value="Confirmed">Confirmed</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </select>
        <button
          type="button"
          onClick={loadData}
          className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold"
        >
          Apply Filters
        </button>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Token / ID</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Hospital & Dept</th>
                <th className="px-4 py-3">Schedule</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {appointments.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <span className="font-bold text-navy-900 block">{a.token_number}</span>
                    <span className="text-[11px] text-slate-500">{a.booking_id}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-navy-900 block">{a.patient_name}</span>
                    <span className="text-[11px] text-slate-500">{a.patient_phone}</span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="font-semibold block">{a.hospital_name}</span>
                    <span className="text-slate-500">{a.department_name}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {a.appointment_date} &bull; {a.appointment_time}
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill status={a.status} />
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={a.status}
                      onChange={(e) => handleStatusChange(a.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                    >
                      <option value="Confirmed">Confirmed</option>
                      <option value="Completed">Completed</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={slotModal} onClose={() => setSlotModal(false)} title="Add OPD Appointment Slot">
        <form onSubmit={handleCreateSlot} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Hospital</label>
            <select
              value={slotHospitalId}
              onChange={(e) => {
                const hid = e.target.value;
                setSlotHospitalId(hid);
                const found = hospitals.find((h) => String(h.id) === hid);
                const depts = found?.departments || [];
                setSlotDepts(depts);
                if (depts.length > 0) setSlotDeptId(String(depts[0].id));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {hospitals.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
            <select
              value={slotDeptId}
              onChange={(e) => setSlotDeptId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {slotDepts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={slotDate}
                onChange={(e) => setSlotDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Time Label</label>
              <input
                type="text"
                value={slotTime}
                onChange={(e) => setSlotTime(e.target.value)}
                placeholder="04:15 PM"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
          </div>
          <SpinnerButton
            loading={savingSlot}
            type="submit"
            className="w-full py-3 rounded-xl bg-teal-600 text-white text-sm font-semibold"
          >
            Create Slot
          </SpinnerButton>
        </form>
      </Modal>
    </div>
  );
}
