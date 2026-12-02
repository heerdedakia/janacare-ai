import { useCallback, useState } from 'react';

export const BENGALURU_LOCALITY_COORDS = {
  'Bengaluru Center': { lat: 12.9716, lng: 77.5946 },
  Jayanagar: { lat: 12.925, lng: 77.5938 },
  Malleswaram: { lat: 13.0031, lng: 77.5643 },
  Shivajinagar: { lat: 12.9857, lng: 77.6057 },
  Indiranagar: { lat: 12.9784, lng: 77.6408 },
  Koramangala: { lat: 12.9352, lng: 77.6245 },
  'KR Market': { lat: 12.9635, lng: 77.5762 },
  'Dairy Circle': { lat: 12.9383, lng: 77.5985 },
  Yelahanka: { lat: 13.1007, lng: 77.5963 },
  'KR Puram': { lat: 13.0055, lng: 77.6955 },
  Whitefield: { lat: 12.9698, lng: 77.75 },
  'Electronic City': { lat: 12.8452, lng: 77.6602 },
  Hebbal: { lat: 13.0358, lng: 77.597 },
  Vijayanagar: { lat: 12.9719, lng: 77.533 },
  Banashankari: { lat: 12.9255, lng: 77.5468 },
};

export function useGeolocation() {
  const [location, setLocation] = useState({
    lat: 12.9716,
    lng: 77.5946,
    label: 'Bengaluru Center',
    source: 'default',
  });
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState('');

  const detectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. Please pick a Bengaluru locality manually.');
      return;
    }
    setDetecting(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          label: 'GPS Current Location',
          source: 'gps',
        });
        setDetecting(false);
      },
      () => {
        setError('Location permission denied or unavailable. Using manual Bengaluru locality fallback.');
        setDetecting(false);
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  }, []);

  const setManualLocality = useCallback((localityName) => {
    const coords = BENGALURU_LOCALITY_COORDS[localityName] || BENGALURU_LOCALITY_COORDS['Bengaluru Center'];
    setError('');
    setLocation({
      lat: coords.lat,
      lng: coords.lng,
      label: localityName,
      source: 'manual',
    });
  }, []);

  return { location, detecting, error, detectLocation, setManualLocality };
}
