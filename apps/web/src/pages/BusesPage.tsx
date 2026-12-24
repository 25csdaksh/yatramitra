import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bus as BusIcon, Search, Star } from 'lucide-react';
import { formatDuration, formatINR } from '@yatra-mitra/shared';
import { apiRequest } from '../lib/api';
import { BookingCheckoutModal, type CheckoutPayload } from '../components/booking/BookingCheckoutModal';
import { Alert, Badge, Button, Card, DemoBadge, EmptyState, Input, Modal, Select, Skeleton } from '../components/ui/Primitives';

interface BusPoint {
  name: string;
  time: string;
  address: string;
}

interface BusItem {
  _id: string;
  operatorName: string;
  busName: string;
  busNumber: string;
  originCity: string;
  destinationCity: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  isAC: boolean;
  busType: string;
  farePaise: number;
  taxPercent: number;
  amenities: string[];
  boardingPoints: BusPoint[];
  droppingPoints: BusPoint[];
  rating: number;
  cancellationPolicy: string;
}

interface SeatItem {
  _id: string;
  seatNumber: string;
  deck: 'lower' | 'upper';
  row: number;
  column: number;
  seatType: 'seater' | 'sleeper';
  farePaise: number;
  genderRestriction: 'none' | 'female_only' | 'male_only';
  isReserved: boolean;
}

export default function BusesPage() {
  const [sp, setSp] = useSearchParams();
  const [from, setFrom] = useState(sp.get('from') ?? '');
  const [to, setTo] = useState(sp.get('to') ?? '');
  const [journeyDate, setJourneyDate] = useState(sp.get('journeyDate') ?? new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [acFilter, setAcFilter] = useState('');
  const [busType, setBusType] = useState('');

  const [activeBus, setActiveBus] = useState<BusItem | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<SeatItem[]>([]);
  const [boardingPoint, setBoardingPoint] = useState('');
  const [droppingPoint, setDroppingPoint] = useState('');
  const [checkout, setCheckout] = useState<CheckoutPayload | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['buses', sp.toString(), acFilter, busType],
    queryFn: () =>
      apiRequest<BusItem[]>('/buses', {
        query: {
          from: sp.get('from') ?? undefined,
          to: sp.get('to') ?? undefined,
          isAC: acFilter === '' ? undefined : acFilter === 'true',
          busType: busType || undefined,
          limit: 20,
        },
      }),
  });

  const { data: seatLayout, isLoading: seatsLoading } = useQuery({
    queryKey: ['bus-seats', activeBus?._id, journeyDate],
    enabled: Boolean(activeBus),
    queryFn: () => apiRequest<{ bus: BusItem; seats: SeatItem[] }>(`/buses/${activeBus!._id}/seats`, { query: { journeyDate } }),
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (from) next.set('from', from);
    if (to) next.set('to', to);
    next.set('journeyDate', journeyDate);
    setSp(next);
  };

  const toggleSeat = (seat: SeatItem) => {
    if (seat.isReserved) return;
    setSelectedSeats((prev) =>
      prev.some((s) => s.seatNumber === seat.seatNumber)
        ? prev.filter((s) => s.seatNumber !== seat.seatNumber)
        : prev.length >= 6
          ? prev
          : [...prev, seat]
    );
  };

  const openSeatPicker = (bus: BusItem) => {
    setActiveBus(bus);
    setSelectedSeats([]);
    setBoardingPoint(bus.boardingPoints[0]?.name ?? '');
    setDroppingPoint(bus.droppingPoints[0]?.name ?? '');
  };

  const renderDeck = (deck: 'lower' | 'upper') => {
    const seats = (seatLayout?.data.seats ?? []).filter((s) => s.deck === deck);
    return (
      <div className="rounded-xl border border-border p-4 bg-muted/40 space-y-3">
        <p className="text-xs font-bold uppercase tracking-wider text-forest">{deck} Deck</p>
        <div className="grid grid-cols-3 gap-2">
          {seats.map((seat) => {
            const isSelected = selectedSeats.some((s) => s.seatNumber === seat.seatNumber);
            const isFemale = seat.genderRestriction === 'female_only';
            return (
              <button
                key={seat._id}
                type="button"
                disabled={seat.isReserved}
                onClick={() => toggleSeat(seat)}
                className={`p-2.5 rounded-lg border text-xs font-semibold transition cursor-pointer disabled:cursor-not-allowed ${
                  seat.isReserved
                    ? 'bg-gray-200 border-gray-300 text-gray-500 line-through'
                    : isSelected
                      ? 'bg-forest border-forest text-white shadow-sm'
                      : isFemale
                        ? 'bg-pink-50 border-pink-300 text-pink-900 hover:border-pink-500'
                        : 'bg-white border-border text-ink hover:border-forest'
                }`}
              >
                <span className="block">{seat.seatNumber}</span>
                <span className="block text-[10px] font-normal opacity-85">{formatINR(seat.farePaise)}</span>
                {isFemale && !seat.isReserved && <span className="block text-[9px] text-pink-700">Ladies</span>}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const seatSubtotal = selectedSeats.reduce((sum, s) => sum + s.farePaise, 0);

  return (
    <div className="ym-container py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-forest flex items-center gap-2.5">
            <BusIcon className="h-7 w-7 text-gold-dark" /> Buses
          </h1>
          <p className="text-sm text-ink-muted">Interactive seat layout with server-side duplicate-seat and gender validation.</p>
        </div>
        <DemoBadge label="Demo Bus Inventory" />
      </div>

      <Card className="p-5">
        <form onSubmit={handleSearch} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12 items-end">
          <div className="lg:col-span-3">
            <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">From City</label>
            <Input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Ahmedabad, Mumbai, Delhi..." />
          </div>
          <div className="lg:col-span-3">
            <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">To City</label>
            <Input value={to} onChange={(e) => setTo(e.target.value)} placeholder="Udaipur, Goa, Manali..." />
          </div>
          <div className="lg:col-span-2">
            <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Journey Date</label>
            <Input type="date" value={journeyDate} onChange={(e) => setJourneyDate(e.target.value)} />
          </div>
          <div className="lg:col-span-1">
            <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">AC</label>
            <Select value={acFilter} onChange={(e) => setAcFilter(e.target.value)}>
              <option value="">All</option>
              <option value="true">AC</option>
              <option value="false">Non-AC</option>
            </Select>
          </div>
          <div className="lg:col-span-1">
            <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Type</label>
            <Select value={busType} onChange={(e) => setBusType(e.target.value)}>
              <option value="">All</option>
              <option value="sleeper">Sleeper</option>
              <option value="semi_sleeper">Semi</option>
              <option value="seater">Seater</option>
            </Select>
          </div>
          <div className="lg:col-span-2">
            <Button type="submit" variant="accent" className="w-full h-[42px]"><Search className="h-4 w-4" /> Search Buses</Button>
          </div>
        </form>
      </Card>

      {isLoading ? (
        <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}</div>
      ) : (data?.data ?? []).length === 0 ? (
        <EmptyState title="No buses found" description="Try clearing filters to explore all seeded bus routes." action={<Button onClick={() => { setFrom(''); setTo(''); setAcFilter(''); setBusType(''); setSp({}); }}>Show All Buses</Button>} />
      ) : (
        <div className="space-y-4">
          {(data?.data ?? []).map((bus) => (
            <Card key={bus._id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-heading text-lg font-bold text-forest">{bus.operatorName}</h3>
                  <Badge tone={bus.isAC ? 'cream' : 'neutral'}>{bus.isAC ? 'AC' : 'Non-AC'} · {bus.busType.replace('_', ' ')}</Badge>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-forest"><Star className="h-3.5 w-3.5 fill-gold text-gold" />{bus.rating}</span>
                </div>
                <p className="text-xs text-ink-muted">{bus.busName} · {bus.originCity} → {bus.destinationCity}</p>
                <p className="text-sm font-medium text-ink">{bus.departureTime} → {bus.arrivalTime} <span className="text-xs text-ink-muted">({formatDuration(bus.durationMinutes)})</span></p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {bus.amenities.slice(0, 4).map((a) => <Badge key={a} tone="neutral">{a}</Badge>)}
                </div>
              </div>
              <div className="text-right space-y-2 shrink-0">
                <p className="font-heading text-2xl font-bold text-forest">{formatINR(bus.farePaise)}</p>
                <p className="text-[11px] text-ink-muted">per seat + {bus.taxPercent}% GST</p>
                <Button variant="primary" onClick={() => openSeatPicker(bus)}>Select Seats</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Interactive Seat Selection Modal */}
      <Modal
        open={Boolean(activeBus)}
        title={activeBus ? `Select Seats · ${activeBus.operatorName}` : 'Select Seats'}
        onClose={() => setActiveBus(null)}
        wide
      >
        {activeBus && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded border border-border bg-white" /> Available</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded border border-forest bg-forest" /> Selected</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded border border-pink-400 bg-pink-50" /> Female Only</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded border border-gray-300 bg-gray-200" /> Reserved</span>
            </div>

            {seatsLoading ? (
              <Skeleton className="h-56" />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {renderDeck('lower')}
                {renderDeck('upper')}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-ink-muted block mb-1">Boarding Point</label>
                <Select value={boardingPoint} onChange={(e) => setBoardingPoint(e.target.value)}>
                  {activeBus.boardingPoints.map((bp) => (
                    <option key={bp.name} value={`${bp.name} (${bp.time})`}>{bp.name} — {bp.time}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-muted block mb-1">Dropping Point</label>
                <Select value={droppingPoint} onChange={(e) => setDroppingPoint(e.target.value)}>
                  {activeBus.droppingPoints.map((dp) => (
                    <option key={dp.name} value={`${dp.name} (${dp.time})`}>{dp.name} — {dp.time}</option>
                  ))}
                </Select>
              </div>
            </div>

            {selectedSeats.some((s) => s.genderRestriction === 'female_only') && (
              <Alert tone="info">Note: Female-only seats must be assigned to female passengers at checkout (verified by server).</Alert>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
              <div className="text-sm">
                <strong>Seats:</strong> {selectedSeats.length > 0 ? selectedSeats.map((s) => s.seatNumber).join(', ') : 'None selected'}
                <span className="ml-3 font-heading font-bold text-forest">{formatINR(seatSubtotal)}</span>
              </div>
              <Button
                variant="accent"
                disabled={selectedSeats.length === 0}
                onClick={() => {
                  const chosen = activeBus;
                  const seats = selectedSeats.map((s) => s.seatNumber);
                  setActiveBus(null);
                  setCheckout({
                    bookingType: 'bus',
                    itemId: chosen._id,
                    title: `${chosen.operatorName} — ${chosen.busName}`,
                    subtitle: `${chosen.originCity} → ${chosen.destinationCity} · Seats: ${seats.join(', ')}`,
                    travelDate: journeyDate,
                    seatNumbers: seats,
                    boardingPoint: boardingPoint || chosen.boardingPoints[0]?.name,
                    droppingPoint: droppingPoint || chosen.droppingPoints[0]?.name,
                    defaultPassengerCount: seats.length,
                    estimatedBasePaise: seatSubtotal,
                    estimatedTaxesPaise: Math.round((seatSubtotal * chosen.taxPercent) / 100),
                  });
                }}
              >
                Continue to Passenger Details
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <BookingCheckoutModal open={Boolean(checkout)} onClose={() => setCheckout(null)} payload={checkout} />
    </div>
  );
}
