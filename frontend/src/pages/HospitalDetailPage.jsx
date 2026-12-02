import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck,
  Clock,
  ExternalLink,
  Heart,
  MapPin,
  Phone,
  Pill,
  ShieldAlert,
  Star,
  Stethoscope,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useGeolocation } from '../hooks/useGeolocation';
import HospitalMap from '../components/maps/HospitalMap';
import { Card, DemoNoticeBanner, ErrorState, LoadingSkeleton, SpinnerButton } from '../components/ui/CommonUI';

export default function HospitalDetailPage() {
  const { id } = useParams();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const { location } = useGeolocation();

  const [hospital, setHospital] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/hospitals/${id}?lat=${location.lat}&lng=${location.lng}`);
      setHospital(res.hospital);
    } catch (err) {
      setError(err.message || 'Hospital not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id, location.lat, location.lng]);

  const handleToggleFav = async () => {
    if (!isAuthenticated) {
      showToast('Please sign in to save favourite hospitals.', 'info');
      return;
    }
    try {
      const res = await api.post(`/hospitals/${id}/favourite`, {});
      setHospital((prev) => ({ ...prev, is_favourite: res.is_favourite }));
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      showToast('Please sign in to submit feedback.', 'info');
      return;
    }
    setSubmittingReview(true);
    try {
      await api.post(`/hospitals/${id}/reviews`, { rating: Number(rating), comment });
      showToast('Feedback submitted! Thank you.', 'success');
      setComment('');
      loadDetail();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) return <div className="max-w-6xl mx-auto p-6"><LoadingSkeleton rows={4} /></div>;
  if (error || !hospital) return <div className="max-w-6xl mx-auto p-6"><ErrorState message={error} onRetry={loadDetail} /></div>;

  const directionsUrl = `https://www.openstreetmap.org/directions?from=${location.lat},${location.lng}&to=${hospital.latitude},${hospital.longitude}`;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link to="/hospitals" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-navy-900">
        <ArrowLeft className="w-4 h-4" /> Back to Hospital Finder
      </Link>

      {/* Header Card */}
      <div className="bg-gradient-to-br from-navy-900 to-navy-800 rounded-3xl p-6 sm:p-8 text-white shadow-card">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-teal-500/20 border border-teal-400/30 text-teal-200 text-xs font-semibold">
                {hospital.category}
              </span>
              {hospital.emergency_services && (
                <span className="px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/30 text-rose-200 text-xs font-semibold flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" /> 24x7 Emergency
                </span>
              )}
              <span className="px-3 py-1 rounded-full bg-white/10 text-slate-200 text-xs font-semibold">
                {hospital.distance_km} km from {location.label}
              </span>
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl">{hospital.name}</h1>
            <p className="text-sm text-slate-300 max-w-2xl">{hospital.description}</p>
            <div className="flex flex-wrap gap-4 pt-2 text-xs sm:text-sm text-slate-200">
              <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4 text-teal-400" /> {hospital.address}</span>
              <span className="flex items-center gap-1.5"><Phone className="w-4 h-4 text-teal-400" /> {hospital.phone}</span>
            </div>
          </div>

          <div className="flex flex-wrap lg:flex-col gap-2.5 shrink-0">
            <Link
              to={`/book?hospitalId=${hospital.id}`}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-white font-semibold text-sm transition"
            >
              <CalendarCheck className="w-4 h-4" /> Book OPD Slot (Demo)
            </Link>
            <div className="flex gap-2">
              <a
                href={directionsUrl}
                target="_blank"
                rel="noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
              >
                Directions <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={handleToggleFav}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold transition ${
                  hospital.is_favourite ? 'bg-rose-500 text-white' : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${hospital.is_favourite ? 'fill-white' : ''}`} />
                {hospital.is_favourite ? 'Saved' : 'Favourite'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <DemoNoticeBanner text={hospital.availability_note || 'Hospital identity is verified from public records; slot availability and waiting-time predictions are demonstration data.'} />

      {/* Info Grid */}
      <div className="grid md:grid-cols-3 gap-5">
        <Card className="p-5 space-y-2">
          <div className="flex items-center gap-2 text-teal-700 font-bold text-sm">
            <Clock className="w-4 h-4" /> Operating Hours
          </div>
          <p className="text-sm text-slate-700">{hospital.operating_hours}</p>
        </Card>
        <Card className="p-5 space-y-2">
          <div className="flex items-center gap-2 text-teal-700 font-bold text-sm">
            <Pill className="w-4 h-4" /> Pharmacy Information
          </div>
          <p className="text-sm text-slate-700">{hospital.pharmacy_info}</p>
        </Card>
        <Card className="p-5 space-y-2">
          <div className="flex items-center gap-2 text-teal-700 font-bold text-sm">
            <Phone className="w-4 h-4" /> Contact & Helpdesk
          </div>
          <p className="text-sm text-slate-700">Phone: {hospital.phone}</p>
          {hospital.email && <p className="text-xs text-slate-500">Email: {hospital.email}</p>}
        </Card>
      </div>

      {/* Departments & ML Wait Predictions */}
      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h2 className="font-display font-bold text-xl text-navy-900 flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-teal-600" /> Medical Departments & ML Wait Predictions
          </h2>
          <span className="text-xs text-slate-500">Demonstration prediction based on sample OPD volume</span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(hospital.departments || []).map((dept) => (
            <div key={dept.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-sm text-navy-900">{dept.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">Head: {dept.head_doctor}</p>
                <div className="mt-3 space-y-1 text-xs">
                  <p className="text-amber-800 font-semibold">
                    {dept.estimated_wait?.display_text} (Demo)
                  </p>
                  <p className="text-emerald-700 font-medium">{dept.open_demo_slots} demo OPD slots open</p>
                </div>
              </div>
              <Link
                to={`/book?hospitalId=${hospital.id}&departmentId=${dept.id}`}
                className="mt-3 inline-block text-center py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-navy-900 hover:border-teal-400 hover:text-teal-700 transition"
              >
                Book {dept.name} &rarr;
              </Link>
            </div>
          ))}
        </div>
      </Card>

      {/* Facilities & Map */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="font-display font-bold text-lg text-navy-900 mb-4">Available Diagnostic & Support Facilities</h2>
          <div className="divide-y divide-slate-100">
            {(hospital.facilities || []).map((fac) => (
              <div key={fac.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-navy-900">{fac.name}</p>
                  <p className="text-xs text-slate-500">{fac.category}</p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold">
                  {fac.cost_info}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="font-display font-bold text-lg text-navy-900">Hospital Location Map</h2>
          <HospitalMap
            hospitals={[hospital]}
            userLocation={location}
            selectedHospitalId={hospital.id}
            height="300px"
          />
        </Card>
      </div>

      {/* Citizen Feedback & Reviews */}
      <Card className="p-6 space-y-5">
        <h2 className="font-display font-bold text-lg text-navy-900">Citizen Feedback</h2>
        <form onSubmit={handleSubmitReview} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-slate-700">Your Rating:</label>
            <select
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm font-semibold"
            >
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>
                  {r} Star{r > 1 ? 's' : ''}
                </option>
              ))}
            </select>
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
            placeholder="Share your experience with OPD guidance, cleanliness, or Arogya Mitra desk..."
            className="w-full p-3 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-teal-500"
            required
          />
          <SpinnerButton
            loading={submittingReview}
            type="submit"
            className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800"
          >
            Submit Feedback
          </SpinnerButton>
        </form>

        <div className="space-y-3">
          {(hospital.reviews || []).map((rev) => (
            <div key={rev.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50/50">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-navy-900">{rev.reviewer_name}</p>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {rev.rating}/5
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-1">{rev.comment}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
