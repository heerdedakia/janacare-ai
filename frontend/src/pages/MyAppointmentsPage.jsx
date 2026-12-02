import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { CalendarCheck, CalendarClock, QrCode, XCircle } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  Card,
  DemoNoticeBanner,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  StatusPill,
} from '../components/ui/CommonUI';

export default function MyAppointmentsPage() {
  const { showToast } = useToast();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [qrModalAppt, setQrModalAppt] = useState(null);

  const loadAppointments = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/appointments/my');
      setAppointments(res.appointments || []);
    } catch (err) {
      setError(err.message || 'Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAppointments();
  }, []);

  const handleCancel = async (apptId) => {
    try {
      await api.post(`/appointments/${apptId}/cancel`, {});
      showToast('Appointment cancelled and slot released.', 'info');
      loadAppointments();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = appointments.filter((a) => a.status === 'Confirmed' && a.appointment_date >= today);
  const history = appointments.filter((a) => a.status !== 'Confirmed' || a.appointment_date < today);

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error) return <ErrorState message={error} onRetry={loadAppointments} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-navy-900">My Appointments</h1>
          <p className="text-sm text-slate-600 mt-1">Manage your OPD tokens, QR passes, and visit history.</p>
        </div>
        <Link
          to="/book"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 transition"
        >
          <CalendarCheck className="w-4 h-4" /> Book New Slot
        </Link>
      </div>

      <DemoNoticeBanner text="All bookings listed here are JanaCare AI prototype bookings (simulated OPD workflow)." />

      {appointments.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No appointments booked yet"
          description="Find a nearby government hospital and book a prototype OPD appointment slot."
          action={
            <Link to="/book" className="px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold">
              Book Appointment
            </Link>
          }
        />
      ) : (
        <div className="space-y-8">
          <div className="space-y-3">
            <h2 className="font-display font-bold text-lg text-navy-900">Upcoming Appointments ({upcoming.length})</h2>
            {upcoming.length === 0 ? (
              <p className="text-sm text-slate-500">No upcoming appointments.</p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {upcoming.map((a) => (
                  <Card key={a.id} className="p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded bg-navy-900 text-white text-xs font-bold">
                          {a.token_number}
                        </span>
                        <StatusPill status={a.status} />
                      </div>
                      <h3 className="font-display font-bold text-lg text-navy-900 mt-2">{a.hospital_name}</h3>
                      <p className="text-xs font-semibold text-teal-700">
                        {a.department_name} {a.doctor_name ? `• ${a.doctor_name}` : ''}
                      </p>
                      <p className="text-sm text-slate-700 mt-2 font-medium">
                        {a.appointment_date} at {a.appointment_time}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Booking ID: {a.booking_id} &bull; Patient: {a.patient_name}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setQrModalAppt(a)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-50 text-teal-700 text-xs font-semibold hover:bg-teal-100"
                      >
                        <QrCode className="w-4 h-4" /> View QR Token
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancel(a.id)}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-semibold"
                      >
                        <XCircle className="w-4 h-4" /> Cancel
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {history.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display font-bold text-lg text-navy-900">Appointment History ({history.length})</h2>
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
                      <tr>
                        <th className="px-4 py-3">Booking ID</th>
                        <th className="px-4 py-3">Hospital</th>
                        <th className="px-4 py-3">Department</th>
                        <th className="px-4 py-3">Date & Time</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {history.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-semibold text-navy-900">{a.booking_id}</td>
                          <td className="px-4 py-3">{a.hospital_name}</td>
                          <td className="px-4 py-3">{a.department_name}</td>
                          <td className="px-4 py-3 text-slate-600">
                            {a.appointment_date} {a.appointment_time}
                          </td>
                          <td className="px-4 py-3">
                            <StatusPill status={a.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      <Modal open={Boolean(qrModalAppt)} onClose={() => setQrModalAppt(null)} title="Digital OPD Token">
        {qrModalAppt && (
          <div className="text-center space-y-4">
            <div className="inline-block p-4 bg-white rounded-2xl border border-slate-200 shadow-soft">
              <QRCodeSVG value={qrModalAppt.qr_payload || qrModalAppt.booking_id} size={180} />
            </div>
            <div>
              <span className="px-3 py-1 rounded-lg bg-navy-900 text-white font-bold text-sm">
                {qrModalAppt.token_number}
              </span>
              <h3 className="font-bold text-lg text-navy-900 mt-2">{qrModalAppt.hospital_name}</h3>
              <p className="text-sm text-slate-600">
                {qrModalAppt.department_name} &bull; {qrModalAppt.appointment_date} at {qrModalAppt.appointment_time}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Booking ID: {qrModalAppt.booking_id} &bull; Simulated Prototype Token
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
