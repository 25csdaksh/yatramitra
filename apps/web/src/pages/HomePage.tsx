import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  Bus,
  Calculator,
  Car,
  CheckCircle2,
  Compass,
  MapPin,
  Palmtree,
  Plane,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  TrainFront,
  Wallet,
} from 'lucide-react';
import { formatINR, type DestinationDTO, type TravelCategory } from '@yatra-mitra/shared';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { Alert, Badge, Button, Card, DemoBadge, Input, Skeleton } from '../components/ui/Primitives';

interface CategoryItem {
  _id: string;
  slug: string;
  name: string;
  description: string;
  vibe: string;
  imageUrl: string;
}

interface PackageItem {
  _id: string;
  slug: string;
  title: string;
  destinationName: string;
  durationDays: number;
  durationNights: number;
  imageUrl: string;
  pricePerPersonPaise: number;
  originalPricePaise?: number;
  rating: number;
  categories: string[];
}

interface CouponItem {
  _id: string;
  code: string;
  title: string;
  description?: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
}

interface ReviewItem {
  _id: string;
  userName: string;
  rating: number;
  title: string;
  comment: string;
}

const CATEGORIES: { id: TravelCategory; label: string; icon: typeof Plane; path: string }[] = [
  { id: 'flights', label: 'Flights', icon: Plane, path: '/flights' },
  { id: 'hotels', label: 'Hotels', icon: Building2, path: '/hotels' },
  { id: 'trains', label: 'Trains', icon: TrainFront, path: '/trains' },
  { id: 'buses', label: 'Buses', icon: Bus, path: '/buses' },
  { id: 'cabs', label: 'Cabs', icon: Car, path: '/cabs' },
  { id: 'packages', label: 'Holiday Packages', icon: Palmtree, path: '/packages' },
];

export default function HomePage() {
  const { t } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<TravelCategory>('hotels');
  const [fromCity, setFromCity] = useState('Ahmedabad');
  const [toCity, setToCity] = useState('Goa');
  const [travelDate, setTravelDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [travellers, setTravellers] = useState(2);

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [newsletterMsg, setNewsletterMsg] = useState('');

  const { data: popularDests, isLoading: destLoading } = useQuery({
    queryKey: ['destinations', 'popular'],
    queryFn: () => apiRequest<DestinationDTO[]>('/destinations', { query: { isPopular: true, limit: 8 } }),
  });

  const { data: vibesData } = useQuery({
    queryKey: ['destinations', 'categories'],
    queryFn: () => apiRequest<CategoryItem[]>('/destinations/categories'),
  });

  const { data: trendingPackages, isLoading: pkgLoading } = useQuery({
    queryKey: ['packages', 'trending'],
    queryFn: () => apiRequest<PackageItem[]>('/packages', { query: { isTrending: true, limit: 4 } }),
  });

  const { data: couponsData } = useQuery({
    queryKey: ['coupons'],
    queryFn: () => apiRequest<CouponItem[]>('/coupons'),
  });

  const { data: reviewsData } = useQuery({
    queryKey: ['reviews', 'home'],
    queryFn: () => apiRequest<ReviewItem[]>('/reviews', { query: { targetType: 'destination' } }),
  });

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    const sp = new URLSearchParams();
    if (activeTab === 'hotels') {
      if (toCity) sp.set('destination', toCity);
      sp.set('checkIn', travelDate);
      sp.set('adults', String(travellers));
      navigate(`/hotels?${sp.toString()}`);
    } else if (activeTab === 'flights') {
      if (fromCity) sp.set('from', fromCity);
      if (toCity) sp.set('to', toCity);
      sp.set('departureDate', travelDate);
      sp.set('adults', String(travellers));
      navigate(`/flights?${sp.toString()}`);
    } else if (activeTab === 'trains') {
      if (fromCity) sp.set('from', fromCity);
      if (toCity) sp.set('to', toCity);
      sp.set('journeyDate', travelDate);
      navigate(`/trains?${sp.toString()}`);
    } else if (activeTab === 'buses') {
      if (fromCity) sp.set('from', fromCity);
      if (toCity) sp.set('to', toCity);
      sp.set('journeyDate', travelDate);
      navigate(`/buses?${sp.toString()}`);
    } else if (activeTab === 'cabs') {
      if (fromCity) sp.set('pickupCity', fromCity);
      if (toCity) sp.set('dropCity', toCity);
      navigate(`/cabs?${sp.toString()}`);
    } else {
      if (toCity) sp.set('destination', toCity);
      navigate(`/packages?${sp.toString()}`);
    }
  };

  const handleNewsletter = async (e: FormEvent) => {
    e.preventDefault();
    setNewsletterStatus('loading');
    try {
      const res = await apiRequest<{ subscribed: boolean }>('/newsletter/subscribe', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail }),
      });
      setNewsletterStatus('success');
      setNewsletterMsg(res.message ?? 'Subscribed successfully!');
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterStatus('error');
      setNewsletterMsg(err instanceof Error ? err.message : 'Please enter a valid email address.');
    }
  };

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="relative min-h-[560px] flex items-center overflow-hidden bg-forest-dark">
        <img
          src="/images/hero-himalayas.jpg"
          alt="Golden hour over the Indian Himalayas valley"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-80"
        />
        <div className="absolute inset-0 bg-[#0B261B]/60" />

        <div className="relative z-10 ym-container py-16 lg:py-20 w-full space-y-8">
          <div className="max-w-2xl space-y-4">
            <Badge tone="gold" className="bg-cream/95 text-forest border-gold/40">
              <Compass className="h-3.5 w-3.5 text-gold-dark" />
              {t.hero.badge}
            </Badge>
            <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.08]">
              {t.hero.heading}
            </h1>
            <p className="text-base sm:text-lg text-cream/90 leading-relaxed max-w-xl">
              {t.hero.subtitle}
            </p>
          </div>

          {/* Main Travel Search Interface */}
          <Card className="p-4 sm:p-5 bg-white/98 border-border shadow-xl max-w-5xl">
            <div className="flex flex-wrap items-center gap-1.5 pb-4 border-b border-border" role="tablist" aria-label="Travel search category">
              {CATEGORIES.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={activeTab === id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    activeTab === id
                      ? 'bg-forest text-white shadow-sm'
                      : 'text-ink-muted hover:bg-cream hover:text-forest'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>

            <form onSubmit={handleHeroSearch} className="pt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-12 items-end">
              {activeTab !== 'hotels' && activeTab !== 'packages' && (
                <div className="lg:col-span-3">
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">
                    {activeTab === 'cabs' ? 'Pickup City' : 'From'}
                  </label>
                  <Input
                    value={fromCity}
                    onChange={(e) => setFromCity(e.target.value)}
                    placeholder="e.g. Ahmedabad, DEL"
                  />
                </div>
              )}

              <div className={activeTab === 'hotels' || activeTab === 'packages' ? 'lg:col-span-5' : 'lg:col-span-3'}>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">
                  {activeTab === 'hotels' ? 'Destination or Hotel' : activeTab === 'cabs' ? 'Drop Location' : 'To / Destination'}
                </label>
                <Input
                  value={toCity}
                  onChange={(e) => setToCity(e.target.value)}
                  placeholder="Goa, Manali, Udaipur..."
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">
                  {activeTab === 'hotels' ? 'Check-in' : 'Travel Date'}
                </label>
                <Input type="date" value={travelDate} onChange={(e) => setTravelDate(e.target.value)} />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">
                  Travellers
                </label>
                <Input
                  type="number"
                  min={1}
                  max={12}
                  value={travellers}
                  onChange={(e) => setTravellers(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>

              <div className="lg:col-span-2">
                <Button type="submit" variant="accent" size="lg" className="w-full h-[42px]">
                  <Search className="h-4 w-4" />
                  {t.hero.searchButton}
                </Button>
              </div>
            </form>

            <div className="mt-3 pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <DemoBadge label="Demo Mode" />
                {t.hero.demoNote}
              </span>
              <Link to="/trip-planner" className="font-semibold text-forest hover:text-gold-dark inline-flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-gold-dark" />
                Try AI Budget Planner
              </Link>
            </div>
          </Card>
        </div>
      </section>

      {/* 2. Quick Travel Category Strip */}
      <section className="ym-container py-10">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {CATEGORIES.map(({ id, label, icon: Icon, path }) => (
            <Link
              key={id}
              to={path}
              className="group flex items-center gap-3 p-4 rounded-2xl bg-white border border-border hover:border-forest hover:shadow-sm transition"
            >
              <div className="h-10 w-10 rounded-xl bg-cream text-forest group-hover:bg-forest group-hover:text-gold flex items-center justify-center transition shrink-0">
                <Icon className="h-5 w-5" />
              </div>
              <span className="text-sm font-semibold text-ink group-hover:text-forest">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Popular Destinations */}
      <section className="ym-container py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-heading text-3xl font-bold text-forest">{t.sections.popularDestinations}</h2>
            <p className="text-sm text-ink-muted">{t.sections.popularSubtitle}</p>
          </div>
          <Link to="/destinations" className="inline-flex items-center gap-1 text-sm font-semibold text-forest hover:text-gold-dark">
            View all destinations <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {destLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-72 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(popularDests?.data ?? []).map((dest) => (
              <Link
                key={dest._id}
                to={`/destinations/${dest.slug}`}
                className="group bg-white border border-border rounded-2xl overflow-hidden hover:shadow-md hover:border-forest/30 transition flex flex-col"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-cream">
                  <img
                    src={dest.imageUrl}
                    alt={`${dest.name}, ${dest.state}`}
                    loading="lazy"
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/95 text-xs font-semibold text-forest shadow-sm">
                    <Star className="h-3 w-3 fill-gold text-gold" />
                    {dest.rating.toFixed(1)}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="font-heading text-lg font-semibold text-forest">{dest.name}</h3>
                    <p className="text-xs text-ink-muted flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3.5 w-3.5 text-gold-dark" />
                      {dest.state} · {dest.bestTimeToVisit}
                    </p>
                    <p className="text-xs text-ink-muted mt-2 line-clamp-2">{dest.tagline}</p>
                  </div>
                  <div className="pt-2.5 border-t border-border/70 flex items-center justify-between">
                    <span className="text-xs text-ink-muted">Est. from</span>
                    <span className="font-heading font-bold text-forest">{formatINR(dest.startingBudgetPaise)}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 4. Explore by Vibes */}
      <section className="bg-cream/65 border-y border-border py-14 my-8">
        <div className="ym-container space-y-6">
          <div className="space-y-1">
            <h2 className="font-heading text-3xl font-bold text-forest">{t.sections.exploreByVibes}</h2>
            <p className="text-sm text-ink-muted">Filter real Indian regions around how you actually want to travel.</p>
          </div>
          <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
            {(vibesData?.data ?? []).map((cat) => (
              <Link
                key={cat._id}
                to={`/destinations?vibe=${cat.vibe}`}
                className="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-border shadow-sm"
              >
                <img
                  src={cat.imageUrl}
                  alt={cat.name}
                  loading="lazy"
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-[#0B261B]/45 group-hover:bg-[#0B261B]/55 transition" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <h3 className="font-heading text-lg font-bold">{cat.name}</h3>
                  <p className="text-xs text-cream/85 line-clamp-1">{cat.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Trending Holiday Packages */}
      <section className="ym-container py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-heading text-3xl font-bold text-forest">{t.sections.trendingPackages}</h2>
            <p className="text-sm text-ink-muted">Thoughtfully paced itineraries with clear inclusions, exclusions, and cancellation rules.</p>
          </div>
          <Link to="/packages" className="inline-flex items-center gap-1 text-sm font-semibold text-forest hover:text-gold-dark">
            Explore all packages <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {pkgLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-2xl" />)}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(trendingPackages?.data ?? []).map((pkg) => (
              <Link
                key={pkg._id}
                to={`/packages/${pkg.slug}`}
                className="group bg-white border border-border rounded-2xl overflow-hidden hover:shadow-md transition flex flex-col"
              >
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img
                    src={pkg.imageUrl}
                    alt={pkg.title}
                    loading="lazy"
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <Badge tone="forest" className="absolute top-3 left-3">
                    {pkg.durationDays}D / {pkg.durationNights}N
                  </Badge>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-gold-dark uppercase tracking-wide">{pkg.destinationName}</p>
                    <h3 className="font-heading text-base font-semibold text-forest leading-snug">{pkg.title}</h3>
                  </div>
                  <div className="pt-2.5 border-t border-border/70 flex items-end justify-between">
                    <div>
                      {pkg.originalPricePaise && (
                        <span className="block text-xs line-through text-ink-muted">{formatINR(pkg.originalPricePaise)}</span>
                      )}
                      <span className="font-heading text-lg font-bold text-forest">{formatINR(pkg.pricePerPersonPaise)}</span>
                      <span className="text-[11px] text-ink-muted"> / person</span>
                    </div>
                    <span className="text-xs font-semibold text-forest group-hover:text-gold-dark">Details →</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 6. Best Travel Deals */}
      <section className="ym-container py-10 space-y-5">
        <div className="space-y-1">
          <h2 className="font-heading text-3xl font-bold text-forest">{t.sections.bestDeals}</h2>
          <p className="text-sm text-ink-muted">Validated server-side at checkout — no bait-and-switch totals.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(couponsData?.data ?? []).map((coupon) => (
            <Card key={coupon._id} className="p-5 flex flex-col justify-between gap-4 border-dashed border-gold/55 bg-cream/35">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-forest uppercase tracking-wider">
                  <Tag className="h-3.5 w-3.5 text-gold-dark" />
                  {coupon.code}
                </span>
                <h3 className="font-heading text-base font-semibold text-forest">{coupon.title}</h3>
                {coupon.description && <p className="text-xs text-ink-muted">{coupon.description}</p>}
              </div>
              <div className="text-xs font-semibold text-forest/80">
                Apply <code className="px-2 py-0.5 rounded bg-white border border-border text-forest">{coupon.code}</code> during booking
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* 7. AI Trip Planner Promotion */}
      <section className="ym-container py-10">
        <div className="rounded-3xl bg-forest text-white p-8 sm:p-12 grid gap-8 lg:grid-cols-12 items-center overflow-hidden relative">
          <div className="lg:col-span-7 space-y-4">
            <Badge tone="gold" className="bg-gold text-forest-dark border-0">
              <Sparkles className="h-3.5 w-3.5" />
              Signature Feature
            </Badge>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold leading-tight">{t.sections.plannerTitle}</h2>
            <p className="text-cream/85 text-sm sm:text-base leading-relaxed max-w-2xl">
              {t.sections.plannerSubtitle}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/trip-planner">
                <Button variant="accent" size="lg">
                  <Sparkles className="h-4 w-4" />
                  {t.sections.plannerCta}
                </Button>
              </Link>
              <Link to="/destinations">
                <Button variant="outline" size="lg" className="bg-white/10 text-white border-white/25 hover:bg-white/20">
                  Browse Destinations
                </Button>
              </Link>
            </div>
          </div>
          <div className="lg:col-span-5 bg-white/10 border border-white/15 rounded-2xl p-6 space-y-3">
            <p className="text-xs uppercase tracking-wider text-gold font-semibold">Sample ₹15,000 Split (Illustrative)</p>
            {[
              ['Transport', '₹3,000', 20],
              ['Accommodation', '₹4,200', 28],
              ['Food (Veg / Jain / Custom)', '₹2,250', 15],
              ['Activities & Sightseeing', '₹2,100', 14],
              ['Local Travel', '₹1,350', 9],
              ['Emergency Buffer', '₹2,100', 14],
            ].map(([label, val, pct]) => (
              <div key={label as string} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-cream/90">{label}</span>
                  <span className="font-semibold text-white">{val}</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div className="h-full bg-gold rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Why Choose Yatra Mitra */}
      <section className="ym-container py-10 space-y-6">
        <h2 className="font-heading text-3xl font-bold text-forest text-center">{t.sections.whyChoose}</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Calculator, title: 'Realistic Budgets', desc: 'Feasibility warnings and emergency buffer planning before you spend a rupee.' },
            { icon: ShieldCheck, title: 'Server-Verified Pricing', desc: 'Totals, coupons, taxes, and seat locks are calculated strictly on our backend.' },
            { icon: Wallet, title: 'Built for India (INR)', desc: 'Clear ₹ paise-accurate invoices, UPI-ready Razorpay test mode, and IST timings.' },
            { icon: CheckCircle2, title: 'Transparent Status', desc: 'Demo inventory and test payments are clearly labelled — zero misleading claims.' },
          ].map(({ icon: Icon, title, desc }) => (
            <Card key={title} className="p-6 space-y-3">
              <div className="h-11 w-11 rounded-xl bg-cream text-forest flex items-center justify-center">
                <Icon className="h-5 w-5 text-gold-dark" />
              </div>
              <h3 className="font-heading text-lg font-semibold text-forest">{title}</h3>
              <p className="text-sm text-ink-muted leading-relaxed">{desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* 9. Testimonials */}
      <section className="ym-container py-10 space-y-6">
        <h2 className="font-heading text-3xl font-bold text-forest">{t.sections.testimonials}</h2>
        <div className="grid gap-5 md:grid-cols-3">
          {(reviewsData?.data ?? []).slice(0, 3).map((r) => (
            <Card key={r._id} className="p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center gap-0.5 text-gold">
                  {Array.from({ length: r.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-gold" />
                  ))}
                </div>
                <h3 className="font-heading font-semibold text-forest">{r.title}</h3>
                <p className="text-sm text-ink-muted leading-relaxed">“{r.comment}”</p>
              </div>
              <p className="text-xs font-semibold text-ink pt-3 border-t border-border/70">{r.userName}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* 10. Newsletter */}
      <section className="ym-container py-10">
        <Card className="p-8 sm:p-10 bg-cream border-cream-dark flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-lg">
            <h2 className="font-heading text-2xl font-bold text-forest">{t.sections.newsletterTitle}</h2>
            <p className="text-sm text-ink-muted">Seasonal route notes, off-peak destination ideas, and honest coupon drops. No spam.</p>
          </div>
          <form onSubmit={handleNewsletter} className="w-full md:w-auto flex flex-col sm:flex-row gap-2.5">
            <Input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="you@example.com"
              className="sm:w-72"
            />
            <Button type="submit" variant="primary" loading={newsletterStatus === 'loading'}>
              Subscribe
            </Button>
          </form>
        </Card>
        {newsletterStatus !== 'idle' && newsletterMsg && (
          <div className="mt-3">
            <Alert tone={newsletterStatus === 'success' ? 'success' : 'error'}>{newsletterMsg}</Alert>
          </div>
        )}
      </section>
    </div>
  );
}
