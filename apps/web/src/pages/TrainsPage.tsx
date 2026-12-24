import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, TrainFront } from 'lucide-react';
import { INDIAN_RAIL_STATIONS, TRAIN_CLASSES, formatDuration, formatINR } from '@yatra-mitra/shared';
import { apiRequest } from '../lib/api';
import { BookingCheckoutModal, type CheckoutPayload } from '../components/booking/BookingCheckoutModal';
import { Alert, Badge, Button, Card, DemoBadge, EmptyState, Input, Select, Skeleton } from '../components/ui/Primitives';

interface TrainItem {
  _id: string;
  trainNumber: string;
  trainName: string;
  originCode: string;
  originCity: string;
  destinationCode: string;
  destinationCity: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  classes: { classCode: string; className: string; farePaise: number; availableSeats: number; statusLabel: string }[];
}

export default function TrainsPage() {
  const [sp, setSp] = useSearchParams();
  const [from, setFrom] = useState(sp.get('from') ?? '');
  const [to, setTo] = useState(sp.get('to') ?? '');
  const [journeyDate, setJourneyDate] = useState(sp.get('journeyDate') ?? new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [travelClass, setTravelClass] = useState(sp.get('travelClass') ?? '');
  const [passengers, setPassengers] = useState(1);
  const [checkout, setCheckout] = useState<CheckoutPayload | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['trains', sp.toString()],
    queryFn: () =>
      apiRequest<TrainItem[]>('/trains', {
        query: {
          from: sp.get('from') ?? undefined,
          to: sp.get('to') ?? undefined,
          travelClass: sp.get('travelClass') ?? undefined,
          limit: 20,
        },
      }),
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (from) next.set('from', from);
    if (to) next.set('to', to);
    if (travelClass) next.set('travelClass', travelClass);
    next.set('journeyDate', journeyDate);
    setSp(next);
  };

  return (
    <div className="ym-container py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-forest flex items-center gap-2.5">
            <TrainFront className="h-7 w-7 text-gold-dark" /> Trains
          </h1>
          <p className="text-sm text-ink-muted">Explore schedules, classes, and fares across India.</p>
        </div>
        <DemoBadge label="Demo Railway Schedule · Not IRCTC" />
      </div>

      <Alert tone="warning" title="Authorized Integration Disclosure">
        Yatra Mitra displays demo train schedules and reservations only. We do <strong>not</strong> issue real Indian Railways / IRCTC tickets until an authorized railway partner API is configured.
      </Alert>

      <Card className="p-5">
        <form onSubmit={handleSearch} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12 items-end">
          <div className="lg:col-span-3">
            <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Source Station</label>
            <Input list="stations-list" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="MMCT, NDLS, ADI..." />
          </div>
          <div className="lg:col-span-3">
            <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Destination Station</label>
            <Input list="stations-list" value={to} onChange={(e) => setTo(e.target.value)} placeholder="MAO, JP, UDZ, HW..." />
          </div>
          <div className="lg:col-span-2">
            <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Journey Date</label>
            <Input type="date" value={journeyDate} onChange={(e) => setJourneyDate(e.target.value)} />
          </div>
          <div className="lg:col-span-1">
            <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Class</label>
            <Select value={travelClass} onChange={(e) => setTravelClass(e.target.value)}>
              <option value="">All</option>
              {TRAIN_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
          <div className="lg:col-span-1">
            <label className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Pax</label>
            <Input type="number" min={1} max={6} value={passengers} onChange={(e) => setPassengers(Math.max(1, Number(e.target.value)))} />
          </div>
          <div className="lg:col-span-2">
            <Button type="submit" variant="accent" className="w-full h-[42px]"><Search className="h-4 w-4" /> Find Trains</Button>
          </div>
        </form>
        <datalist id="stations-list">
          {INDIAN_RAIL_STATIONS.map((s) => <option key={s.code} value={s.code}>{s.city} — {s.name}</option>)}
        </datalist>
      </Card>

      {isLoading ? (
        <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}</div>
      ) : (data?.data ?? []).length === 0 ? (
        <EmptyState title="No demo trains matched" description="Clear station filters to see all available seeded corridors." action={<Button onClick={() => { setFrom(''); setTo(''); setSp({}); }}>Show All Trains</Button>} />
      ) : (
        <div className="space-y-4">
          {(data?.data ?? []).map((t) => (
            <Card key={t._id} className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-heading text-lg font-bold text-forest">{t.trainName} <span className="text-sm font-medium text-ink-muted">#{t.trainNumber}</span></h3>
                  <p className="text-xs text-ink-muted">{t.originCity} ({t.originCode}) → {t.destinationCity} ({t.destinationCode})</p>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <strong>{t.departureTime}</strong>
                  <span className="text-xs text-ink-muted">—— {formatDuration(t.durationMinutes)} ——</span>
                  <strong>{t.arrivalTime}</strong>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                {t.classes.map((cls) => (
                  <button
                    key={cls.classCode}
                    type="button"
                    disabled={cls.availableSeats < passengers}
                    onClick={() =>
                      setCheckout({
                        bookingType: 'train',
                        itemId: t._id,
                        subItemId: cls.classCode,
                        title: `${t.trainName} (${t.trainNumber}) — ${cls.classCode}`,
                        subtitle: `${t.originCode} → ${t.destinationCode} · ${cls.className} (DEMO ONLY)`,
                        travelDate: journeyDate,
                        defaultPassengerCount: passengers,
                        estimatedBasePaise: cls.farePaise * passengers,
                        estimatedTaxesPaise: Math.round(cls.farePaise * passengers * 0.05),
                      })
                    }
                    className="p-3.5 rounded-xl border border-border bg-muted/40 hover:border-forest hover:bg-cream text-left transition cursor-pointer disabled:opacity-50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-heading font-bold text-forest">{cls.classCode}</span>
                      <Badge tone="success">{cls.availableSeats} seats</Badge>
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5">{cls.className}</p>
                    <p className="font-heading font-bold text-forest mt-2">{formatINR(cls.farePaise)}</p>
                  </button>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      <BookingCheckoutModal open={Boolean(checkout)} onClose={() => setCheckout(null)} payload={checkout} />
    </div>
  );
}
