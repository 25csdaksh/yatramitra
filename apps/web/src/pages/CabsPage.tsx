import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Briefcase, Car, Search, ShieldCheck, Users } from 'lucide-react';
import { CAB_TRIP_TYPES, CAB_VEHICLE_TYPES, formatDuration, formatINR } from '@yatra-mitra/shared';
import { apiRequest } from '../lib/api';
import { BookingCheckoutModal, type CheckoutPayload } from '../components/booking/BookingCheckoutModal';
import { Badge, Button, Card, DemoBadge, Input, Select, Skeleton } from '../components/ui/Primitives';

interface CabItem {
  _id: string;
  vehicleType: string;
  modelName: string;
  seats: number;
  luggageBags: number;
  isAC: boolean;
  fuelType: string;
  features: string[];
  driverDemoName: string;
  driverDemoRating: number;
  driverDemoPhoneMasked: string;
  estimate: {
    distanceKm: number;
    estimatedDurationMinutes: number;
    baseFarePaise: number;
    distanceFarePaise: number;
    driverAllowancePaise: number;
    taxesPaise: number;
    totalEstimatedPaise: number;
  };
}

export default function CabsPage() {
  const [sp] = useSearchParams();
  const [tripType, setTripType] = useState(sp.get('tripType') ?? 'outstation_one_way');
  const [pickupCity, setPickupCity] = useState(sp.get('pickupCity') ?? 'Ahmedabad');
  const [dropCity, setDropCity] = useState(sp.get('dropCity') ?? 'Udaipur');
  const [pickupDate, setPickupDate] = useState(sp.get('pickupDate') ?? new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  const [pickupTime, setPickupTime] = useState(sp.get('pickupTime') ?? '09:00');
  const [distanceKm, setDistanceKm] = useState(260);
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [checkout, setCheckout] = useState<CheckoutPayload | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['cabs', tripType, pickupCity, distanceKm, vehicleFilter],
    queryFn: () =>
      apiRequest<CabItem[]>('/cabs', {
        query: {
          tripType,
          pickupCity: pickupCity || undefined,
          distanceKm,
          vehicleType: vehicleFilter || undefined,
        },
      }),
  });

  return (
    <div className="ym-container py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-forest flex items-center gap-2.5">
            <Car className="h-7 w-7 text-gold-dark" /> Cabs & Transfers
          </h1>
          <p className="text-sm text-ink-muted">Transparent base fare, per-km estimate, driver allowance & GST breakdown.</p>
        </div>
        <DemoBadge label="Demo Cab Fleet" />
      </div>

      <Card className="p-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-12 items-end">
        <div className="lg:col-span-2">
          <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Trip Type</label>
          <Select value={tripType} onChange={(e) => setTripType(e.target.value)}>
            {CAB_TRIP_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
          </Select>
        </div>
        <div className="lg:col-span-2">
          <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Pickup City</label>
          <Input value={pickupCity} onChange={(e) => setPickupCity(e.target.value)} />
        </div>
        <div className="lg:col-span-2">
          <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Drop Location</label>
          <Input value={dropCity} onChange={(e) => setDropCity(e.target.value)} />
        </div>
        <div className="lg:col-span-2">
          <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Pickup Date</label>
          <Input type="date" value={pickupDate} onChange={(e) => setPickupDate(e.target.value)} />
        </div>
        <div className="lg:col-span-1">
          <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Time</label>
          <Input type="time" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} />
        </div>
        <div className="lg:col-span-1">
          <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Est. km</label>
          <Input type="number" min={10} max={2000} value={distanceKm} onChange={(e) => setDistanceKm(Math.max(10, Number(e.target.value) || 45))} />
        </div>
        <div className="lg:col-span-2">
          <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Category</label>
          <Select value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value)}>
            <option value="">All Cabs</option>
            {CAB_VEHICLE_TYPES.map((v) => <option key={v} value={v}>{v.toUpperCase()}</option>)}
          </Select>
        </div>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}</div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {(data?.data ?? []).map((cab) => (
            <Card key={cab._id} className="p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge tone="cream" className="uppercase">{cab.vehicleType} · {cab.fuelType}</Badge>
                    <h3 className="font-heading text-xl font-bold text-forest mt-1.5">{cab.modelName}</h3>
                  </div>
                  <div className="text-right">
                    <p className="font-heading text-2xl font-bold text-forest">{formatINR(cab.estimate.totalEstimatedPaise)}</p>
                    <p className="text-[11px] text-ink-muted">est. incl. GST</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {cab.seats} Seats</span>
                  <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {cab.luggageBags} Bags</span>
                  <span>~{cab.estimate.distanceKm} km · {formatDuration(cab.estimate.estimatedDurationMinutes)}</span>
                </div>

                <div className="rounded-xl bg-muted/60 p-3 text-xs space-y-1">
                  <div className="flex justify-between"><span>Base fare</span><span>{formatINR(cab.estimate.baseFarePaise)}</span></div>
                  <div className="flex justify-between"><span>Distance ({cab.estimate.distanceKm} km)</span><span>{formatINR(cab.estimate.distanceFarePaise)}</span></div>
                  {cab.estimate.driverAllowancePaise > 0 && (
                    <div className="flex justify-between"><span>Driver allowance</span><span>{formatINR(cab.estimate.driverAllowancePaise)}</span></div>
                  )}
                  <div className="flex justify-between"><span>GST (5%)</span><span>{formatINR(cab.estimate.taxesPaise)}</span></div>
                </div>

                <p className="text-xs text-ink-muted flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-forest" /> Driver (demo): <strong>{cab.driverDemoName}</strong> · ★ {cab.driverDemoRating} · {cab.driverDemoPhoneMasked}
                </p>
              </div>

              <Button
                variant="accent"
                className="w-full"
                onClick={() =>
                  setCheckout({
                    bookingType: 'cab',
                    itemId: cab._id,
                    title: `${cab.vehicleType.toUpperCase()} — ${cab.modelName}`,
                    subtitle: `${pickupCity} → ${dropCity} at ${pickupTime} (${cab.estimate.distanceKm} km)`,
                    travelDate: pickupDate,
                    pickupLocation: pickupCity,
                    dropLocation: dropCity,
                    estimatedDistanceKm: distanceKm,
                    tripType: tripType === 'outstation_round_trip' ? 'round_trip' : 'one_way',
                    defaultPassengerCount: 1,
                    estimatedBasePaise:
                      cab.estimate.baseFarePaise + cab.estimate.distanceFarePaise + cab.estimate.driverAllowancePaise,
                    estimatedTaxesPaise: cab.estimate.taxesPaise,
                  })
                }
              >
                <Search className="h-4 w-4" /> Reserve Cab
              </Button>
            </Card>
          ))}
        </div>
      )}

      <BookingCheckoutModal open={Boolean(checkout)} onClose={() => setCheckout(null)} payload={checkout} />
    </div>
  );
}
