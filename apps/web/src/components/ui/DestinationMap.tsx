import { useEffect, useRef } from 'react';
import L from 'leaflet';

export function DestinationMap({
  lat,
  lng,
  label,
  className = 'h-72 w-full rounded-2xl overflow-hidden border border-border',
}: {
  lat: number;
  lng: number;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const map = L.map(ref.current, { scrollWheelZoom: false }).setView([lat, lng], 11);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const marker = L.circleMarker([lat, lng], {
      radius: 9,
      fillColor: '#123B2A',
      color: '#D99B39',
      weight: 3,
      opacity: 1,
      fillOpacity: 0.92,
    }).addTo(map);

    marker.bindPopup(`<strong>${label}</strong>`).openPopup();

    return () => {
      map.remove();
    };
  }, [lat, lng, label]);

  return <div ref={ref} className={className} aria-label={`Interactive map showing ${label}`} />;
}
