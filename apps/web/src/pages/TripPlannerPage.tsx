import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit3,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  ACCOMMODATION_PREFERENCES,
  FOOD_PREFERENCES,
  TRANSPORT_PREFERENCES,
  TRAVEL_STYLES,
  formatINR,
  type BudgetAllocation,
  type ItineraryDayDTO,
} from '@yatra-mitra/shared';
import { useAuth } from '../context/AuthContext';
import { apiRequest, downloadProtectedPdf } from '../lib/api';
import { Alert, Badge, Button, Card, Field, Input, Modal, Select } from '../components/ui/Primitives';

interface TripRecord {
  _id?: string;
  title: string;
  startingCity: string;
  destination: string;
  startDate: string;
  days: number;
  travellers: number;
  totalBudgetPaise: number;
  travelStyle: string;
  transportPreference: string;
  accommodationPreference: string;
  foodPreference: string;
  budgetAllocation: BudgetAllocation;
  feasibility: {
    isRealistic: boolean;
    status: 'comfortable' | 'tight' | 'unrealistic';
    minimumRecommendedPaise: number;
    message: string;
    alternatives: { name: string; reason: string; estimatedTotalPaise: number }[];
  };
  transportSuggestions: string[];
  accommodationSuggestions: string[];
  foodSuggestions: string[];
  seasonalNote: string;
  providerUsed: string;
}

const CHART_COLORS = ['#123B2A', '#D99B39', '#2E6A4E', '#8F6A24', '#6E8F7E', '#C4B395'];

export default function TripPlannerPage() {
  const { isAuthenticated } = useAuth();
  const [sp] = useSearchParams();
  const tripIdParam = sp.get('tripId');

  const [startingCity, setStartingCity] = useState('Ahmedabad');
  const [destination, setDestination] = useState(sp.get('destination') ?? 'Goa');
  const [scope, setScope] = useState<'domestic' | 'international'>('domestic');
  const [startDate, setStartDate] = useState(new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10));
  const [days, setDays] = useState(4);
  const [travellers, setTravellers] = useState(2);
  const [totalBudgetRupees, setTotalBudgetRupees] = useState(15000);
  const [travelStyle, setTravelStyle] = useState('budget');
  const [transportPreference, setTransportPreference] = useState('train');
  const [accommodationPreference, setAccommodationPreference] = useState('budget_hotel');
  const [foodPreference, setFoodPreference] = useState('pure_vegetarian');
  const [activitiesInput, setActivitiesInput] = useState('sightseeing, local food');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [trip, setTrip] = useState<TripRecord | null>(null);
  const [itineraryDays, setItineraryDays] = useState<ItineraryDayDTO[]>([]);
  const [isSaved, setIsSaved] = useState(false);

  const [editingDay, setEditingDay] = useState<ItineraryDayDTO | null>(null);

  const { data: savedTripResp } = useQuery({
    queryKey: ['trip-detail', tripIdParam],
    enabled: Boolean(tripIdParam && isAuthenticated),
    queryFn: () => apiRequest<{ trip: TripRecord; itinerary: { days: ItineraryDayDTO[] } }>(`/trips/${tripIdParam}`),
  });

  useEffect(() => {
    if (savedTripResp?.data) {
      setTrip(savedTripResp.data.trip);
      setItineraryDays(savedTripResp.data.itinerary?.days ?? []);
      setIsSaved(true);
    }
  }, [savedTripResp]);

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{ trip: TripRecord; itinerary: { days: ItineraryDayDTO[] }; saved: boolean }>(
        '/trips/plan',
        {
          method: 'POST',
          body: JSON.stringify({
            startingCity,
            destination: destination || undefined,
            scope,
            startDate,
            days,
            travellers,
            totalBudgetRupees,
            travelStyle,
            transportPreference,
            accommodationPreference,
            foodPreference,
            activitiesPreference: activitiesInput.split(',').map((s) => s.trim()).filter(Boolean),
          }),
        }
      );
      setTrip(res.data.trip);
      setItineraryDays(res.data.itinerary.days);
      setIsSaved(res.data.saved);
      if (res.message) setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate trip plan.');
    } finally {
      setBusy(false);
    }
  };

  const handleReplaceDestination = async (altName: string) => {
    const cleanName = altName.split(',')[0].trim();
    setDestination(cleanName);
    if (!trip?._id || !isSaved) {
      setBusy(true);
      try {
        const res = await apiRequest<{ trip: TripRecord; itinerary: { days: ItineraryDayDTO[] }; saved: boolean }>(
          '/trips/plan',
          {
            method: 'POST',
            body: JSON.stringify({
              startingCity, destination: cleanName, scope, startDate, days, travellers,
              totalBudgetRupees, travelStyle, transportPreference, accommodationPreference, foodPreference,
              activitiesPreference: [],
            }),
          }
        );
        setTrip(res.data.trip);
        setItineraryDays(res.data.itinerary.days);
        setIsSaved(res.data.saved);
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      const res = await apiRequest<{ trip: TripRecord; itinerary: { days: ItineraryDayDTO[] } }>(
        `/trips/${trip._id}/destination`,
        { method: 'PATCH', body: JSON.stringify({ destination: cleanName }) }
      );
      setTrip(res.data.trip);
      setItineraryDays(res.data.itinerary.days);
      setNotice(`Switched itinerary to ${cleanName}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDayEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDay) return;
    if (trip?._id && isSaved) {
      const res = await apiRequest<{ days: ItineraryDayDTO[] }>(`/trips/${trip._id}/itinerary/day`, {
        method: 'PATCH',
        body: JSON.stringify({
          dayNumber: editingDay.dayNumber,
          title: editingDay.title,
          morning: editingDay.morning,
          afternoon: editingDay.afternoon,
          evening: editingDay.evening,
          foodNote: editingDay.foodNote,
          stayNote: editingDay.stayNote,
        }),
      });
      setItineraryDays(res.data.days);
      setNotice(`Day ${editingDay.dayNumber} saved.`);
    } else {
      setItineraryDays((prev) => prev.map((d) => (d.dayNumber === editingDay.dayNumber ? editingDay : d)));
    }
    setEditingDay(null);
  };

  const chartData = trip
    ? [
        { name: 'Transport', value: Math.round(trip.budgetAllocation.transportPaise / 100) },
        { name: 'Accommodation', value: Math.round(trip.budgetAllocation.accommodationPaise / 100) },
        { name: 'Food', value: Math.round(trip.budgetAllocation.foodPaise / 100) },
        { name: 'Activities', value: Math.round(trip.budgetAllocation.activitiesPaise / 100) },
        { name: 'Local Travel', value: Math.round(trip.budgetAllocation.localTransportPaise / 100) },
        { name: 'Emergency Buffer', value: Math.round(trip.budgetAllocation.emergencyBufferPaise / 100) },
      ]
    : [];

  return (
    <div className="ym-container py-8 space-y-8">
      <div className="space-y-1.5">
        <Badge tone="gold"><Sparkles className="h-3.5 w-3.5" /> AI Smart Trip Planner</Badge>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-forest">Build a Realistic INR Trip Plan</h1>
        <p className="text-sm text-ink-muted">Provider-independent engine with a transparent rule-based fallback — zero fabricated live prices or weather.</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Form Panel */}
        <Card className="lg:col-span-4 p-6 h-fit">
          <form onSubmit={handleGenerate} className="space-y-4">
            <Field label="Starting City">
              <Input value={startingCity} onChange={(e) => setStartingCity(e.target.value)} required />
            </Field>
            <Field label="Destination (or leave blank to recommend)">
              <Input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Goa, Manali, Udaipur, Munnar..." />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Scope">
                <Select value={scope} onChange={(e) => setScope(e.target.value as 'domestic' | 'international')}>
                  <option value="domestic">Domestic (India)</option>
                  <option value="international">International (Est.)</option>
                </Select>
              </Field>
              <Field label="Start Date">
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Days">
                <Input type="number" min={1} max={21} value={days} onChange={(e) => setDays(Math.max(1, Number(e.target.value)))} />
              </Field>
              <Field label="Travellers">
                <Input type="number" min={1} max={20} value={travellers} onChange={(e) => setTravellers(Math.max(1, Number(e.target.value)))} />
              </Field>
            </div>
            <Field label="Total Budget (INR ₹)" hint="Includes transport, stay, food, local travel & safety buffer">
              <Input type="number" min={2000} step={500} value={totalBudgetRupees} onChange={(e) => setTotalBudgetRupees(Number(e.target.value))} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Travel Style">
                <Select value={travelStyle} onChange={(e) => setTravelStyle(e.target.value)}>
                  {TRAVEL_STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </Field>
              <Field label="Transport">
                <Select value={transportPreference} onChange={(e) => setTransportPreference(e.target.value)}>
                  {TRANSPORT_PREFERENCES.map((t) => <option key={t} value={t}>{t}</option>)}
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Stay Type">
                <Select value={accommodationPreference} onChange={(e) => setAccommodationPreference(e.target.value)}>
                  {ACCOMMODATION_PREFERENCES.map((a) => <option key={a} value={a}>{a.replace('_', ' ')}</option>)}
                </Select>
              </Field>
              <Field label="Food Preference">
                <Select value={foodPreference} onChange={(e) => setFoodPreference(e.target.value)}>
                  {FOOD_PREFERENCES.map((f) => <option key={f} value={f}>{f.replace('_', ' ')}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Preferred Activities">
              <Input value={activitiesInput} onChange={(e) => setActivitiesInput(e.target.value)} placeholder="beaches, heritage, trekking..." />
            </Field>
            <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy}>
              <Sparkles className="h-4 w-4" /> Generate Smart Plan
            </Button>
          </form>
        </Card>

        {/* Results Panel */}
        <div className="lg:col-span-8 space-y-6">
          {error && <Alert tone="error">{error}</Alert>}
          {notice && <Alert tone="info">{notice}</Alert>}

          {!trip ? (
            <Card className="p-12 text-center space-y-3">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-cream text-forest flex items-center justify-center">
                <Sparkles className="h-7 w-7 text-gold-dark" />
              </div>
              <h2 className="font-heading text-2xl font-bold text-forest">Ready to plan around your budget?</h2>
              <p className="text-sm text-ink-muted max-w-md mx-auto">
                Enter your starting city, travellers, and total INR budget to generate an itemized budget split, feasibility check, and day-wise itinerary.
              </p>
            </Card>
          ) : (
            <>
              {/* Header & Actions */}
              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <Badge tone={trip.providerUsed === 'fallback' ? 'cream' : 'gold'}>
                      {trip.providerUsed === 'fallback' ? 'Rule-Based Smart Engine' : `AI Provider: ${trip.providerUsed}`}
                    </Badge>
                    <h2 className="font-heading text-2xl font-bold text-forest">{trip.title}</h2>
                    <p className="text-xs text-ink-muted">
                      {trip.startingCity} → {trip.destination} · {trip.days} days · {trip.travellers} traveller(s) · {formatINR(trip.totalBudgetPaise)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleGenerate()} loading={busy}>
                      <RefreshCw className="h-3.5 w-3.5" /> Regenerate
                    </Button>
                    {trip._id && isSaved && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          downloadProtectedPdf(`/trips/${trip._id}/pdf`, `YatraMitra-${trip.destination}.pdf`)
                        }
                      >
                        <Download className="h-3.5 w-3.5" /> Export PDF
                      </Button>
                    )}
                  </div>
                </div>

                {/* Feasibility Banner */}
                <Alert
                  tone={trip.feasibility.status === 'comfortable' ? 'success' : trip.feasibility.status === 'tight' ? 'warning' : 'error'}
                  title={`Budget Feasibility: ${trip.feasibility.status.toUpperCase()} (Min Recommended: ${formatINR(trip.feasibility.minimumRecommendedPaise)})`}
                >
                  <p>{trip.feasibility.message}</p>
                  <p className="text-xs mt-1.5 opacity-90">{trip.seasonalNote}</p>
                </Alert>

                {/* Budget Chart & Table */}
                <div className="grid gap-6 md:grid-cols-2 items-center pt-2">
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={86} paddingAngle={2}>
                          {chartData.map((_, idx) => <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />)}
                        </Pie>
                        <Tooltip formatter={(val: number) => `₹${val.toLocaleString('en-IN')}`} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2 text-sm">
                    {chartData.map((row, idx) => (
                      <div key={row.name} className="flex items-center justify-between py-1.5 border-b border-border/60 last:border-0">
                        <span className="inline-flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                          {row.name}
                        </span>
                        <span className="font-semibold text-forest">₹{row.value.toLocaleString('en-IN')}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Alternative Destinations */}
                {trip.feasibility.alternatives.length > 0 && (
                  <div className="pt-3 border-t border-border space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-forest flex items-center gap-1.5">
                      {trip.feasibility.isRealistic ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" /> : <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />}
                      Suggested Alternative Destinations
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      {trip.feasibility.alternatives.map((alt) => (
                        <button
                          key={alt.name}
                          type="button"
                          onClick={() => handleReplaceDestination(alt.name)}
                          className="p-3 rounded-xl border border-border bg-cream/40 hover:border-forest text-left transition cursor-pointer"
                        >
                          <p className="font-semibold text-sm text-forest">{alt.name}</p>
                          <p className="text-[11px] text-ink-muted mt-0.5">{alt.reason}</p>
                          <p className="text-xs font-bold text-gold-dark mt-1.5">~{formatINR(alt.estimatedTotalPaise)} est.</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </Card>

              {/* Suggestions Grid */}
              <div className="grid gap-4 md:grid-cols-3">
                <Card className="p-4 space-y-2">
                  <h4 className="font-heading font-semibold text-forest text-sm">Transport Advice</h4>
                  <ul className="space-y-1.5 text-xs text-ink-muted list-disc pl-4">
                    {trip.transportSuggestions.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                </Card>
                <Card className="p-4 space-y-2">
                  <h4 className="font-heading font-semibold text-forest text-sm">Accommodation Tips</h4>
                  <ul className="space-y-1.5 text-xs text-ink-muted list-disc pl-4">
                    {trip.accommodationSuggestions.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                </Card>
                <Card className="p-4 space-y-2">
                  <h4 className="font-heading font-semibold text-forest text-sm">Food & Diet Notes</h4>
                  <ul className="space-y-1.5 text-xs text-ink-muted list-disc pl-4">
                    {trip.foodSuggestions.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                </Card>
              </div>

              {/* Day-wise Itinerary */}
              <div className="space-y-4">
                <h3 className="font-heading text-2xl font-bold text-forest">Day-wise Optimized Itinerary</h3>
                {itineraryDays.map((d) => (
                  <Card key={d.dayNumber} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="h-9 w-9 rounded-xl bg-forest text-gold font-heading font-bold flex items-center justify-center text-sm">D{d.dayNumber}</span>
                        <div>
                          <h4 className="font-heading font-semibold text-forest">{d.title}</h4>
                          <p className="text-xs text-ink-muted">{d.area} · Est. local spend {formatINR(d.estimatedCostPaise)}</p>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => setEditingDay({ ...d })}>
                        <Edit3 className="h-3.5 w-3.5" /> Edit Day
                      </Button>
                    </div>
                    <div className="grid gap-3 md:grid-cols-3 text-xs">
                      <div className="p-3 rounded-xl bg-muted/60"><strong className="text-forest block mb-1">Morning</strong>{d.morning}</div>
                      <div className="p-3 rounded-xl bg-muted/60"><strong className="text-forest block mb-1">Afternoon</strong>{d.afternoon}</div>
                      <div className="p-3 rounded-xl bg-muted/60"><strong className="text-forest block mb-1">Evening</strong>{d.evening}</div>
                    </div>
                    <p className="text-xs text-ink-muted"><strong>Stay:</strong> {d.stayNote} · <strong>Food:</strong> {d.foodNote}</p>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Edit Day Modal */}
      <Modal open={Boolean(editingDay)} title={editingDay ? `Edit Day ${editingDay.dayNumber}` : ''} onClose={() => setEditingDay(null)}>
        {editingDay && (
          <form onSubmit={handleSaveDayEdit} className="space-y-3">
            <Field label="Day Title">
              <Input value={editingDay.title} onChange={(e) => setEditingDay({ ...editingDay, title: e.target.value })} required />
            </Field>
            <Field label="Morning Plan">
              <Input value={editingDay.morning} onChange={(e) => setEditingDay({ ...editingDay, morning: e.target.value })} />
            </Field>
            <Field label="Afternoon Plan">
              <Input value={editingDay.afternoon} onChange={(e) => setEditingDay({ ...editingDay, afternoon: e.target.value })} />
            </Field>
            <Field label="Evening Plan">
              <Input value={editingDay.evening} onChange={(e) => setEditingDay({ ...editingDay, evening: e.target.value })} />
            </Field>
            <Field label="Food Note">
              <Input value={editingDay.foodNote} onChange={(e) => setEditingDay({ ...editingDay, foodNote: e.target.value })} />
            </Field>
            <Button type="submit" variant="primary" className="w-full">Save Day Changes</Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
