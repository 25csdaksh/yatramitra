import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Briefcase, Clock, Plane, RefreshCw, Search } from 'lucide-react';
import { FLIGHT_CLASSES, INDIAN_AIRPORTS, formatDuration, formatINR } from '@yatra-mitra/shared';
import { apiRequest } from '../lib/api';
import { BookingCheckoutModal, type CheckoutPayload } from '../components/booking/BookingCheckoutModal';
import { Alert, Badge, Button, Card, DemoBadge, EmptyState, Input, Select, Skeleton } from '../components/ui/Primitives';

interface FareOption {
  code: string;
  name: string;
  cabinClass: string;
  pricePaise: number;
  taxesPaise: number;
  cabinBaggageKg: number;
  checkInBaggageKg: number;
  isRefundable: boolean;
  mealIncluded: boolean;
  seatsAvailable: number;
}

interface FlightItem {
  _id: string;
  flightNumber: string;
  airline: string;
  airlineCode: string;
  originCode: string;
  originCity: string;
  destinationCode: string;
  destinationCity: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  stops: number;
  stopCities: string[];
  fareOptions: FareOption[];
}

export default function FlightsPage() {
  const [sp, setSp] = useSearchParams();
  const [from, setFrom] = useState(sp.get('from') ?? '');
  const [to, setTo] = useState(sp.get('to') ?? '');
  const [tripType, setTripType] = useState<'one_way' | 'round_trip'>((sp.get('tripType') as 'one_way' | 'round_trip') || 'one_way');
  const [departureDate, setDepartureDate] = useState(sp.get('departureDate') ?? new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [returnDate, setReturnDate] = useState(sp.get('returnDate') ?? new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10));
  const [adults, setAdults] = useState(Number(sp.get('adults') ?? 1));
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);
  const [travelClass, setTravelClass] = useState(sp.get('travelClass') ?? 'economy');

  const [nonStopOnly, setNonStopOnly] = useState(false);
  const [airlineFilter, setAirlineFilter] = useState('');
  const [departureSlot, setDepartureSlot] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('');

  const [selectedFare, setSelectedFare] = useState<Record<string, string>>({});
  const [checkout, setCheckout] = useState<CheckoutPayload | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['flights', sp.toString(), nonStopOnly, airlineFilter, departureSlot, maxPrice, sort],
    queryFn: () =>
      apiRequest<FlightItem[]>('/flights', {
        query: {
          from: sp.get('from') ?? undefined,
          to: sp.get('to') ?? undefined,
          travelClass: sp.get('travelClass') ?? undefined,
          nonStopOnly: nonStopOnly || undefined,
          airline: airlineFilter || undefined,
          departureSlot: departureSlot || undefined,
          maxPrice: maxPrice || undefined,
          sort: sort || undefined,
          limit: 24,
        },
      }),
  });

  const runSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (from) next.set('from', from);
    if (to) next.set('to', to);
    next.set('tripType', tripType);
    next.set('departureDate', departureDate);
    if (tripType === 'round_trip') next.set('returnDate', returnDate);
    next.set('adults', String(adults));
    next.set('travelClass', travelClass);
    setSp(next);
  };

  return (
    <div className="ym-container py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-forest flex items-center gap-2.5">
            <Plane className="h-7 w-7 text-gold-dark" /> Flights
          </h1>
          <p className="text-sm text-ink-muted">Compare routes, baggage rules, and refundability in INR.</p>
        </div>
        <DemoBadge label="Demo Flight Inventory" />
      </div>

      {/* Search Bar */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {(['one_way', 'round_trip'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTripType(mode)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${tripType === mode ? 'bg-forest text-white' : 'bg-muted text-ink-muted'}`}
            >
              {mode === 'one_way' ? 'One-way' : 'Round Trip'}
            </button>
          ))}
        </div>

        <form onSubmit={runSearch} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12 items-end">
          <label className="lg:col-span-2 block">
            <span className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">From</span>
            <Input list="airports-list" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="DEL, AMD..." />
          </label>
          <label className="lg:col-span-2 block">
            <span className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">To</span>
            <Input list="airports-list" value={to} onChange={(e) => setTo(e.target.value)} placeholder="GOI, SXR..." />
          </label>
          <label className="lg:col-span-2 block">
            <span className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Departure</span>
            <Input type="date" value={departureDate} onChange={(e) => setDepartureDate(e.target.value)} />
          </label>
          {tripType === 'round_trip' && (
            <label className="lg:col-span-2 block">
              <span className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Return</span>
              <Input type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
            </label>
          )}
          <div className="lg:col-span-2">
            <span className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Travellers (A/C/I)</span>
            <div className="grid grid-cols-3 gap-1">
              <Input type="number" aria-label="Adults" min={1} max={9} title="Adults" value={adults} onChange={(e) => setAdults(Math.max(1, Number(e.target.value)))} />
              <Input type="number" aria-label="Children" min={0} max={9} title="Children" value={children} onChange={(e) => setChildren(Math.max(0, Number(e.target.value)))} />
              <Input type="number" aria-label="Infants" min={0} max={4} title="Infants" value={infants} onChange={(e) => setInfants(Math.max(0, Number(e.target.value)))} />
            </div>
          </div>
          <label className="lg:col-span-2 block">
            <span className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Class</span>
            <Select value={travelClass} onChange={(e) => setTravelClass(e.target.value)}>
              {FLIGHT_CLASSES.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
            </Select>
          </label>
          <div className={tripType === 'round_trip' ? 'lg:col-span-12 flex justify-end' : 'lg:col-span-2'}>
            <Button type="submit" variant="accent" className="w-full h-[42px] lg:w-auto px-6">
              <Search className="h-4 w-4" /> Search Flights
            </Button>
          </div>
        </form>
        <datalist id="airports-list">
          {INDIAN_AIRPORTS.map((a) => <option key={a.code} value={a.code}>{a.city} — {a.name}</option>)}
        </datalist>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Filters */}
        <Card className="lg:col-span-3 p-5 space-y-4 h-fit">
          <h3 className="font-heading font-semibold text-forest">Filters</h3>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={nonStopOnly} onChange={(e) => setNonStopOnly(e.target.checked)} className="accent-forest" />
            Non-stop flights only
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-muted block mb-1">Airline</span>
            <Select value={airlineFilter} onChange={(e) => setAirlineFilter(e.target.value)}>
              <option value="">All Airlines</option>
              <option value="IndiGo">IndiGo</option>
              <option value="Air India">Air India</option>
              <option value="Akasa Air">Akasa Air</option>
              <option value="Air India Express">Air India Express</option>
              <option value="SpiceJet">SpiceJet</option>
            </Select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-muted block mb-1">Departure Slot</span>
            <Select value={departureSlot} onChange={(e) => setDepartureSlot(e.target.value)}>
              <option value="">Any Time</option>
              <option value="early_morning">Early Morning (00–06)</option>
              <option value="morning">Morning (06–12)</option>
              <option value="afternoon">Afternoon (12–18)</option>
              <option value="evening">Evening (18–21)</option>
              <option value="night">Night (21–24)</option>
            </Select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-muted block mb-1">Max Base Fare (₹)</span>
            <Input type="number" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="e.g. 6000" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-muted block mb-1">Sort By</span>
            <Select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="">Lowest Price</option>
              <option value="duration">Shortest Duration</option>
              <option value="departure">Earliest Departure</option>
              <option value="price_desc">Highest Price</option>
            </Select>
          </label>
          <Button variant="ghost" size="sm" onClick={() => { setNonStopOnly(false); setAirlineFilter(''); setDepartureSlot(''); setMaxPrice(''); setSort(''); setSp({}); }}>
            <RefreshCw className="h-3.5 w-3.5" /> Reset All
          </Button>
        </Card>

        {/* Results */}
        <div className="lg:col-span-9 space-y-4">
          {error && <Alert tone="error">Could not load demo flight inventory.</Alert>}
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)
          ) : (data?.data ?? []).length === 0 ? (
            <EmptyState
              icon={<Plane className="h-6 w-6" />}
              title="No matching flights found"
              description="Try widening your filters or leaving origin/destination blank to browse all seeded demo routes."
              action={<Button onClick={() => { setFrom(''); setTo(''); setSp({}); }}>Show All Routes</Button>}
            />
          ) : (
            (data?.data ?? []).map((flight) => {
              const activeCode = selectedFare[flight._id] ?? flight.fareOptions[0]?.code;
              const fare = flight.fareOptions.find((f) => f.code === activeCode) ?? flight.fareOptions[0];
              const totalPax = Math.max(1, adults + children);
              const mult = tripType === 'round_trip' ? 2 : 1;

              return (
                <Card key={flight._id} className="p-5 space-y-4 hover:border-forest/40 transition">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="min-w-[140px]">
                      <p className="font-heading font-bold text-forest">{flight.airline}</p>
                      <p className="text-xs text-ink-muted">{flight.flightNumber}</p>
                    </div>

                    <div className="flex items-center gap-5">
                      <div className="text-center">
                        <p className="font-heading text-xl font-bold text-ink">{flight.departureTime}</p>
                        <p className="text-xs text-ink-muted font-medium">{flight.originCode} · {flight.originCity}</p>
                      </div>
                      <div className="text-center min-w-[96px]">
                        <p className="text-[11px] text-ink-muted flex items-center justify-center gap-1">
                          <Clock className="h-3 w-3" /> {formatDuration(flight.durationMinutes)}
                        </p>
                        <div className="h-px bg-border my-1" />
                        <p className="text-[11px] font-medium text-forest">
                          {flight.stops === 0 ? 'Non-stop' : `${flight.stops} stop (${flight.stopCities.join(', ')})`}
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="font-heading text-xl font-bold text-ink">{flight.arrivalTime}</p>
                        <p className="text-xs text-ink-muted font-medium">{flight.destinationCode} · {flight.destinationCity}</p>
                      </div>
                    </div>

                    <div className="text-right space-y-1">
                      <p className="font-heading text-2xl font-bold text-forest">
                        {formatINR((fare?.pricePaise ?? 0) * totalPax * mult)}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        + {formatINR((fare?.taxesPaise ?? 0) * totalPax * mult)} taxes · {tripType === 'round_trip' ? 'Round Trip' : 'One-way'}
                      </p>
                      <Button
                        variant="accent"
                        size="sm"
                        disabled={!fare || fare.seatsAvailable < totalPax}
                        onClick={() =>
                          fare &&
                          setCheckout({
                            bookingType: 'flight',
                            itemId: flight._id,
                            subItemId: fare.code,
                            title: `${flight.airline} ${flight.flightNumber} (${flight.originCode} → ${flight.destinationCode})`,
                            subtitle: `${fare.name} · ${flight.departureTime}–${flight.arrivalTime}`,
                            travelDate: departureDate,
                            returnDate: tripType === 'round_trip' ? returnDate : undefined,
                            tripType,
                            defaultPassengerCount: totalPax,
                            estimatedBasePaise: fare.pricePaise * totalPax * mult,
                            estimatedTaxesPaise: fare.taxesPaise * totalPax * mult,
                          })
                        }
                      >
                        Book Now
                      </Button>
                    </div>
                  </div>

                  {/* Fare Options & Baggage */}
                  <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      {flight.fareOptions.map((opt) => (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => setSelectedFare((prev) => ({ ...prev, [flight._id]: opt.code }))}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition ${
                            fare?.code === opt.code
                              ? 'border-forest bg-cream text-forest font-semibold'
                              : 'border-border bg-white text-ink-muted hover:border-forest/50'
                          }`}
                        >
                          {opt.name} · {formatINR(opt.pricePaise)}
                        </button>
                      ))}
                    </div>
                    {fare && (
                      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {fare.cabinBaggageKg}kg / {fare.checkInBaggageKg}kg</span>
                        <Badge tone={fare.isRefundable ? 'success' : 'neutral'}>{fare.isRefundable ? 'Refundable' : 'Non-refundable'}</Badge>
                        <span>{fare.seatsAvailable} seats left</span>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>

      <BookingCheckoutModal open={Boolean(checkout)} onClose={() => setCheckout(null)} payload={checkout} />
    </div>
  );
}
