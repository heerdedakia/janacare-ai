import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useNavigate } from 'react-router-dom';

function createHospitalPinIcon(isSelected = false) {
  const bg = isSelected ? '#0B1F3A' : '#0D9488';
  const size = isSelected ? 36 : 30;
  return L.divIcon({
    className: 'janacare-marker',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${bg};border:3px solid #ffffff;box-shadow:0 4px 12px rgba(11,31,58,0.35);display:flex;align-items:center;justify-content:center;">
      <div style="width:10px;height:10px;border-radius:999px;background:#ffffff;transform:rotate(45deg);"></div>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
  });
}

function createUserPinIcon() {
  return L.divIcon({
    className: 'janacare-user-marker',
    html: `<div style="width:18px;height:18px;border-radius:999px;background:#2563EB;border:3px solid #ffffff;box-shadow:0 0 0 6px rgba(37,99,235,0.22);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

export default function HospitalMap({
  hospitals = [],
  userLocation = { lat: 12.9716, lng: 77.5946, label: 'Bengaluru' },
  selectedHospitalId = null,
  onSelectHospital,
  height = '480px',
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [userLocation.lat, userLocation.lng],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    // User location marker
    if (userLocation?.lat && userLocation?.lng) {
      L.marker([userLocation.lat, userLocation.lng], { icon: createUserPinIcon() })
        .bindPopup(`<div class="p-1 text-xs font-semibold text-slate-800">${userLocation.label || 'Your Location'}</div>`)
        .addTo(layer);
    }

    // Hospital markers
    const boundsPoints = [];
    if (userLocation?.lat && userLocation?.lng) {
      boundsPoints.push([userLocation.lat, userLocation.lng]);
    }

    hospitals.forEach((h) => {
      const hid = h.id || h.hospital_id;
      const isSelected = selectedHospitalId && hid === selectedHospitalId;
      const marker = L.marker([h.latitude, h.longitude], {
        icon: createHospitalPinIcon(isSelected),
      });

      const depts = (h.departments || [])
        .slice(0, 4)
        .map((d) => (typeof d === 'string' ? d : d.name))
        .join(', ');

      const popupEl = document.createElement('div');
      popupEl.className = 'min-w-[230px] max-w-[260px] p-1';
      popupEl.innerHTML = `
        <div style="font-weight:700;color:#0B1F3A;font-size:14px;margin-bottom:4px;">${h.name}</div>
        <div style="font-size:11px;font-weight:600;color:#0D9488;margin-bottom:6px;">
          ${h.distance_km != null ? `${h.distance_km} km away` : h.locality} &bull; ${h.category || 'Govt Hospital'}
        </div>
        <div style="font-size:12px;color:#475569;margin-bottom:6px;line-height:1.4;">${h.address}</div>
        <div style="font-size:11px;color:#334155;background:#F1F5F9;padding:6px 8px;border-radius:8px;margin-bottom:8px;">
          <strong>Departments:</strong> ${depts || 'Multi-specialty'}
        </div>
        <button type="button" data-hosp-id="${hid}" style="width:100%;background:#0D9488;color:#fff;border:none;padding:7px 10px;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;">
          View Details
        </button>
      `;

      const btn = popupEl.querySelector('button[data-hosp-id]');
      if (btn) {
        btn.addEventListener('click', () => {
          navigate(`/hospitals/${hid}`);
        });
      }

      marker.bindPopup(popupEl);
      marker.on('click', () => {
        if (onSelectHospital) onSelectHospital(hid);
      });

      marker.addTo(layer);
      boundsPoints.push([h.latitude, h.longitude]);

      if (isSelected) {
        map.setView([h.latitude, h.longitude], 14, { animate: true });
        marker.openPopup();
      }
    });

    if (!selectedHospitalId && boundsPoints.length > 1) {
      map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 13 });
    } else if (!selectedHospitalId && userLocation?.lat) {
      map.setView([userLocation.lat, userLocation.lng], 12);
    }
  }, [hospitals, userLocation, selectedHospitalId, navigate, onSelectHospital]);

  return (
    <div
      ref={mapContainerRef}
      style={{ height }}
      className="w-full rounded-2xl overflow-hidden border border-slate-200 shadow-soft bg-slate-100"
    />
  );
}
