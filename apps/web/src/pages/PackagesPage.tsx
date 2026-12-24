import { useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Heart, Palmtree, Scale, Star, X } from 'lucide-react';
import { PACKAGE_CATEGORIES, formatINR } from '@yatra-mitra/shared';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { BookingCheckoutModal, type CheckoutPayload } from '../components/booking/BookingCheckoutModal';
import { Alert, Badge, Button, Card, DemoBadge, EmptyState, Field, Input, Modal, Select, Skeleton } from '../components/ui/Primitives';

interface PackageItem {
  _id: string;
  slug: string;
  title: string;
  destinationName: string;
  state: string;
  categories: string[];
  durationDays: number;
  durationNights: number;
  imageUrl: string;
  hotelDetails: string;
  includedMeals: string[];
  transportDetails: string;
  activities: string[];
  itinerary: { dayNumber: number; title: string; description: string; meals: string }[];
  inclusions: string[];
  exclusions: string[];
  cancellationPolicy: string;
  pricePerPersonPaise: number;
  originalPricePaise?: number;
  taxPercent: number;
  rating: number;
  availableSlots: number;
}

export function PackagesPage() {
  const [sp, setSp] = useSearchParams();
  const [category, setCategory] = useState(sp.get('category') ?? '');
  const [destination, setDestination] = useState(sp.get('destination') ?? '');
  const [maxPrice, setMaxPrice] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['packages', category, destination, maxPrice],
    queryFn: () =>
      apiRequest<PackageItem[]>('/packages', {
        query: {
          category: category || undefined,
          destination: destination || undefined,
          maxPrice: maxPrice || undefined,
          limit: 24,
        },
      }),
  });

  const packages = data?.data ?? [];
  const compareItems = packages.filter((p) => compareIds.includes(p._id));

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 3 ? prev : [...prev, id]));
  };

  return (
    <div className="ym-container py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-forest flex items-center gap-2.5">
            <Palmtree className="h-7 w-7 text-gold-dark" /> Holiday Packages
          </h1>
          <p className="text-sm text-ink-muted">Curated domestic itineraries with compare, save, customization & online demo booking.</p>
        </div>
        {compareIds.length >= 2 && (
          <Button variant="secondary" onClick={() => setCompareOpen(true)}>
            <Scale className="h-4 w-4" /> Compare ({compareIds.length})
          </Button>
        )}
      </div>

      <Card className="p-4 flex flex-wrap gap-3 items-center">
        <Input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Search destination..." className="sm:w-64" />
        <Select value={category} onChange={(e) => { setCategory(e.target.value); setSp(e.target.value ? { category: e.target.value } : {}); }} className="sm:w-48">
          <option value="">All Categories</option>
          {PACKAGE_CATEGORIES.map((c) => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
        </Select>
        <Input type="number" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Max ₹ / person" className="sm:w-44" />
      </Card>

      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-96 rounded-2xl" />)}</div>
      ) : packages.length === 0 ? (
        <EmptyState title="No packages matched" description="Clear filters to view all curated tours." action={<Button onClick={() => { setCategory(''); setDestination(''); setMaxPrice(''); }}>Reset</Button>} />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {packages.map((pkg) => (
            <Card key={pkg._id} className="overflow-hidden flex flex-col">
              <div className="relative aspect-[4/3] overflow-hidden">
                <img src={pkg.imageUrl} alt={pkg.title} loading="lazy" className="h-full w-full object-cover" />
                <Badge tone="forest" className="absolute top-3 left-3">{pkg.durationDays}D / {pkg.durationNights}N</Badge>
                <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-white/95 text-xs font-semibold text-forest inline-flex items-center gap-1">
                  <Star className="h-3 w-3 fill-gold text-gold" />{pkg.rating}
                </span>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase text-gold-dark">{pkg.destinationName}</p>
                  <h2 className="font-heading text-lg font-bold text-forest leading-snug">{pkg.title}</h2>
                  <p className="text-xs text-ink-muted line-clamp-2">{pkg.hotelDetails}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {pkg.categories.slice(0, 3).map((c) => <Badge key={c} tone="neutral">{c}</Badge>)}
                  </div>
                </div>
                <div className="pt-3 border-t border-border space-y-3">
                  <div className="flex items-end justify-between">
                    <div>
                      {pkg.originalPricePaise && <span className="text-xs line-through text-ink-muted block">{formatINR(pkg.originalPricePaise)}</span>}
                      <span className="font-heading text-xl font-bold text-forest">{formatINR(pkg.pricePerPersonPaise)}</span>
                      <span className="text-xs text-ink-muted"> / person</span>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-xs text-ink-muted cursor-pointer">
                      <input type="checkbox" checked={compareIds.includes(pkg._id)} onChange={() => toggleCompare(pkg._id)} className="accent-forest" />
                      Compare
                    </label>
                  </div>
                  <Link to={`/packages/${pkg.slug}`}>
                    <Button variant="primary" className="w-full">View Itinerary & Book</Button>
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={compareOpen} title="Compare Holiday Packages" onClose={() => setCompareOpen(false)} wide>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="p-2 text-ink-muted">Feature</th>
                {compareItems.map((p) => <th key={p._id} className="p-2 font-heading text-forest">{p.title}</th>)}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border"><td className="p-2 font-medium">Duration</td>{compareItems.map((p) => <td key={p._id} className="p-2">{p.durationDays}D / {p.durationNights}N</td>)}</tr>
              <tr className="border-b border-border"><td className="p-2 font-medium">Price / Person</td>{compareItems.map((p) => <td key={p._id} className="p-2 font-bold text-forest">{formatINR(p.pricePerPersonPaise)}</td>)}</tr>
              <tr className="border-b border-border"><td className="p-2 font-medium">Meals</td>{compareItems.map((p) => <td key={p._id} className="p-2 text-xs">{p.includedMeals.join(', ')}</td>)}</tr>
              <tr className="border-b border-border"><td className="p-2 font-medium">Transport</td>{compareItems.map((p) => <td key={p._id} className="p-2 text-xs">{p.transportDetails}</td>)}</tr>
              <tr><td className="p-2 font-medium">Rating</td>{compareItems.map((p) => <td key={p._id} className="p-2">★ {p.rating}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
}

export function PackageDetailPage() {
  const { slugOrId = '' } = useParams();
  const { isAuthenticated, user } = useAuth();
  const [travelDate, setTravelDate] = useState(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [travellers, setTravellers] = useState(2);
  const [checkout, setCheckout] = useState<CheckoutPayload | null>(null);
  const [favMsg, setFavMsg] = useState('');
  const [customOpen, setCustomOpen] = useState(false);
  const [customMsg, setCustomMsg] = useState('');
  const [notes, setNotes] = useState('');
  const [contactPhone, setContactPhone] = useState(user?.phone || '+919876543210');

  const { data, isLoading, error } = useQuery({
    queryKey: ['package-detail', slugOrId],
    queryFn: () => apiRequest<{ package: PackageItem }>(`/packages/${slugOrId}`),
  });

  if (isLoading) return <div className="ym-container py-10"><Skeleton className="h-96 rounded-3xl" /></div>;
  if (error || !data?.data) return <div className="ym-container py-12"><Alert tone="error">Package not found.</Alert></div>;

  const pkg = data.data.package;

  const handleSaveFav = async () => {
    try {
      const res = await apiRequest('/favorites', {
        method: 'POST',
        body: JSON.stringify({
          itemType: 'package',
          itemId: pkg._id,
          title: pkg.title,
          subtitle: `${pkg.durationDays}D / ${pkg.durationNights}N · ${pkg.destinationName}`,
          imageUrl: pkg.imageUrl,
          slug: pkg.slug,
          pricePaise: pkg.pricePerPersonPaise,
        }),
      });
      setFavMsg(res.message ?? 'Saved!');
    } catch (err) {
      setFavMsg(err instanceof Error ? err.message : 'Sign in first.');
    }
  };

  const handleCustomize = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest(`/packages/${pkg._id}/customize`, {
        method: 'POST',
        body: JSON.stringify({
          packageId: pkg._id,
          preferredDate: travelDate,
          travellers,
          notes,
          contactEmail: user?.email || 'guest@yatramitra.in',
          contactPhone,
        }),
      });
      setCustomMsg(res.message ?? 'Submitted!');
      setCustomOpen(false);
    } catch (err) {
      setCustomMsg(err instanceof Error ? err.message : 'Could not submit request.');
    }
  };

  return (
    <div className="ym-container py-8 space-y-6">
      <div className="relative h-[340px] rounded-3xl overflow-hidden border border-border">
        <img src={pkg.imageUrl} alt={pkg.title} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[#0B261B]/50" />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 text-white flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <Badge tone="gold" className="bg-cream text-forest">{pkg.durationDays} Days / {pkg.durationNights} Nights · {pkg.destinationName}</Badge>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold">{pkg.title}</h1>
          </div>
          {isAuthenticated && <Button variant="secondary" onClick={handleSaveFav}><Heart className="h-4 w-4 text-red-600" /> Save Package</Button>}
        </div>
      </div>

      {favMsg && <Alert tone="success">{favMsg}</Alert>}
      {customMsg && <Alert tone="success">{customMsg}</Alert>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          <Card className="p-6 space-y-4">
            <h2 className="font-heading text-2xl font-bold text-forest">Package Overview</h2>
            <p className="text-sm"><strong>Stay:</strong> {pkg.hotelDetails}</p>
            <p className="text-sm"><strong>Transport:</strong> {pkg.transportDetails}</p>
            <p className="text-sm"><strong>Included Meals:</strong> {pkg.includedMeals.join(', ')}</p>
            <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-border">
              <div>
                <h4 className="font-semibold text-sm text-emerald-800 mb-2">Inclusions</h4>
                <ul className="space-y-1.5 text-xs text-ink-muted">
                  {pkg.inclusions.map((i) => <li key={i} className="flex gap-2"><Check className="h-4 w-4 text-emerald-700 shrink-0" />{i}</li>)}
                </ul>
              </div>
              <div>
                <h4 className="font-semibold text-sm text-red-800 mb-2">Exclusions</h4>
                <ul className="space-y-1.5 text-xs text-ink-muted">
                  {pkg.exclusions.map((i) => <li key={i} className="flex gap-2"><X className="h-4 w-4 text-red-700 shrink-0" />{i}</li>)}
                </ul>
              </div>
            </div>
          </Card>

          <div className="space-y-3">
            <h2 className="font-heading text-2xl font-bold text-forest">Day-wise Itinerary</h2>
            {pkg.itinerary.map((d) => (
              <Card key={d.dayNumber} className="p-5 flex gap-4">
                <div className="h-10 w-10 rounded-xl bg-forest text-gold font-heading font-bold flex items-center justify-center shrink-0">
                  D{d.dayNumber}
                </div>
                <div className="space-y-1">
                  <h3 className="font-heading font-semibold text-forest">{d.title}</h3>
                  <p className="text-sm text-ink-muted">{d.description}</p>
                  <p className="text-xs font-medium text-gold-dark">Meals: {d.meals}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <Card className="p-6 space-y-4 sticky top-24">
            <DemoBadge label="Demo Package Inventory" />
            <div>
              {pkg.originalPricePaise && <span className="text-sm line-through text-ink-muted block">{formatINR(pkg.originalPricePaise)}</span>}
              <span className="font-heading text-3xl font-bold text-forest">{formatINR(pkg.pricePerPersonPaise)}</span>
              <span className="text-xs text-ink-muted"> / person + {pkg.taxPercent}% GST</span>
            </div>
            <Field label="Start Date">
              <Input type="date" value={travelDate} onChange={(e) => setTravelDate(e.target.value)} />
            </Field>
            <Field label="Travellers" hint={`${pkg.availableSlots} demo slots available`}>
              <Input type="number" min={1} max={12} value={travellers} onChange={(e) => setTravellers(Math.max(1, Number(e.target.value) || 1))} />
            </Field>
            <Button
              variant="accent"
              size="lg"
              className="w-full"
              onClick={() =>
                setCheckout({
                  bookingType: 'package',
                  itemId: pkg._id,
                  title: pkg.title,
                  subtitle: `${pkg.destinationName} · ${pkg.durationDays}D/${pkg.durationNights}N · ${travellers} traveller(s)`,
                  travelDate,
                  defaultPassengerCount: travellers,
                  estimatedBasePaise: pkg.pricePerPersonPaise * travellers,
                  estimatedTaxesPaise: Math.round((pkg.pricePerPersonPaise * travellers * pkg.taxPercent) / 100),
                })
              }
            >
              Book Package
            </Button>
            <Button variant="outline" className="w-full" onClick={() => setCustomOpen(true)}>
              Request Customization
            </Button>
            <p className="text-[11px] text-ink-muted pt-2 border-t border-border"><strong>Cancellation:</strong> {pkg.cancellationPolicy}</p>
          </Card>
        </div>
      </div>

      <Modal open={customOpen} title="Request Package Customization" onClose={() => setCustomOpen(false)}>
        <form onSubmit={handleCustomize} className="space-y-4">
          <Field label="Mobile Number">
            <Input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} required />
          </Field>
          <Field label="What would you like to customize?">
            <textarea
              required
              minLength={10}
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Pure Jain meals, extra night in Munnar, senior-friendly pace..."
              className="w-full rounded-xl border border-border p-3 text-sm"
            />
          </Field>
          <Button type="submit" variant="primary" className="w-full">Submit Request</Button>
        </form>
      </Modal>

      <BookingCheckoutModal open={Boolean(checkout)} onClose={() => setCheckout(null)} payload={checkout} />
    </div>
  );
}
