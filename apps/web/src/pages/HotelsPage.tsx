import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Building2, Check, MapPin, Search, Star } from 'lucide-react';
import { formatINR } from '@yatra-mitra/shared';
import { apiRequest } from '../lib/api';
import { BookingCheckoutModal, type CheckoutPayload } from '../components/booking/BookingCheckoutModal';
import { DestinationMap } from '../components/ui/DestinationMap';
import { Alert, Badge, Button, Card, DemoBadge, EmptyState, Input, Select, Skeleton } from '../components/ui/Primitives';

interface HotelItem {
  _id: string;
  slug: string;
  name: string;
  city: string;
  state: string;
  address: string;
  propertyType: string;
  starRating: number;
  guestRating: number;
  reviewCount: number;
  distanceFromCenterKm: number;
  description: string;
  images: string[];
  amenities: string[];
  cancellationPolicy: string;
  coordinates: { lat: number; lng: number };
  startingPricePaise: number;
}

interface HotelRoomItem {
  _id: string;
  name: string;
  description: string;
  bedType: string;
  maxAdults: number;
  maxChildren: number;
  sizeSqFt: number;
  pricePerNightPaise: number;
  taxPercent: number;
  amenities: string[];
  breakfastIncluded: boolean;
  isRefundable: boolean;
  availableUnits: number;
  nightsCount: number;
}

export function HotelsPage() {
  const [sp, setSp] = useSearchParams();
  const [destination, setDestination] = useState(sp.get('destination') ?? '');
  const [checkIn, setCheckIn] = useState(sp.get('checkIn') ?? new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [checkOut, setCheckOut] = useState(sp.get('checkOut') ?? new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10));
  const [rooms, setRooms] = useState(Number(sp.get('rooms') ?? 1));
  const [adults, setAdults] = useState(Number(sp.get('adults') ?? 2));
  const [maxPrice, setMaxPrice] = useState('');
  const [starRating, setStarRating] = useState('');
  const [propertyType, setPropertyType] = useState('');
  const [amenity, setAmenity] = useState('');
  const [minGuestRating, setMinGuestRating] = useState('');
  const [sort, setSort] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['hotels', sp.toString(), maxPrice, starRating, propertyType, amenity, minGuestRating, sort],
    queryFn: () =>
      apiRequest<HotelItem[]>('/hotels', {
        query: {
          destination: sp.get('destination') ?? undefined,
          maxPrice: maxPrice || undefined,
          starRating: starRating || undefined,
          propertyType: propertyType || undefined,
          amenity: amenity || undefined,
          minGuestRating: minGuestRating || undefined,
          sort: sort || undefined,
          limit: 24,
        },
      }),
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (destination) next.set('destination', destination);
    next.set('checkIn', checkIn);
    next.set('checkOut', checkOut);
    next.set('rooms', String(rooms));
    next.set('adults', String(adults));
    setSp(next);
  };

  return (
    <div className="ym-container py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-forest flex items-center gap-2.5">
            <Building2 className="h-7 w-7 text-gold-dark" /> Hotels & Stays
          </h1>
          <p className="text-sm text-ink-muted">Atomic date-based room inventory prevents double bookings.</p>
        </div>
        <DemoBadge label="Demo Hotel Inventory" />
      </div>

      <Card className="p-5">
        <form onSubmit={handleSearch} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12 items-end">
          <label className="lg:col-span-4 block">
            <span className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Destination</span>
            <Input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Goa, Manali, Udaipur, Jaipur..." />
          </label>
          <label className="lg:col-span-2 block">
            <span className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Check-in</span>
            <Input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
          </label>
          <label className="lg:col-span-2 block">
            <span className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Check-out</span>
            <Input type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
          </label>
          <label className="lg:col-span-1 block">
            <span className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Rooms</span>
            <Input type="number" min={1} max={10} value={rooms} onChange={(e) => setRooms(Math.max(1, Number(e.target.value)))} />
          </label>
          <label className="lg:col-span-1 block">
            <span className="text-[11px] font-semibold uppercase text-ink-muted block mb-1">Adults</span>
            <Input type="number" min={1} max={20} value={adults} onChange={(e) => setAdults(Math.max(1, Number(e.target.value)))} />
          </label>
          <div className="lg:col-span-2">
            <Button type="submit" variant="accent" className="w-full h-[42px]"><Search className="h-4 w-4" /> Search Stays</Button>
          </div>
        </form>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-3 p-5 space-y-4 h-fit">
          <h3 className="font-heading font-semibold text-forest">Filters</h3>
          <label className="block">
            <span className="text-xs font-semibold text-ink-muted block mb-1">Max Price / Night (₹)</span>
            <Input type="number" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="e.g. 6000" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-muted block mb-1">Star Rating</span>
            <Select value={starRating} onChange={(e) => setStarRating(e.target.value)}>
              <option value="">Any Stars</option>
              <option value="5">5 Star</option>
              <option value="4">4 Star & up</option>
              <option value="3">3 Star & up</option>
            </Select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-muted block mb-1">Property Type</span>
            <Select value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
              <option value="">All Types</option>
              <option value="hotel">Hotel</option>
              <option value="resort">Resort</option>
              <option value="heritage">Heritage Haveli</option>
              <option value="boutique">Boutique Lodge</option>
              <option value="homestay">Homestay</option>
              <option value="hostel">Wellness Hostel</option>
            </Select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-muted block mb-1">Guest Rating</span>
            <Select value={minGuestRating} onChange={(e) => setMinGuestRating(e.target.value)}>
              <option value="">Any</option>
              <option value="4.8">4.8+ Exceptional</option>
              <option value="4.5">4.5+ Excellent</option>
            </Select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-muted block mb-1">Amenity</span>
            <Select value={amenity} onChange={(e) => setAmenity(e.target.value)}>
              <option value="">Any Amenity</option>
              <option value="Breakfast">Breakfast Included</option>
              <option value="Pure Veg">Pure Veg Restaurant</option>
              <option value="Lake View">Lake View</option>
              <option value="Mountain View">Mountain View</option>
              <option value="Swimming Pool">Swimming Pool</option>
            </Select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink-muted block mb-1">Sort</span>
            <Select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="">Top Rated</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="distance">Closest to Centre</option>
            </Select>
          </label>
        </Card>

        <div className="lg:col-span-9 space-y-4">
          {error && <Alert tone="error">Could not load stays.</Alert>}
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-2xl" />)
          ) : (data?.data ?? []).length === 0 ? (
            <EmptyState title="No stays found" description="Try adjusting budget or destination filters." action={<Button onClick={() => { setDestination(''); setSp({}); setMaxPrice(''); setStarRating(''); setPropertyType(''); }}>Show All Stays</Button>} />
          ) : (
            (data?.data ?? []).map((h) => (
              <Card key={h._id} className="overflow-hidden grid sm:grid-cols-12 hover:border-forest/40 transition">
                <div className="sm:col-span-4 aspect-[4/3] sm:aspect-auto">
                  <img src={h.images[0]} alt={h.name} loading="lazy" className="h-full w-full object-cover" />
                </div>
                <div className="sm:col-span-8 p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone="cream">{h.propertyType} · {h.starRating}★</Badge>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-forest">
                        <Star className="h-3.5 w-3.5 fill-gold text-gold" /> {h.guestRating} ({h.reviewCount} reviews)
                      </span>
                    </div>
                    <h2 className="font-heading text-xl font-bold text-forest">{h.name}</h2>
                    <p className="text-xs text-ink-muted flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-gold-dark" /> {h.address} · {h.distanceFromCenterKm} km from centre</p>
                    <p className="text-xs text-ink-muted line-clamp-2 pt-1">{h.description}</p>
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {h.amenities.slice(0, 4).map((a) => <Badge key={a} tone="neutral">{a}</Badge>)}
                    </div>
                  </div>
                  <div className="pt-3 border-t border-border flex items-end justify-between gap-3">
                    <div>
                      <span className="font-heading text-2xl font-bold text-forest">{formatINR(h.startingPricePaise)}</span>
                      <span className="text-xs text-ink-muted"> / night + taxes</span>
                    </div>
                    <Link to={`/hotels/${h.slug}?checkIn=${checkIn}&checkOut=${checkOut}&rooms=${rooms}&adults=${adults}`}>
                      <Button variant="primary">View Rooms</Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function HotelDetailPage() {
  const { slugOrId = '' } = useParams();
  const [sp] = useSearchParams();
  const checkIn = sp.get('checkIn') ?? new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const checkOut = sp.get('checkOut') ?? new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10);
  const roomsQty = Math.max(1, Number(sp.get('rooms') ?? 1));
  const [checkout, setCheckout] = useState<CheckoutPayload | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['hotel-detail', slugOrId, checkIn, checkOut],
    queryFn: () =>
      apiRequest<{ hotel: HotelItem; rooms: HotelRoomItem[] }>(`/hotels/${slugOrId}`, {
        query: { checkIn, checkOut },
      }),
  });

  if (isLoading) return <div className="ym-container py-10 space-y-4"><Skeleton className="h-72 rounded-3xl" /><Skeleton className="h-48" /></div>;
  if (error || !data?.data) return <div className="ym-container py-12"><Alert tone="error">Hotel not found.</Alert></div>;

  const { hotel, rooms } = data.data;

  return (
    <div className="ym-container py-8 space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-5">
          <div className="rounded-3xl overflow-hidden aspect-[16/9] border border-border">
            <img src={hotel.images[0]} alt={hotel.name} className="h-full w-full object-cover" />
          </div>
          <Card className="p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <DemoBadge label="Demo Stay" />
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-forest"><Star className="h-4 w-4 fill-gold text-gold" /> {hotel.guestRating} / 5 ({hotel.reviewCount} reviews)</span>
            </div>
            <h1 className="font-heading text-3xl font-bold text-forest">{hotel.name}</h1>
            <p className="text-sm text-ink-muted flex items-center gap-1"><MapPin className="h-4 w-4 text-gold-dark" /> {hotel.address}</p>
            <p className="text-sm text-ink-muted leading-relaxed">{hotel.description}</p>
            <div className="flex flex-wrap gap-2 pt-2">
              {hotel.amenities.map((a) => <Badge key={a} tone="cream"><Check className="h-3 w-3" /> {a}</Badge>)}
            </div>
            <p className="text-xs text-ink-muted pt-2 border-t border-border"><strong>Cancellation:</strong> {hotel.cancellationPolicy}</p>
          </Card>

          <div className="space-y-4">
            <h2 className="font-heading text-2xl font-bold text-forest">Select Room ({checkIn} → {checkOut})</h2>
            {rooms.map((room) => {
              const baseTotal = room.pricePerNightPaise * room.nightsCount * roomsQty;
              const taxesTotal = Math.round((baseTotal * room.taxPercent) / 100);
              return (
                <Card key={room._id} className="p-5 flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center">
                  <div className="space-y-1.5">
                    <h3 className="font-heading text-lg font-semibold text-forest">{room.name}</h3>
                    <p className="text-xs text-ink-muted">{room.description}</p>
                    <p className="text-xs text-ink-muted">{room.bedType} · {room.sizeSqFt} sq.ft · Up to {room.maxAdults} adults, {room.maxChildren} child</p>
                    <div className="flex flex-wrap gap-1.5">
                      {room.breakfastIncluded && <Badge tone="success">Breakfast Included</Badge>}
                      {room.isRefundable && <Badge tone="cream">Refundable</Badge>}
                      <Badge tone={room.availableUnits > 0 ? 'neutral' : 'danger'}>{room.availableUnits} unit(s) left</Badge>
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-1.5">
                    <p className="font-heading text-2xl font-bold text-forest">{formatINR(room.pricePerNightPaise)}</p>
                    <p className="text-[11px] text-ink-muted">{room.nightsCount} night(s) × {roomsQty} room · +{room.taxPercent}% GST</p>
                    <Button
                      variant="accent"
                      disabled={room.availableUnits < roomsQty}
                      onClick={() =>
                        setCheckout({
                          bookingType: 'hotel',
                          itemId: hotel._id,
                          subItemId: room._id,
                          title: `${hotel.name} — ${room.name}`,
                          subtitle: `${room.nightsCount} night(s), ${roomsQty} room(s)`,
                          travelDate: checkIn,
                          returnDate: checkOut,
                          quantity: roomsQty,
                          defaultPassengerCount: Math.max(1, Number(sp.get('adults') ?? 2)),
                          estimatedBasePaise: baseTotal,
                          estimatedTaxesPaise: taxesTotal,
                        })
                      }
                    >
                      Book Room
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <Card className="p-5 space-y-3">
            <h3 className="font-heading font-semibold text-forest">Property Location</h3>
            <DestinationMap lat={hotel.coordinates.lat} lng={hotel.coordinates.lng} label={hotel.name} />
          </Card>
        </div>
      </div>

      <BookingCheckoutModal open={Boolean(checkout)} onClose={() => setCheckout(null)} payload={checkout} />
    </div>
  );
}
