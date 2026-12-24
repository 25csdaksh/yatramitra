import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  Calendar,
  Compass,
  Heart,
  MapPin,
  Palmtree,
  Search,
  Sparkles,
  Star,
  Utensils,
  Wallet,
} from 'lucide-react';
import { formatINR, VIBES, type DestinationDTO } from '@yatra-mitra/shared';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { apiRequest } from '../lib/api';
import { DestinationMap } from '../components/ui/DestinationMap';
import { Alert, Badge, Button, Card, EmptyState, Input, Select, Skeleton } from '../components/ui/Primitives';

export function DestinationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const latestParamsRef = useRef(searchParams);
  useEffect(() => {
    latestParamsRef.current = searchParams;
  }, [searchParams]);
  const [searchInput, setSearchInput] = useState(searchParams.get('search') ?? '');
  const debouncedSearch = useDebounce(searchInput, 350);

  const vibe = searchParams.get('vibe') ?? '';
  const region = searchParams.get('region') ?? '';
  const maxBudget = searchParams.get('maxBudget') ?? '';
  const sort = searchParams.get('sort') ?? '';

  useEffect(() => {
    setSearchParams((prev) => {
      const current = prev.get('search') ?? '';
      const trimmed = debouncedSearch.trim();
      if (trimmed === current) return prev;
      const next = new URLSearchParams(prev);
      if (trimmed) next.set('search', trimmed);
      else next.delete('search');
      return next;
    }, { replace: true });
  }, [debouncedSearch, setSearchParams]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['destinations', 'list', searchParams.toString()],
    queryFn: () =>
      apiRequest<DestinationDTO[]>('/destinations', {
        query: {
          search: searchParams.get('search') ?? undefined,
          vibe: vibe || undefined,
          region: region || undefined,
          maxBudget: maxBudget || undefined,
          sort: sort || undefined,
          limit: 24,
        },
      }),
  });

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(latestParamsRef.current);
    if (val) next.set(key, val);
    else next.delete(key);
    latestParamsRef.current = next;
    setSearchParams(next);
  };

  return (
    <div className="ym-container py-10 space-y-6">
      <div className="space-y-2">
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-forest">Explore Indian Destinations</h1>
        <p className="text-sm text-ink-muted">Filter by vibe, region, and starting budget — every card features authentic destination photography.</p>
      </div>

      <Card className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-12 items-center">
        <div className="lg:col-span-4 relative">
          <Search className="h-4 w-4 text-ink-muted absolute left-3.5 top-3" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search Goa, Ladakh, Kerala, Varanasi..."
            className="pl-10"
            aria-label="Search destinations"
          />
        </div>
        <div className="lg:col-span-2">
          <Select aria-label="Filter by vibe" value={vibe} onChange={(e) => updateParam('vibe', e.target.value)}>
            <option value="">All Vibes</option>
            {VIBES.map((v) => <option key={v} value={v}>{v.charAt(0).toUpperCase() + v.slice(1)}</option>)}
          </Select>
        </div>
        <div className="lg:col-span-2">
          <Select aria-label="Filter by region" value={region} onChange={(e) => updateParam('region', e.target.value)}>
            <option value="">All Regions</option>
            <option value="North India">North India</option>
            <option value="South India">South India</option>
            <option value="West India">West India</option>
          </Select>
        </div>
        <div className="lg:col-span-2">
          <Select aria-label="Filter by max budget" value={maxBudget} onChange={(e) => updateParam('maxBudget', e.target.value)}>
            <option value="">Any Budget</option>
            <option value="8000">Under ₹8,000</option>
            <option value="12000">Under ₹12,000</option>
            <option value="18000">Under ₹18,000</option>
          </Select>
        </div>
        <div className="lg:col-span-2">
          <Select aria-label="Sort destinations" value={sort} onChange={(e) => updateParam('sort', e.target.value)}>
            <option value="">Sort: Popular</option>
            <option value="budget_asc">Lowest Budget</option>
            <option value="rating">Highest Rated</option>
            <option value="name">Name (A–Z)</option>
          </Select>
        </div>
      </Card>

      {error && <Alert tone="error">Could not load destinations. Please try again.</Alert>}

      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-2xl" />)}
        </div>
      ) : (data?.data ?? []).length === 0 ? (
        <EmptyState
          title="No destinations matched"
          description="Try clearing your vibe, region, or budget filter."
          action={<Button onClick={() => { setSearchInput(''); setSearchParams({}); }}>Reset filters</Button>}
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.data ?? []).map((dest) => (
            <Link key={dest._id} to={`/destinations/${dest.slug}`} className="group bg-white border border-border rounded-2xl overflow-hidden hover:shadow-md transition flex flex-col">
              <div className="relative aspect-[4/3] overflow-hidden">
                <img src={dest.imageUrl} alt={dest.name} loading="lazy" className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                <Badge tone="cream" className="absolute bottom-3 left-3">{dest.region}</Badge>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-heading text-xl font-semibold text-forest">{dest.name}</h2>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-forest"><Star className="h-3.5 w-3.5 fill-gold text-gold" />{dest.rating}</span>
                  </div>
                  <p className="text-xs text-ink-muted flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-gold-dark" />{dest.state} · Best {dest.bestTimeToVisit}</p>
                  <p className="text-sm text-ink-muted line-clamp-2 pt-1">{dest.tagline}</p>
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {dest.vibes.slice(0, 3).map((v) => <Badge key={v} tone="neutral">{v}</Badge>)}
                  </div>
                </div>
                <div className="pt-3 border-t border-border flex items-center justify-between">
                  <span className="text-xs text-ink-muted">{dest.idealDurationDays} ideal days</span>
                  <span className="font-heading font-bold text-forest">{formatINR(dest.startingBudgetPaise)} <span className="text-xs font-normal text-ink-muted">est.</span></span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function DestinationDetailPage() {
  const { isAuthenticated } = useAuth();
  const { slug = '' } = useParams();
  const [favMsg, setFavMsg] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['destination-detail', slug],
    queryFn: () =>
      apiRequest<{
        destination: DestinationDTO & { localFoods?: string[] };
        hotels: { _id: string; slug: string; name: string; startingPricePaise: number; images: string[]; guestRating: number }[];
        packages: { _id: string; slug: string; title: string; pricePerPersonPaise: number; durationDays: number; imageUrl: string }[];
        reviews: { _id: string; userName: string; rating: number; title: string; comment: string }[];
      }>(`/destinations/${slug}`),
  });

  const { data: nearbyData } = useQuery({
    queryKey: ['destinations', 'nearby', data?.data?.destination?.region],
    enabled: Boolean(data?.data?.destination?.region),
    queryFn: () =>
      apiRequest<DestinationDTO[]>('/destinations', {
        query: { region: data!.data.destination.region, limit: 4 },
      }),
  });

  if (isLoading) return <div className="ym-container py-10 space-y-4"><Skeleton className="h-80 w-full rounded-3xl" /><Skeleton className="h-48 w-full" /></div>;
  if (error || !data?.data) return <div className="ym-container py-12"><Alert tone="error">Destination not found.</Alert></div>;

  const { destination, hotels, packages, reviews } = data.data;
  const nearby = (nearbyData?.data ?? []).filter((d) => d.slug !== destination.slug).slice(0, 3);
  const galleryImages = [destination.imageUrl, ...hotels.map((h) => h.images[0]).filter(Boolean)].slice(0, 3);

  const saveFavorite = async () => {
    try {
      const res = await apiRequest('/favorites', {
        method: 'POST',
        body: JSON.stringify({
          itemType: 'destination',
          itemId: destination._id,
          title: destination.name,
          subtitle: destination.state,
          imageUrl: destination.imageUrl,
          slug: destination.slug,
          pricePaise: destination.startingBudgetPaise,
        }),
      });
      setFavMsg(res.message ?? 'Saved!');
    } catch (err) {
      setFavMsg(err instanceof Error ? err.message : 'Sign in to save favorites.');
    }
  };

  return (
    <div className="ym-container py-8 space-y-8">
      <div className="relative h-[360px] rounded-3xl overflow-hidden border border-border">
        <img src={destination.imageUrl} alt={destination.name} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[#0B261B]/50" />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <Badge tone="gold" className="bg-cream text-forest">{destination.region} · {destination.state}</Badge>
            <h1 className="font-heading text-4xl font-bold">{destination.name}</h1>
            <p className="text-cream/90 max-w-2xl text-sm sm:text-base">{destination.tagline}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isAuthenticated && (
              <Button variant="secondary" onClick={saveFavorite}><Heart className="h-4 w-4 text-red-600" /> Save</Button>
            )}
            <Link to={`/trip-planner?destination=${encodeURIComponent(destination.name)}`}>
              <Button variant="accent"><Sparkles className="h-4 w-4" /> Plan This Trip</Button>
            </Link>
          </div>
        </div>
      </div>

      {favMsg && <Alert tone="success">{favMsg}</Alert>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          <Card className="p-6 space-y-4">
            <h2 className="font-heading text-2xl font-bold text-forest">About {destination.name}</h2>
            <p className="text-sm text-ink-muted leading-relaxed">{destination.description}</p>
            <div className="grid sm:grid-cols-3 gap-3 pt-2">
              <div className="p-3.5 rounded-xl bg-muted border border-border">
                <span className="text-xs text-ink-muted flex items-center gap-1"><Calendar className="h-3.5 w-3.5 text-forest" /> Best Time</span>
                <p className="font-semibold text-forest mt-1">{destination.bestTimeToVisit}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-muted border border-border">
                <span className="text-xs text-ink-muted flex items-center gap-1"><Compass className="h-3.5 w-3.5 text-forest" /> Recommended Stay</span>
                <p className="font-semibold text-forest mt-1">{destination.idealDurationDays} Days</p>
              </div>
              <div className="p-3.5 rounded-xl bg-muted border border-border">
                <span className="text-xs text-ink-muted flex items-center gap-1"><Wallet className="h-3.5 w-3.5 text-forest" /> Est. Budget</span>
                <p className="font-semibold text-forest mt-1">{formatINR(destination.startingBudgetPaise)} ({formatINR(destination.averageDailyCostPaise)}/day)</p>
              </div>
            </div>
          </Card>

          {/* Gallery */}
          {galleryImages.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-heading text-xl font-semibold text-forest">Destination & Stay Gallery</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                {galleryImages.map((img, i) => (
                  <div key={i} className="aspect-[4/3] rounded-2xl overflow-hidden border border-border">
                    <img src={img} alt={`${destination.name} view ${i + 1}`} loading="lazy" className="h-full w-full object-cover" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Attractions & Activities */}
          <Card className="p-6 space-y-3">
            <h3 className="font-heading text-xl font-semibold text-forest">Popular Attractions & Activities</h3>
            <div className="flex flex-wrap gap-2">
              {destination.highlights.map((h) => <Badge key={h} tone="cream">{h}</Badge>)}
            </div>
            {destination.localFoods && destination.localFoods.length > 0 && (
              <div className="pt-4 border-t border-border space-y-2">
                <h4 className="text-sm font-semibold text-forest flex items-center gap-1.5"><Utensils className="h-4 w-4 text-gold-dark" /> Local Culinary Picks</h4>
                <div className="flex flex-wrap gap-2">
                  {destination.localFoods.map((f) => <Badge key={f} tone="neutral">{f}</Badge>)}
                </div>
              </div>
            )}
          </Card>

          {hotels.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-heading text-xl font-semibold text-forest flex items-center gap-2"><Building2 className="h-5 w-5 text-gold-dark" /> Nearby Stays in {destination.name}</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                {hotels.map((h) => (
                  <Link key={h._id} to={`/hotels/${h.slug}`} className="bg-white border border-border rounded-2xl p-4 flex gap-3 hover:border-forest transition">
                    <img src={h.images[0]} alt={h.name} className="h-20 w-24 rounded-xl object-cover shrink-0" />
                    <div className="min-w-0">
                      <h4 className="font-semibold text-forest truncate">{h.name}</h4>
                      <p className="text-xs text-ink-muted">★ {h.guestRating}</p>
                      <p className="font-heading font-bold text-forest mt-2">{formatINR(h.startingPricePaise)} <span className="text-xs font-normal text-ink-muted">/ night</span></p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {packages.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-heading text-xl font-semibold text-forest flex items-center gap-2"><Palmtree className="h-5 w-5 text-gold-dark" /> Related Holiday Packages</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                {packages.map((p) => (
                  <Link key={p._id} to={`/packages/${p.slug}`} className="bg-white border border-border rounded-2xl p-4 flex gap-3 hover:border-forest transition">
                    <img src={p.imageUrl} alt={p.title} className="h-20 w-24 rounded-xl object-cover shrink-0" />
                    <div className="min-w-0">
                      <h4 className="font-semibold text-forest line-clamp-1">{p.title}</h4>
                      <p className="text-xs text-ink-muted">{p.durationDays} Days</p>
                      <p className="font-heading font-bold text-forest mt-2">{formatINR(p.pricePerPersonPaise)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {nearby.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-heading text-xl font-semibold text-forest">Nearby Destinations in {destination.region}</h3>
              <div className="grid gap-4 sm:grid-cols-3">
                {nearby.map((nd) => (
                  <Link key={nd._id} to={`/destinations/${nd.slug}`} className="bg-white border border-border rounded-2xl overflow-hidden hover:border-forest transition">
                    <img src={nd.imageUrl} alt={nd.name} loading="lazy" className="h-28 w-full object-cover" />
                    <div className="p-3">
                      <h4 className="font-heading font-semibold text-forest">{nd.name}</h4>
                      <p className="text-xs text-ink-muted">From {formatINR(nd.startingBudgetPaise)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-5">
          <Card className="p-5 space-y-3">
            <h3 className="font-heading font-semibold text-forest">Location Map (OpenStreetMap)</h3>
            <DestinationMap lat={destination.coordinates.lat} lng={destination.coordinates.lng} label={`${destination.name}, ${destination.state}`} />
            <div className="text-xs text-ink-muted space-y-1">
              {destination.nearestAirport && <p><strong>Airport:</strong> {destination.nearestAirport}</p>}
              {destination.nearestStation && <p><strong>Rail Hub:</strong> {destination.nearestStation}</p>}
            </div>
          </Card>

          {reviews.length > 0 && (
            <Card className="p-5 space-y-3">
              <h3 className="font-heading font-semibold text-forest">Traveller Reviews</h3>
              {reviews.map((r) => (
                <div key={r._id} className="pb-3 border-b last:border-0 last:pb-0 border-border space-y-1">
                  <p className="text-xs font-semibold text-forest">{r.title} · ★ {r.rating}</p>
                  <p className="text-xs text-ink-muted">{r.comment}</p>
                  <p className="text-[11px] text-ink-muted/80">{r.userName}</p>
                </div>
              ))}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
