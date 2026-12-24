import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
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

const STEP_LABELS = [
  'Starting Location',
  'Destination Preference',
  'Dates & Duration',
  'Travellers',
  'Budget (INR)',
  'Travel Style',
  'Transport',
  'Accommodation',
  'Food Preference',
  'Activities',
] as const;

const POPULAR_CITIES = ['Ahmedabad', 'Mumbai', 'New Delhi', 'Bengaluru', 'Pune', 'Jaipur', 'Kochi', 'Surat'];
const QUICK_DESTINATIONS = ['Goa', 'Manali', 'Kashmir', 'Jaipur', 'Kerala', 'Udaipur', 'Munnar', 'Rishikesh', 'Ladakh', 'Varanasi'];
const ACTIVITY_OPTIONS = [
  'Beaches & Coast',
  'Heritage & Forts',
  'Mountain Trails',
  'Local Street Food',
  'River Rafting',
  'Wildlife Safari',
  'Temples & Ghats',
  'Artisan Markets',
  'Photography',
  'Wellness & Yoga',
];

export default function TripPlannerPage() {
  const { isAuthenticated } = useAuth();
  const [sp] = useSearchParams();
  const tripIdParam = sp.get('tripId');

  const [step, setStep] = useState(1);
  const [stepError, setStepError] = useState('');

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
  const [selectedActivities, setSelectedActivities] = useState<string[]>(['Local Street Food', 'Heritage & Forts']);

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

  const validateCurrentStep = (): boolean => {
    setStepError('');
    if (step === 1 && startingCity.trim().length < 2) {
      setStepError('Please enter a valid starting city.');
      return false;
    }
    if (step === 3 && (!startDate || days < 1 || days > 21)) {
      setStepError('Choose a valid start date and duration between 1 and 21 days.');
      return false;
    }
    if (step === 4 && (travellers < 1 || travellers > 20)) {
      setStepError('Traveller count must be between 1 and 20.');
      return false;
    }
    if (step === 5 && totalBudgetRupees < 2000) {
      setStepError('Minimum planner budget is ₹2,000.');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((s) => Math.min(10, s + 1));
  };

  const handleBack = () => {
    setStepError('');
    setStep((s) => Math.max(1, s - 1));
  };

  const handleGenerate = async () => {
    if (!validateCurrentStep()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{ trip: TripRecord; itinerary: { days: ItineraryDayDTO[] }; saved: boolean }>(
        '/trips/plan',
        {
          method: 'POST',
          body: JSON.stringify({
            startingCity: startingCity.trim(),
            destination: destination.trim() || undefined,
            scope,
            startDate,
            days,
            travellers,
            totalBudgetRupees,
            travelStyle,
            transportPreference,
            accommodationPreference,
            foodPreference,
            activitiesPreference: selectedActivities,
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
              activitiesPreference: selectedActivities,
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
        <Badge tone="gold"><Sparkles className="h-3.5 w-3.5" /> 10-Step Guided AI Trip Planner</Badge>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-forest">Plan Your Journey Around Your Real Budget</h1>
        <p className="text-sm text-ink-muted">Provider-independent planner with a transparent rule-based fallback — no fabricated live prices or weather.</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* 10-Step Guided Wizard */}
        <Card className="lg:col-span-5 p-6 space-y-5 h-fit">
          {/* Progress Header */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-forest uppercase tracking-wider">Step {step} of 10</span>
              <span className="text-gold-dark">{STEP_LABELS[step - 1]}</span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden" role="progressbar" aria-label="Trip planner wizard progress" aria-valuenow={step} aria-valuemin={1} aria-valuemax={10}>
              <div className="h-full bg-forest transition-all duration-300" style={{ width: `${step * 10}%` }} />
            </div>
            {/* Quick-jump dots */}
            <div className="flex flex-wrap gap-1 pt-1">
              {STEP_LABELS.map((lbl, idx) => (
                <button
                  key={lbl}
                  type="button"
                  title={lbl}
                  onClick={() => { setStepError(''); setStep(idx + 1); }}
                  className={`h-6 px-2 rounded-md text-[11px] font-semibold cursor-pointer transition ${
                    step === idx + 1 ? 'bg-forest text-white' : idx + 1 < step ? 'bg-cream text-forest' : 'bg-muted text-ink-muted'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          </div>

          {stepError && <Alert tone="error">{stepError}</Alert>}

          {/* Step Body */}
          <div className="min-h-[190px] space-y-4">
            {step === 1 && (
              <>
                <Field label="1. Where are you starting from?">
                  <Input value={startingCity} onChange={(e) => setStartingCity(e.target.value)} placeholder="e.g. Ahmedabad, Mumbai, Delhi" />
                </Field>
                <div className="flex flex-wrap gap-1.5">
                  {POPULAR_CITIES.map((c) => (
                    <button key={c} type="button" onClick={() => setStartingCity(c)} className={`px-3 py-1 rounded-full text-xs border cursor-pointer ${startingCity === c ? 'bg-forest text-white border-forest' : 'bg-white border-border text-ink-muted'}`}>
                      {c}
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <Field label="2. Preferred Destination" hint="Leave blank to let Yatra Mitra recommend one inside your budget.">
                  <Input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Goa, Manali, Udaipur, Munnar..." />
                </Field>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setDestination('')} className={`px-3 py-1 rounded-full text-xs border cursor-pointer ${destination === '' ? 'bg-gold text-forest-dark border-gold font-semibold' : 'bg-white border-border text-ink-muted'}`}>
                    Recommend for me
                  </button>
                  {QUICK_DESTINATIONS.map((d) => (
                    <button key={d} type="button" onClick={() => setDestination(d)} className={`px-3 py-1 rounded-full text-xs border cursor-pointer ${destination === d ? 'bg-forest text-white border-forest' : 'bg-white border-border text-ink-muted'}`}>
                      {d}
                    </button>
                  ))}
                </div>
                <Field label="Scope">
                  <Select value={scope} onChange={(e) => setScope(e.target.value as 'domestic' | 'international')}>
                    <option value="domestic">Domestic (India)</option>
                    <option value="international">International (Illustrative)</option>
                  </Select>
                </Field>
              </>
            )}

            {step === 3 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="3. Travel Start Date">
                  <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </Field>
                <Field label="Duration (Days)" hint="1 to 21 days">
                  <Input type="number" min={1} max={21} value={days} onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))} />
                </Field>
              </div>
            )}

            {step === 4 && (
              <>
                <Field label="4. Number of Travellers">
                  <Input type="number" min={1} max={20} value={travellers} onChange={(e) => setTravellers(Math.max(1, Number(e.target.value) || 1))} />
                </Field>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 4, 6].map((n) => (
                    <button key={n} type="button" onClick={() => setTravellers(n)} className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${travellers === n ? 'bg-forest text-white border-forest' : 'bg-white border-border'}`}>
                      {n === 1 ? 'Solo (1)' : n === 2 ? 'Couple (2)' : n === 4 ? 'Family (4)' : 'Group (6)'}
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 5 && (
              <>
                <Field label="5. Total Trip Budget (INR ₹)" hint={`Approx. ₹${Math.round(totalBudgetRupees / Math.max(1, travellers * days)).toLocaleString('en-IN')} per person / day`}>
                  <Input type="number" min={2000} step={500} value={totalBudgetRupees} onChange={(e) => setTotalBudgetRupees(Number(e.target.value))} />
                </Field>
                <div className="flex flex-wrap gap-2">
                  {[8000, 15000, 25000, 45000, 75000].map((amt) => (
                    <button key={amt} type="button" onClick={() => setTotalBudgetRupees(amt)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${totalBudgetRupees === amt ? 'bg-forest text-white border-forest' : 'bg-white border-border'}`}>
                      ₹{amt.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 6 && (
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-ink uppercase">6. Choose Travel Style</span>
                <div className="grid grid-cols-3 gap-2">
                  {TRAVEL_STYLES.map((s) => (
                    <button key={s} type="button" onClick={() => setTravelStyle(s)} className={`px-3 py-2.5 rounded-xl text-xs font-semibold capitalize border cursor-pointer ${travelStyle === s ? 'bg-forest text-white border-forest' : 'bg-white border-border text-ink'}`}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 7 && (
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-ink uppercase">7. Transport Preference</span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {TRANSPORT_PREFERENCES.map((tp) => (
                    <button key={tp} type="button" onClick={() => setTransportPreference(tp)} className={`px-3 py-2.5 rounded-xl text-xs font-semibold capitalize border cursor-pointer ${transportPreference === tp ? 'bg-forest text-white border-forest' : 'bg-white border-border text-ink'}`}>
                      {tp}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 8 && (
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-ink uppercase">8. Accommodation Preference</span>
                <div className="grid grid-cols-2 gap-2">
                  {ACCOMMODATION_PREFERENCES.map((ap) => (
                    <button key={ap} type="button" onClick={() => setAccommodationPreference(ap)} className={`px-3 py-2.5 rounded-xl text-xs font-semibold capitalize border cursor-pointer ${accommodationPreference === ap ? 'bg-forest text-white border-forest' : 'bg-white border-border text-ink'}`}>
                      {ap.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 9 && (
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-ink uppercase">9. Food Preference</span>
                <div className="grid grid-cols-2 gap-2">
                  {FOOD_PREFERENCES.map((fp) => (
                    <button key={fp} type="button" onClick={() => setFoodPreference(fp)} className={`px-3 py-2.5 rounded-xl text-xs font-semibold capitalize border cursor-pointer ${foodPreference === fp ? 'bg-forest text-white border-forest' : 'bg-white border-border text-ink'}`}>
                      {fp.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 10 && (
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-ink uppercase">10. Activities Preference (Select up to 5)</span>
                <div className="flex flex-wrap gap-2">
                  {ACTIVITY_OPTIONS.map((act) => {
                    const active = selectedActivities.includes(act);
                    return (
                      <button
                        key={act}
                        type="button"
                        onClick={() =>
                          setSelectedActivities((prev) =>
                            active ? prev.filter((a) => a !== act) : prev.length >= 5 ? prev : [...prev, act]
                          )
                        }
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${active ? 'bg-forest text-white border-forest' : 'bg-white border-border text-ink-muted'}`}
                      >
                        {act}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Selected Options Summary Pill Bar */}
          <div className="rounded-xl bg-cream/70 border border-cream-dark p-3 text-xs text-ink-muted space-y-1">
            <p className="font-semibold text-forest">Summary: {startingCity} → {destination || 'Auto-Recommend'} ({days}D, {travellers} pax)</p>
            <p>Budget: <strong className="text-forest">₹{totalBudgetRupees.toLocaleString('en-IN')}</strong> · {travelStyle} · {transportPreference} · {foodPreference.replace('_', ' ')}</p>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-border">
            <Button variant="outline" onClick={handleBack} disabled={step === 1}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            {step < 10 ? (
              <Button variant="primary" onClick={handleNext}>
                Next <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button variant="accent" loading={busy} onClick={handleGenerate}>
                <Sparkles className="h-4 w-4" /> Generate Trip Plan
              </Button>
            )}
          </div>
        </Card>

        {/* Results Panel */}
        <div className="lg:col-span-7 space-y-6">
          {error && <Alert tone="error">{error}</Alert>}
          {notice && <Alert tone="info">{notice}</Alert>}

          {!trip ? (
            <Card className="p-10 text-center space-y-3">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-cream text-forest flex items-center justify-center">
                <Sparkles className="h-7 w-7 text-gold-dark" />
              </div>
              <h2 className="font-heading text-2xl font-bold text-forest">Complete the 10-Step Wizard or Quick-Generate</h2>
              <p className="text-sm text-ink-muted max-w-md mx-auto">
                Walk through your preferences step by step, or jump straight to generating an itemized INR budget split & day-wise itinerary.
              </p>
              <div className="pt-2">
                <Button variant="secondary" onClick={handleGenerate} loading={busy}>
                  <Sparkles className="h-4 w-4" /> Quick-Generate with Current Selections
                </Button>
              </div>
            </Card>
          ) : (
            <>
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
                    <Button variant="outline" size="sm" onClick={handleGenerate} loading={busy}>
                      <RefreshCw className="h-3.5 w-3.5" /> Regenerate
                    </Button>
                    {trip._id && isSaved && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => downloadProtectedPdf(`/trips/${trip._id}/pdf`, `YatraMitra-${trip.destination}.pdf`)}
                      >
                        <Download className="h-3.5 w-3.5" /> Export PDF
                      </Button>
                    )}
                  </div>
                </div>

                <Alert
                  tone={trip.feasibility.status === 'comfortable' ? 'success' : trip.feasibility.status === 'tight' ? 'warning' : 'error'}
                  title={`Budget Feasibility: ${trip.feasibility.status.toUpperCase()} (Min Recommended: ${formatINR(trip.feasibility.minimumRecommendedPaise)})`}
                >
                  <p>{trip.feasibility.message}</p>
                  <p className="text-xs mt-1.5 opacity-90">{trip.seasonalNote}</p>
                </Alert>

                <div className="grid gap-6 md:grid-cols-2 items-center pt-2">
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={82} paddingAngle={2}>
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

                {trip.feasibility.alternatives.length > 0 && (
                  <div className="pt-3 border-t border-border space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-forest flex items-center gap-1.5">
                      {trip.feasibility.isRealistic ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" /> : <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />}
                      Suggested Alternative Destinations (Click to Replace)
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
