import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, DemoNoticeBanner, LoadingSkeleton, SpinnerButton } from '../components/ui/CommonUI';

export default function BookingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [hospitals, setHospitals] = useState([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState(searchParams.get('hospitalId') || '');
  const [hospitalDetail, setHospitalDetail] = useState(null);
  const [selectedDeptId, setSelectedDeptId] = useState(searchParams.get('departmentId') || '');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [slots, setSlots] = useState([]);
  const [selectedSlotId, setSelectedSlotId] = useState(null);

  const [patientName, setPatientName] = useState(user?.full_name || '');
  const [patientPhone, setPatientPhone] = useState(user?.phone || '');
  const [patientAge, setPatientAge] = useState(user?.age || '');
  const [reason, setReason] = useState('');

  const [loadingHospitals, setLoadingHospitals] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedAppt, setConfirmedAppt] = useState(null);

  useEffect(() => {
    api
      .get('/hospitals')
      .then((res) => {
        const list = res.hospitals || [];
        setHospitals(list);
        if (!selectedHospitalId && list.length > 0) {
          setSelectedHospitalId(String(list[0].id));
        }
      })
      .finally(() => setLoadingHospitals(false));
  }, []);

  useEffect(() => {
    if (!selectedHospitalId) return;
    api.get(`/hospitals/${selectedHospitalId}`).then((res) => {
      const h = res.hospital;
      setHospitalDetail(h);
      const depts = h.departments || [];
      if (depts.length > 0) {
        const exists = depts.some((d) => String(d.id) === String(selectedDeptId));
        if (!exists) setSelectedDeptId(String(depts[0].id));
      }
    });
  }, [selectedHospitalId]);

  useEffect(() => {
    if (!selectedHospitalId || !selectedDeptId || !selectedDate) return;
    setLoadingSlots(true);
    setSelectedSlotId(null);
    api
      .get(`/appointments/slots?hospital_id=${selectedHospitalId}&department_id=${selectedDeptId}&date=${selectedDate}`)
      .then((res) => setSlots(res.slots || []))
      .finally(() => setLoadingSlots(false));
  }, [selectedHospitalId, selectedDeptId, selectedDate]);

  const deptDoctors = (hospitalDetail?.doctors || []).filter(
    (doc) => String(doc.department_id) === String(selectedDeptId)
  );

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!selectedSlotId) {
      showToast('Please select an available time slot.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/appointments', {
        slot_id: selectedSlotId,
        doctor_id: selectedDoctorId ? Number(selectedDoctorId) : null,
        patient_name: patientName,
        patient_phone: patientPhone,
        patient_age: patientAge,
        reason: reason || 'OPD Consultation',
      });
      setConfirmedAppt(res.appointment);
      showToast('Prototype appointment confirmed!', 'success');
    } catch (err) {
      showToast(err.message || 'Could not complete booking.', 'error');
      // Refresh slots in case of race condition
      api
        .get(`/appointments/slots?hospital_id=${selectedHospitalId}&department_id=${selectedDeptId}&date=${selectedDate}`)
        .then((res) => setSlots(res.slots || []));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingHospitals) return <LoadingSkeleton rows={4} />;

  // Confirmation Screen
  if (confirmedAppt) {
    return (
      <div className="max-w-2xl mx-auto py-6">
        <Card className="p-8 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div>
            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
              Prototype / Simulated Booking Confirmation
            </span>
            <h1 className="font-display font-extrabold text-2xl text-navy-900 mt-3">
              Appointment Confirmed!
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Keep your digital token and QR code ready for demonstration check-in.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-6 text-left">
            <div className="space-y-2 text-sm">
              <div>
                <span className="text-xs text-slate-500 block">Booking ID</span>
                <span className="font-bold text-navy-900">{confirmedAppt.booking_id}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Digital OPD Token</span>
                <span className="inline-block px-2.5 py-0.5 rounded bg-navy-900 text-white font-bold text-sm">
                  {confirmedAppt.token_number}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Hospital & Department</span>
                <span className="font-semibold text-navy-900">
                  {confirmedAppt.hospital_name} &bull; {confirmedAppt.department_name}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Date & Time</span>
                <span className="font-semibold text-teal-700">
                  {confirmedAppt.appointment_date} at {confirmedAppt.appointment_time}
                </span>
              </div>
            </div>

            <div className="bg-white p-3 rounded-2xl border border-slate-200 shrink-0">
              <QRCodeSVG value={confirmedAppt.qr_payload || confirmedAppt.booking_id} size={136} />
            </div>
          </div>

          <DemoNoticeBanner text="Note: This booking is stored in JanaCare AI's prototype database to demonstrate OPD slot scheduling and duplicate prevention. It is not connected to an official live government hospital HIS counter." />

          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/appointments"
              className="px-6 py-2.5 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800"
            >
              View My Appointments
            </Link>
            <button
              type="button"
              onClick={() => {
                setConfirmedAppt(null);
                setSelectedSlotId(null);
              }}
              className="px-6 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-navy-900 hover:bg-slate-50"
            >
              Book Another Slot
            </button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-teal-600">Prototype OPD Scheduling</span>
        <h1 className="font-display font-extrabold text-3xl text-navy-900 mt-1">Online Appointment Booking</h1>
        <p className="text-sm text-slate-600 mt-1">
          Select a Bengaluru government hospital, department, and available demonstration OPD time slot.
        </p>
      </div>

      <DemoNoticeBanner
        variant="amber"
        text="Functional Prototype Notice: Appointments booked here are simulated prototype reservations stored in JanaCare AI with double-booking prevention. They are not confirmed by live external government hospital HIS systems."
      />

      <form onSubmit={handleConfirmBooking} className="space-y-6">
        <Card className="p-6 space-y-5">
          <h2 className="font-display font-bold text-lg text-navy-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-teal-600" /> 1. Hospital, Department & Date
          </h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Government Hospital</label>
              <select
                value={selectedHospitalId}
                onChange={(e) => setSelectedHospitalId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-teal-500"
              >
                {hospitals.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.locality})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Department</label>
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-teal-500"
              >
                {(hospitalDetail?.departments || []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} (~{d.estimated_wait?.estimated_minutes}m demo wait)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Doctor (Demo Roster)</label>
              <select
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-teal-500"
              >
                <option value="">Any Available Duty Doctor</option>
                {deptDoctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Appointment Date</label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-500"
                  required
                />
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-navy-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-teal-600" /> 2. Select Available OPD Time Slot
          </h2>

          {loadingSlots ? (
            <LoadingSkeleton rows={1} />
          ) : slots.length === 0 ? (
            <p className="text-sm text-slate-500">No slots configured for this date. Please select another date.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {slots.map((slot) => {
                const isSelected = selectedSlotId === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={slot.is_booked}
                    onClick={() => setSelectedSlotId(slot.id)}
                    className={`py-3 px-3 rounded-xl border text-xs font-bold transition ${
                      slot.is_booked
                        ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed line-through'
                        : isSelected
                        ? 'bg-teal-600 border-teal-600 text-white shadow-sm'
                        : 'bg-white border-slate-200 text-navy-900 hover:border-teal-400'
                    }`}
                  >
                    {slot.slot_time}
                    <span className="block text-[10px] font-medium mt-0.5 opacity-80">
                      {slot.is_booked ? 'Booked' : 'Available'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-navy-900 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-teal-600" /> 3. Patient Details
          </h2>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Patient Full Name</label>
              <input
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Contact Phone</label>
              <input
                type="tel"
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                placeholder="+91-9845000000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Age (Optional)</label>
              <input
                type="number"
                min="0"
                max="120"
                value={patientAge}
                onChange={(e) => setPatientAge(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Visit Reason / Symptoms Summary (Optional)</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Routine eye vision checkup, follow-up consultation..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-500"
            />
          </div>

          <SpinnerButton
            loading={submitting}
            type="submit"
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 text-white font-semibold text-sm shadow-soft hover:opacity-95"
          >
            <Stethoscope className="w-4 h-4" /> Confirm Prototype OPD Appointment
          </SpinnerButton>
        </Card>
      </form>
    </div>
  );
}
