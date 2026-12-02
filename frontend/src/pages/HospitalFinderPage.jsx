import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Clock,
  LocateFixed,
  MapPin,
  Phone,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { api } from '../services/api';
import { BENGALURU_LOCALITY_COORDS, useGeolocation } from '../hooks/useGeolocation';
import HospitalMap from '../components/maps/HospitalMap';
import { DemoNoticeBanner, EmptyState, ErrorState, LoadingSkeleton } from '../components/ui/CommonUI';

const DEPARTMENTS = [
  '',
  'General Medicine',
  'Ophthalmology',
  'Dermatology',
  'Orthopaedics',
  'Gynaecology',
  'Paediatrics',
  'Cardiology',
  'Oncology & Cancer Screening',
];

const FACILITIES = ['', 'Blood Tests', 'X-ray', 'Ultrasound', 'ECG', 'Dialysis Unit', 'Child Immunisation Clinic'];

export default function HospitalFinderPage() {
  const [searchParams] = useSearchParams();
  const { location, detecting, error: geoError, detectLocation, setManualLocality } = useGeolocation();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [department, setDepartment] = useState(searchParams.get('department') || '');
  const [facility, setFacility] = useState('');
  const [category, setCategory] = useState('');
  const [sortBy, setSortBy] = useState('nearest');
  const [availableOnly, setAvailableOnly] = useState(false);

  const [hospitals, setHospitals] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const locParam = searchParams.get('locality');
    if (locParam && BENGALURU_LOCALITY_COORDS[locParam]) {
      setManualLocality(locParam);
    }
  }, [searchParams, setManualLocality]);

  const fetchHospitals = async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        search,
        department,
        facility,
        category,
        sort_by: sortBy,
        available_only: String(availableOnly),
        lat: String(location.lat),
        lng: String(location.lng),
      });
      const res = await api.get(`/hospitals?${qs.toString()}`);
      setHospitals(res.hospitals || []);
    } catch (err) {
      setError(err.message || 'Could not load hospitals.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHospitals();
  }, [department, facility, category, sortBy, availableOnly, location.lat, location.lng]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchHospitals();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-teal-600">Bengaluru Public Healthcare Map</span>
          <h1 className="font-display font-extrabold text-3xl text-navy-900 mt-1">
            Smart Government Hospital Finder
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Search verified Bengaluru government hospitals by medical department, diagnostic service, and distance.
          </p>
        </div>

        {/* Location Controls */}
        <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-soft">
          <MapPin className="w-4 h-4 text-teal-600 ml-2" />
          <select
            value={location.source === 'gps' ? 'GPS Current Location' : location.label}
            onChange={(e) => setManualLocality(e.target.value)}
            className="text-sm font-semibold text-navy-900 bg-transparent focus:outline-none pr-2"
            aria-label="Manual Bengaluru locality fallback"
          >
            {location.source === 'gps' && <option value="GPS Current Location">GPS Current Location</option>}
            {Object.keys(BENGALURU_LOCALITY_COORDS).map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={detectLocation}
            disabled={detecting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 text-teal-700 text-xs font-semibold hover:bg-teal-100 transition"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            {detecting ? 'Detecting...' : 'Use My Location'}
          </button>
        </div>
      </div>

      {geoError && <DemoNoticeBanner text={geoError} variant="amber" />}

      <DemoNoticeBanner text="Public hospital identities, addresses, and map coordinates reflect verified Bengaluru institutions. Appointment slot availability and waiting-time estimates are clearly labelled demonstration records." />

      {/* Search & Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-soft p-4 space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hospital name, treatment, department (e.g. Ophthalmology, Blood Tests, Jayanagar)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-500"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition"
          >
            Search Hospitals
          </button>
        </form>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 items-center pt-1">
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-slate-50 focus:outline-none focus:border-teal-500"
          >
            <option value="">All Departments</option>
            {DEPARTMENTS.filter(Boolean).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={facility}
            onChange={(e) => setFacility(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-slate-50 focus:outline-none focus:border-teal-500"
          >
            <option value="">All Facilities</option>
            {FACILITIES.filter(Boolean).map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-slate-50 focus:outline-none focus:border-teal-500"
          >
            <option value="">All Categories</option>
            <option value="General">General Hospital</option>
            <option value="Specialty">Specialty Hospital</option>
            <option value="Tertiary">Tertiary / Teaching</option>
            <option value="Taluk">Taluk Hospital</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-slate-50 focus:outline-none focus:border-teal-500"
          >
            <option value="nearest">Sort: Nearest First</option>
            <option value="wait_time">Sort: Shortest Wait (Demo)</option>
            <option value="slots">Sort: Most Demo Slots</option>
            <option value="name">Sort: Name A-Z</option>
          </select>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
              className="rounded text-teal-600 focus:ring-teal-500"
            />
            <SlidersHorizontal className="w-3.5 h-3.5 text-teal-600" />
            Demo Slots Open
          </label>
        </div>
      </div>

      {/* Split Map & List Layout */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 lg:sticky lg:top-20">
          <HospitalMap
            hospitals={hospitals}
            userLocation={location}
            selectedHospitalId={selectedId}
            onSelectHospital={(id) => setSelectedId(id)}
            height="540px"
          />
          <p className="text-xs text-slate-500 mt-2">
            Showing {hospitals.length} government hospitals relative to <strong>{location.label}</strong>. Click any pin for quick info.
          </p>
        </div>

        <div className="lg:col-span-6 space-y-4">
          {loading ? (
            <LoadingSkeleton rows={4} />
          ) : error ? (
            <ErrorState message={error} onRetry={fetchHospitals} />
          ) : hospitals.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No matching hospitals found"
              description="Try clearing one of your department/facility filters or searching another Bengaluru locality."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setDepartment('');
                    setFacility('');
                    setCategory('');
                    setAvailableOnly(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold"
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            hospitals.map((h) => (
              <div
                key={h.id}
                onClick={() => setSelectedId(h.id)}
                className={`bg-white rounded-2xl border p-5 shadow-soft cursor-pointer transition ${
                  selectedId === h.id ? 'border-teal-500 ring-2 ring-teal-500/20' : 'border-slate-200 hover:border-teal-300'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-full">
                      {h.category}
                    </span>
                    <h2 className="font-display font-bold text-lg text-navy-900 mt-1.5">{h.name}</h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-sky-50 text-sky-800 text-xs font-bold shrink-0">
                    {h.distance_km} km
                  </span>
                </div>

                <p className="text-xs text-slate-600 mt-1.5 flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  {h.address}
                </p>

                <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-slate-600">
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-slate-400" /> {h.phone}
                  </span>
                  <span className="flex items-center gap-1 text-amber-700 font-medium">
                    <Clock className="w-3.5 h-3.5" /> Est. wait: {h.estimated_wait?.estimated_minutes} min (demo)
                  </span>
                  <span className="text-emerald-700 font-semibold">
                    {h.open_demo_slots} demo slots open
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  {(h.departments || []).slice(0, 5).map((d) => (
                    <span key={d.id} className="px-2 py-0.5 rounded-md bg-slate-100 text-[11px] font-medium text-slate-700">
                      {d.name}
                    </span>
                  ))}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <Link
                    to={`/hospitals/${h.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="text-sm font-semibold text-navy-900 hover:text-teal-600"
                  >
                    View Full Details &rarr;
                  </Link>
                  <Link
                    to={`/book?hospitalId=${h.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="px-3.5 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 transition"
                  >
                    Book Demo Appointment
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
