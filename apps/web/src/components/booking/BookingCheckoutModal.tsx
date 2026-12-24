import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Download, ShieldCheck, Tag, Trash2, UserPlus } from 'lucide-react';
import { formatINR, type BookingType } from '@yatra-mitra/shared';
import { useAuth } from '../../context/AuthContext';
import { apiRequest, downloadProtectedPdf } from '../../lib/api';
import { Alert, Button, Card, DemoBadge, Field, Input, Modal, Select } from '../ui/Primitives';

export interface CheckoutPayload {
  bookingType: BookingType;
  itemId: string;
  subItemId?: string;
  title: string;
  subtitle?: string;
  travelDate: string;
  returnDate?: string;
  quantity?: number;
  seatNumbers?: string[];
  boardingPoint?: string;
  droppingPoint?: string;
  pickupLocation?: string;
  dropLocation?: string;
  estimatedDistanceKm?: number;
  tripType?: 'one_way' | 'round_trip';
  estimatedBasePaise: number;
  estimatedTaxesPaise: number;
  defaultPassengerCount?: number;
}

interface PassengerRow {
  fullName: string;
  age: number;
  gender: 'male' | 'female' | 'other';
  idType: 'aadhaar' | 'passport' | 'driving_license' | 'voter_id' | 'none';
  idNumberLast4: string;
}

interface ConfirmedBookingState {
  _id: string;
  bookingReference: string;
  status: string;
  paymentStatus: string;
  pricing: {
    baseAmountPaise: number;
    taxesAndFeesPaise: number;
    discountPaise: number;
    totalAmountPaise: number;
  };
}

export function BookingCheckoutModal({
  open,
  onClose,
  payload,
}: {
  open: boolean;
  onClose: () => void;
  payload: CheckoutPayload | null;
}) {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const initialCount = payload?.seatNumbers?.length || payload?.defaultPassengerCount || 1;
  const [step, setStep] = useState<'details' | 'payment' | 'done'>('details');
  const [passengers, setPassengers] = useState<PassengerRow[]>(() =>
    Array.from({ length: initialCount }, (_, idx) => ({
      fullName: idx === 0 ? user?.fullName ?? '' : '',
      age: 28,
      gender: 'male',
      idType: 'none',
      idNumberLast4: '',
    }))
  );
  const [contactEmail, setContactEmail] = useState(user?.email ?? '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '+919876543210');
  const [couponCode, setCouponCode] = useState('');
  const [discountPaise, setDiscountPaise] = useState(0);
  const [couponMsg, setCouponMsg] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [pendingBooking, setPendingBooking] = useState<ConfirmedBookingState | null>(null);
  const [orderInfo, setOrderInfo] = useState<{ provider: 'demo' | 'razorpay'; providerOrderId: string; amountPaise: number } | null>(null);

  useEffect(() => {
    if (open && payload) {
      const count = payload.seatNumbers?.length || payload.defaultPassengerCount || 1;
      setStep('details');
      setPassengers(
        Array.from({ length: count }, (_, idx) => ({
          fullName: idx === 0 ? user?.fullName ?? '' : '',
          age: 28,
          gender: 'male',
          idType: 'none',
          idNumberLast4: '',
        }))
      );
      setContactEmail(user?.email ?? '');
      setContactPhone(user?.phone || '+919876543210');
      setCouponCode('');
      setDiscountPaise(0);
      setCouponMsg('');
      setSpecialRequests('');
      setError('');
      setPendingBooking(null);
      setOrderInfo(null);
    }
  }, [open, payload, user]);

  if (!payload) return null;

  const estimatedTotal = Math.max(100, payload.estimatedBasePaise + payload.estimatedTaxesPaise - discountPaise);

  const resetAndClose = () => {
    setStep('details');
    setError('');
    setPendingBooking(null);
    setOrderInfo(null);
    setCouponMsg('');
    onClose();
  };

  const applyCoupon = async () => {
    setCouponMsg('');
    setError('');
    if (!couponCode.trim()) return;
    try {
      const res = await apiRequest<{ discountPaise: number; couponCode: string }>('/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({
          code: couponCode.trim().toUpperCase(),
          bookingType: payload.bookingType,
          subtotalPaise: payload.estimatedBasePaise + payload.estimatedTaxesPaise,
        }),
      });
      setDiscountPaise(res.data.discountPaise);
      setCouponMsg(`Applied ${res.data.couponCode}: -${formatINR(res.data.discountPaise)}`);
    } catch (err) {
      setDiscountPaise(0);
      setError(err instanceof Error ? err.message : 'Coupon invalid.');
    }
  };

  const handleReserve = async () => {
    setError('');
    setBusy(true);
    try {
      // Ensure seats count matches passenger rows when bus seats selected
      const paxList = passengers.map((p, idx) => ({
        ...p,
        fullName: p.fullName.trim(),
        age: Number(p.age),
        seatNumber: payload.seatNumbers?.[idx],
      }));

      const res = await apiRequest<{ booking: ConfirmedBookingState }>('/bookings', {
        method: 'POST',
        idempotencyKey: `bk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
        body: JSON.stringify({
          bookingType: payload.bookingType,
          itemId: payload.itemId,
          subItemId: payload.subItemId,
          travelDate: payload.travelDate,
          returnDate: payload.returnDate,
          quantity: payload.quantity ?? 1,
          seatNumbers: payload.seatNumbers,
          boardingPoint: payload.boardingPoint,
          droppingPoint: payload.droppingPoint,
          pickupLocation: payload.pickupLocation,
          dropLocation: payload.dropLocation,
          estimatedDistanceKm: payload.estimatedDistanceKm,
          tripType: payload.tripType,
          passengers: paxList,
          couponCode: couponCode.trim() ? couponCode.trim().toUpperCase() : undefined,
          specialRequests: specialRequests || undefined,
          contactEmail: contactEmail || user?.email,
          contactPhone,
        }),
      });

      const booking = res.data.booking;
      setPendingBooking(booking);

      // Create server-side payment order (always priced from DB booking!)
      const orderRes = await apiRequest<{ order: { provider: 'demo' | 'razorpay'; providerOrderId: string; amountPaise: number } }>(
        '/payments/orders',
        {
          method: 'POST',
          body: JSON.stringify({ bookingId: booking._id }),
        }
      );
      setOrderInfo(orderRes.data.order);
      setStep('payment');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reserve booking.');
    } finally {
      setBusy(false);
    }
  };

  const handleCompletePayment = async (simulateOutcome: 'success' | 'failure') => {
    if (!pendingBooking || !orderInfo) return;
    setError('');
    setBusy(true);
    try {
      const authProof = await apiRequest<{ providerPaymentId: string; providerSignature: string }>(
        '/payments/demo/authorize',
        {
          method: 'POST',
          body: JSON.stringify({ providerOrderId: orderInfo.providerOrderId }),
        }
      );

      const verifyRes = await apiRequest<{ booking: ConfirmedBookingState }>('/payments/verify', {
        method: 'POST',
        body: JSON.stringify({
          bookingId: pendingBooking._id,
          providerOrderId: orderInfo.providerOrderId,
          providerPaymentId: authProof.data.providerPaymentId,
          providerSignature: authProof.data.providerSignature,
          simulateOutcome,
        }),
      });

      setPendingBooking(verifyRes.data.booking);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment verification failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} title={`Checkout · ${payload.bookingType.toUpperCase()}`} onClose={resetAndClose} wide>
      {!isAuthenticated ? (
        <div className="space-y-4 text-center py-6">
          <p className="text-sm text-ink-muted">Please sign in to complete your booking and save your invoice.</p>
          <div className="flex justify-center gap-3">
            <Link to={`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`}>
              <Button variant="primary">Sign In</Button>
            </Link>
            <Link to="/register">
              <Button variant="outline">Create Account</Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Step Progress Bar */}
          <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold">
            {([
              ['details', '1. Travellers'],
              ['payment', '2. Payment'],
              ['done', '3. Confirmed'],
            ] as const).map(([key, label]) => (
              <div
                key={key}
                className={`py-2 rounded-xl border ${
                  step === key
                    ? 'bg-forest text-white border-forest'
                    : 'bg-muted/60 text-ink-muted border-border'
                }`}
              >
                {label}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-cream p-4 border border-cream-dark">
            <div>
              <h4 className="font-heading font-semibold text-forest">{payload.title}</h4>
              <p className="text-xs text-ink-muted">{payload.subtitle} · Date: {payload.travelDate}</p>
            </div>
            <DemoBadge label="Demo Checkout · Test Mode" />
          </div>

          {error && <Alert tone="error">{error}</Alert>}

          {step === 'details' && (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-heading font-semibold text-forest text-sm uppercase tracking-wide">
                    Traveller Details ({passengers.length})
                  </h4>
                  {!payload.seatNumbers?.length && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setPassengers((prev) => [
                          ...prev,
                          { fullName: '', age: 26, gender: 'male', idType: 'none', idNumberLast4: '' },
                        ])
                      }
                    >
                      <UserPlus className="h-3.5 w-3.5" /> Add Traveller
                    </Button>
                  )}
                </div>

                {passengers.map((p, idx) => (
                  <Card key={idx} className="p-3.5 grid gap-3 sm:grid-cols-12 items-end bg-muted/40">
                    <div className="sm:col-span-5">
                      <Field label={`Traveller ${idx + 1} Name${payload.seatNumbers?.[idx] ? ` (Seat ${payload.seatNumbers[idx]})` : ''}`}>
                        <Input
                          value={p.fullName}
                          onChange={(e) =>
                            setPassengers((prev) => prev.map((r, i) => (i === idx ? { ...r, fullName: e.target.value } : r)))
                          }
                          placeholder="Full name as per ID"
                        />
                      </Field>
                    </div>
                    <div className="sm:col-span-2">
                      <Field label="Age">
                        <Input
                          type="number"
                          min={0}
                          max={120}
                          value={p.age}
                          onChange={(e) =>
                            setPassengers((prev) => prev.map((r, i) => (i === idx ? { ...r, age: Number(e.target.value) } : r)))
                          }
                        />
                      </Field>
                    </div>
                    <div className="sm:col-span-4">
                      <Field label="Gender">
                        <Select
                          value={p.gender}
                          onChange={(e) =>
                            setPassengers((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, gender: e.target.value as PassengerRow['gender'] } : r))
                            )
                          }
                        >
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                          <option value="other">Other</option>
                        </Select>
                      </Field>
                    </div>
                    {!payload.seatNumbers?.length && passengers.length > 1 && (
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setPassengers((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-2.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                          aria-label="Remove traveller"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </Card>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Contact Email">
                  <Input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
                </Field>
                <Field label="Contact Mobile">
                  <Input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="+919876543210" />
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-12 items-end">
                <div className="sm:col-span-6">
                  <Field label="Coupon Code (Optional)" hint="Try YATRA500, FIRSTTRIP10, WEEKEND15">
                    <Input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="FIRSTTRIP10" />
                  </Field>
                </div>
                <div className="sm:col-span-3">
                  <Button variant="secondary" className="w-full h-[42px]" onClick={applyCoupon}>
                    <Tag className="h-4 w-4" /> Apply
                  </Button>
                </div>
                <div className="sm:col-span-3 text-xs text-emerald-800 font-semibold pb-3">{couponMsg}</div>
              </div>

              <Field label="Special Requests (Optional)">
                <Input value={specialRequests} onChange={(e) => setSpecialRequests(e.target.value)} placeholder="Pure veg meal, early check-in, ground floor..." />
              </Field>

              <Card className="p-4 bg-muted/60 space-y-1.5 text-sm">
                <div className="flex justify-between"><span className="text-ink-muted">Estimated Base Fare</span><span>{formatINR(payload.estimatedBasePaise)}</span></div>
                <div className="flex justify-between"><span className="text-ink-muted">Estimated Taxes & Fees</span><span>{formatINR(payload.estimatedTaxesPaise)}</span></div>
                {discountPaise > 0 && <div className="flex justify-between text-emerald-700 font-medium"><span>Coupon Discount</span><span>- {formatINR(discountPaise)}</span></div>}
                <div className="flex justify-between pt-2 border-t border-border font-heading font-bold text-forest text-base">
                  <span>Estimated Total</span><span>{formatINR(estimatedTotal)}</span>
                </div>
                <p className="text-[11px] text-ink-muted pt-1">Final authoritative total is computed on the server before payment order creation.</p>
              </Card>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={resetAndClose}>Cancel</Button>
                <Button variant="primary" size="lg" loading={busy} onClick={handleReserve}>
                  Reserve & Review Payment
                </Button>
              </div>
            </>
          )}

          {step === 'payment' && pendingBooking && orderInfo && (
            <div className="space-y-4">
              <Alert tone="info" title="Server-Verified Reservation Created">
                Reference <strong>{pendingBooking.bookingReference}</strong> · Order <code>{orderInfo.providerOrderId}</code>.
                Payment is processed via signed cryptographic HMAC verification in Demo Test Mode (no real money charged).
              </Alert>

              <Card className="p-5 space-y-2 text-sm">
                <div className="flex justify-between"><span>Base Amount</span><span>{formatINR(pendingBooking.pricing.baseAmountPaise)}</span></div>
                <div className="flex justify-between"><span>Taxes & Fees</span><span>{formatINR(pendingBooking.pricing.taxesAndFeesPaise)}</span></div>
                <div className="flex justify-between text-emerald-700"><span>Discount</span><span>- {formatINR(pendingBooking.pricing.discountPaise)}</span></div>
                <div className="flex justify-between pt-2 border-t border-border font-heading text-lg font-bold text-forest">
                  <span>Payable Now (INR)</span>
                  <span>{formatINR(pendingBooking.pricing.totalAmountPaise)}</span>
                </div>
              </Card>

              <div className="flex flex-wrap justify-between gap-3 pt-2">
                <Button variant="outline" disabled={busy} onClick={() => handleCompletePayment('failure')}>
                  Simulate Failed Payment
                </Button>
                <Button variant="accent" size="lg" loading={busy} onClick={() => handleCompletePayment('success')}>
                  <ShieldCheck className="h-4 w-4" /> Complete Test Payment
                </Button>
              </div>
            </div>
          )}

          {step === 'done' && pendingBooking && (
            <div className="space-y-5 text-center py-3">
              <div className={`mx-auto h-14 w-14 rounded-full flex items-center justify-center ${pendingBooking.status === 'confirmed' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div className="space-y-1">
                <h4 className="font-heading text-2xl font-bold text-forest">
                  {pendingBooking.status === 'confirmed' ? 'Booking Confirmed (Demo Mode)' : 'Payment Failed — Inventory Released'}
                </h4>
                <p className="text-sm text-ink-muted">
                  Reference: <strong className="text-forest">{pendingBooking.bookingReference}</strong> · Status: {pendingBooking.status.toUpperCase()}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <Button
                  variant="outline"
                  onClick={() => downloadProtectedPdf(`/bookings/${pendingBooking._id}/invoice`, `YatraMitra-${pendingBooking.bookingReference}.pdf`)}
                >
                  <Download className="h-4 w-4" /> Download Invoice PDF
                </Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    resetAndClose();
                    navigate('/dashboard/bookings');
                  }}
                >
                  View in My Trips
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
