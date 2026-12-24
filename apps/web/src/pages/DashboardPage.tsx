import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Briefcase,
  CreditCard,
  Download,
  Heart,
  HelpCircle,
  LayoutDashboard,
  Map,
  Settings,
  Trash2,
  User,
} from 'lucide-react';
import { formatINR, formatISTDate, type BookingSummaryDTO } from '@yatra-mitra/shared';
import { useAuth } from '../context/AuthContext';
import { apiRequest, downloadProtectedPdf } from '../lib/api';
import { Alert, Badge, Button, Card, EmptyState, Field, Input, Modal, Select, Skeleton } from '../components/ui/Primitives';

const NAV = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard, to: '/dashboard' },
  { key: 'bookings', label: 'My Bookings', icon: Briefcase, to: '/dashboard/bookings' },
  { key: 'itineraries', label: 'My Itineraries', icon: Map, to: '/dashboard/itineraries' },
  { key: 'saved', label: 'Saved Items', icon: Heart, to: '/dashboard/saved' },
  { key: 'payments', label: 'Payments & Refunds', icon: CreditCard, to: '/dashboard/payments' },
  { key: 'notifications', label: 'Notifications', icon: Bell, to: '/dashboard/notifications' },
  { key: 'support', label: 'Support', icon: HelpCircle, to: '/dashboard/support' },
  { key: 'profile', label: 'Profile & Settings', icon: User, to: '/dashboard/profile' },
];

export default function DashboardPage() {
  const { section = 'overview' } = useParams();
  const { user, refreshUser } = useAuth();
  const qc = useQueryClient();

  const [bookingScope, setBookingScope] = useState<'all' | 'upcoming' | 'past' | 'cancelled'>('all');
  const [cancelTarget, setCancelTarget] = useState<BookingSummaryDTO | null>(null);
  const [cancelReason, setCancelReason] = useState('Change in travel plans');
  const [toast, setToast] = useState('');

  // Support ticket form
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState('booking');
  const [ticketMessage, setTicketMessage] = useState('');

  // Profile state
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [stateName, setStateName] = useState(user?.state ?? '');

  useEffect(() => {
    if (user) {
      setFullName(user.fullName ?? '');
      setPhone(user.phone ?? '');
      setCity(user.city ?? '');
      setStateName(user.state ?? '');
    }
  }, [user]);

  const { data: bookingsData, isLoading: bLoad } = useQuery({
    queryKey: ['my-bookings', bookingScope],
    queryFn: () =>
      apiRequest<BookingSummaryDTO[]>('/bookings', {
        query: { scope: bookingScope === 'all' ? undefined : bookingScope, limit: 30 },
      }),
  });

  const { data: tripsData } = useQuery({
    queryKey: ['my-trips'],
    queryFn: () => apiRequest<{ _id: string; title: string; destination: string; days: number; totalBudgetPaise: number; feasibility: { status: string } }[]>('/trips'),
  });

  const { data: favsData } = useQuery({
    queryKey: ['my-favorites'],
    queryFn: () => apiRequest<{ _id: string; itemType: string; title: string; subtitle?: string; imageUrl?: string; slug?: string; pricePaise?: number }[]>('/favorites'),
  });

  const { data: paymentsData } = useQuery({
    queryKey: ['my-payments'],
    queryFn: () => apiRequest<{ _id: string; provider: string; providerOrderId: string; amountPaise: number; status: string; createdAt: string; bookingId?: { bookingReference?: string } }[]>('/payments'),
  });

  const { data: refundsData } = useQuery({
    queryKey: ['my-refunds'],
    queryFn: () => apiRequest<{ _id: string; amountPaise: number; reason: string; status: string; createdAt: string; bookingId?: { bookingReference?: string } }[]>('/refunds'),
  });

  const { data: notifData } = useQuery({
    queryKey: ['my-notifications'],
    queryFn: () => apiRequest<{ items: { _id: string; title: string; message: string; isRead: boolean; createdAt: string }[]; unreadCount: number }>('/notifications'),
  });

  const { data: supportData } = useQuery({
    queryKey: ['my-support'],
    queryFn: () => apiRequest<{ _id: string; ticketNumber: string; subject: string; status: string; category: string; messages: { senderRole: string; body: string }[] }[]>('/support'),
  });

  const statusTone = (status: string): 'success' | 'warning' | 'danger' | 'neutral' => {
    if (status === 'confirmed' || status === 'captured' || status === 'completed') return 'success';
    if (status === 'pending_payment' || status === 'refund_pending' || status === 'requested') return 'warning';
    if (status === 'cancelled' || status === 'failed' || status === 'rejected') return 'danger';
    return 'neutral';
  };

  const handleCancelBooking = async (e: FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    try {
      const res = await apiRequest(`/bookings/${cancelTarget._id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: cancelReason }),
      });
      setToast(res.message ?? 'Booking cancelled.');
      setCancelTarget(null);
      await qc.invalidateQueries({ queryKey: ['my-bookings'] });
      await qc.invalidateQueries({ queryKey: ['my-refunds'] });
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Cancellation failed.');
    }
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/users/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone, city, state: stateName }),
      });
      setToast('Profile updated successfully.');
      await refreshUser();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  const handleSupportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/support', {
        method: 'POST',
        body: JSON.stringify({ subject: ticketSubject, category: ticketCategory, message: ticketMessage }),
      });
      setToast(res.message ?? 'Ticket submitted.');
      setTicketSubject('');
      setTicketMessage('');
      await qc.invalidateQueries({ queryKey: ['my-support'] });
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Could not create ticket.');
    }
  };

  const bookings = bookingsData?.data ?? [];
  const trips = tripsData?.data ?? [];
  const favs = favsData?.data ?? [];
  const unreadCount = notifData?.data?.unreadCount ?? 0;

  return (
    <div className="ym-container py-8">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-4">
          <Card className="p-5 space-y-1">
            <p className="text-xs uppercase tracking-wider text-ink-muted font-semibold">Traveller Account</p>
            <h2 className="font-heading text-lg font-bold text-forest truncate">{user?.fullName}</h2>
            <p className="text-xs text-ink-muted truncate">{user?.email}</p>
            {!user?.isEmailVerified && <Badge tone="warning" className="mt-2">Email unverified</Badge>}
          </Card>

          <Card className="p-2.5 space-y-1">
            {NAV.map(({ key, label, icon: Icon, to }) => (
              <NavLink
                key={key}
                to={to}
                end={key === 'overview'}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                    isActive ? 'bg-forest text-white' : 'text-ink-muted hover:bg-cream hover:text-forest'
                  }`
                }
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {label}
                </span>
                {key === 'notifications' && unreadCount > 0 && (
                  <span className="px-2 py-0.5 text-[10px] rounded-full bg-gold text-forest-dark font-bold">{unreadCount}</span>
                )}
              </NavLink>
            ))}
          </Card>
        </aside>

        {/* Main Content */}
        <main className="lg:col-span-9 space-y-6">
          {toast && <Alert tone="success">{toast}</Alert>}

          {section === 'overview' && (
            <>
              <h1 className="font-heading text-3xl font-bold text-forest">Dashboard Overview</h1>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="p-5"><p className="text-xs text-ink-muted">Total Bookings</p><p className="font-heading text-3xl font-bold text-forest mt-1">{bookings.length}</p></Card>
                <Card className="p-5"><p className="text-xs text-ink-muted">Saved Itineraries</p><p className="font-heading text-3xl font-bold text-forest mt-1">{trips.length}</p></Card>
                <Card className="p-5"><p className="text-xs text-ink-muted">Saved Places & Tours</p><p className="font-heading text-3xl font-bold text-forest mt-1">{favs.length}</p></Card>
                <Card className="p-5"><p className="text-xs text-ink-muted">Unread Alerts</p><p className="font-heading text-3xl font-bold text-gold-dark mt-1">{unreadCount}</p></Card>
              </div>
              <Card className="p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading text-xl font-semibold text-forest">Recent Bookings</h3>
                  <Link to="/dashboard/bookings" className="text-xs font-semibold text-forest hover:text-gold-dark">View all →</Link>
                </div>
                {bookings.length === 0 ? (
                  <p className="text-sm text-ink-muted">No bookings yet. Explore flights, hotels, buses, or packages to test checkout.</p>
                ) : (
                  <div className="space-y-2.5">
                    {bookings.slice(0, 4).map((b) => (
                      <div key={b._id} className="p-3.5 rounded-xl border border-border flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-sm text-forest">{b.itemSnapshot.title}</p>
                          <p className="text-xs text-ink-muted">{b.bookingReference} · {b.travelDate}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone={statusTone(b.status)}>{b.status.replace(/_/g, ' ')}</Badge>
                          <span className="font-heading font-bold text-forest text-sm">{formatINR(b.pricing.totalAmountPaise)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </>
          )}

          {section === 'bookings' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-heading text-3xl font-bold text-forest">My Bookings & Invoices</h1>
                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'upcoming', 'past', 'cancelled'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setBookingScope(s)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer capitalize ${
                        bookingScope === s ? 'bg-forest text-white' : 'bg-white border border-border text-ink-muted'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {bLoad ? <Skeleton className="h-44" /> : bookings.length === 0 ? (
                <EmptyState icon={<Briefcase className="h-6 w-6" />} title="No bookings in this view" description="Start exploring hotels, flights, buses, trains, cabs, or holiday packages." action={<Link to="/hotels"><Button variant="accent">Explore Stays</Button></Link>} />
              ) : (
                bookings.map((b) => (
                  <Card key={b._id} className="p-5 flex flex-col md:flex-row justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="cream" className="uppercase">{b.bookingType}</Badge>
                        <Badge tone={statusTone(b.status)}>{b.status.replace(/_/g, ' ')}</Badge>
                        <span className="text-xs font-mono text-ink-muted">{b.bookingReference}</span>
                      </div>
                      <h3 className="font-heading text-lg font-bold text-forest">{b.itemSnapshot.title}</h3>
                      <p className="text-xs text-ink-muted">{b.itemSnapshot.subtitle} · Travel: {b.travelDate}</p>
                    </div>
                    <div className="text-right space-y-2 shrink-0">
                      <p className="font-heading text-xl font-bold text-forest">{formatINR(b.pricing.totalAmountPaise)}</p>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => downloadProtectedPdf(`/bookings/${b._id}/invoice`, `YatraMitra-${b.bookingReference}.pdf`)}
                        >
                          <Download className="h-3.5 w-3.5" /> Invoice PDF
                        </Button>
                        {!['cancelled', 'refund_pending', 'refunded'].includes(b.status) && (
                          <Button size="sm" variant="danger" onClick={() => setCancelTarget(b)}>Cancel</Button>
                        )}
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}

          {section === 'itineraries' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="font-heading text-3xl font-bold text-forest">My AI Itineraries</h1>
                <Link to="/trip-planner"><Button variant="accent">New Trip Plan</Button></Link>
              </div>
              {trips.length === 0 ? (
                <EmptyState title="No saved itineraries yet" description="Create a budget-balanced trip plan and it will appear here automatically." action={<Link to="/trip-planner"><Button>Open Planner</Button></Link>} />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {trips.map((tr) => (
                    <Card key={tr._id} className="p-5 space-y-3">
                      <Badge tone={tr.feasibility.status === 'comfortable' ? 'success' : 'warning'}>{tr.feasibility.status}</Badge>
                      <h3 className="font-heading text-lg font-bold text-forest">{tr.title}</h3>
                      <p className="text-xs text-ink-muted">{tr.destination} · {tr.days} days · {formatINR(tr.totalBudgetPaise)}</p>
                      <div className="flex gap-2">
                        <Link to={`/trip-planner?tripId=${tr._id}`}><Button size="sm" variant="primary">Open & Edit</Button></Link>
                        <Button size="sm" variant="outline" onClick={() => downloadProtectedPdf(`/trips/${tr._id}/pdf`, `YatraMitra-${tr.destination}.pdf`)}>
                          <Download className="h-3.5 w-3.5" /> PDF
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'saved' && (
            <div className="space-y-4">
              <h1 className="font-heading text-3xl font-bold text-forest">Saved Destinations & Packages</h1>
              {favs.length === 0 ? (
                <EmptyState title="Nothing saved yet" description="Tap Save on any destination or holiday package to bookmark it here." />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {favs.map((f) => (
                    <Card key={f._id} className="p-4 flex items-center gap-3">
                      {f.imageUrl && <img src={f.imageUrl} alt={f.title} className="h-16 w-20 rounded-xl object-cover" />}
                      <div className="flex-1 min-w-0">
                        <Badge tone="neutral">{f.itemType}</Badge>
                        <h4 className="font-semibold text-forest truncate">{f.title}</h4>
                        {f.subtitle && <p className="text-xs text-ink-muted truncate">{f.subtitle}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/favorites/${f._id}`, { method: 'DELETE' });
                          await qc.invalidateQueries({ queryKey: ['my-favorites'] });
                        }}
                        className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                        aria-label="Remove saved item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'payments' && (
            <div className="space-y-6">
              <h1 className="font-heading text-3xl font-bold text-forest">Payments & Refund Status</h1>
              <Card className="p-5 overflow-x-auto">
                <h3 className="font-heading font-semibold text-forest mb-3">Payment Transactions</h3>
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-border text-left text-xs text-ink-muted"><th className="py-2">Order ID</th><th>Booking</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
                  <tbody>
                    {(paymentsData?.data ?? []).map((p) => (
                      <tr key={p._id} className="border-b border-border/60 last:border-0">
                        <td className="py-2.5 font-mono text-xs">{p.providerOrderId}</td>
                        <td className="text-xs">{p.bookingId?.bookingReference ?? '-'}</td>
                        <td className="font-semibold text-forest">{formatINR(p.amountPaise)}</td>
                        <td><Badge tone={statusTone(p.status)}>{p.status}</Badge></td>
                        <td className="text-xs text-ink-muted">{formatISTDate(p.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
              <Card className="p-5 space-y-3">
                <h3 className="font-heading font-semibold text-forest">Refund Requests</h3>
                {(refundsData?.data ?? []).length === 0 ? (
                  <p className="text-xs text-ink-muted">No refunds initiated.</p>
                ) : (
                  (refundsData?.data ?? []).map((r) => (
                    <div key={r._id} className="p-3 rounded-xl border border-border flex justify-between items-center text-sm">
                      <div>
                        <p className="font-semibold text-forest">{r.bookingId?.bookingReference} · {formatINR(r.amountPaise)}</p>
                        <p className="text-xs text-ink-muted">{r.reason}</p>
                      </div>
                      <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                    </div>
                  ))
                )}
              </Card>
            </div>
          )}

          {section === 'notifications' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="font-heading text-3xl font-bold text-forest">Notifications</h1>
                <Button size="sm" variant="outline" onClick={async () => { await apiRequest('/notifications/read-all', { method: 'PATCH' }); await qc.invalidateQueries({ queryKey: ['my-notifications'] }); }}>
                  Mark all read
                </Button>
              </div>
              {(notifData?.data?.items ?? []).map((n) => (
                <Card key={n._id} className={`p-4 ${n.isRead ? 'opacity-75' : 'border-gold/60 bg-cream/30'}`}>
                  <div className="flex justify-between gap-2">
                    <h4 className="font-semibold text-sm text-forest">{n.title}</h4>
                    <span className="text-[11px] text-ink-muted">{formatISTDate(n.createdAt)}</span>
                  </div>
                  <p className="text-xs text-ink-muted mt-1">{n.message}</p>
                </Card>
              ))}
            </div>
          )}

          {section === 'support' && (
            <div className="space-y-6">
              <h1 className="font-heading text-3xl font-bold text-forest">Help & Support</h1>
              <Card className="p-6">
                <form onSubmit={handleSupportSubmit} className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <Field label="Subject"><Input value={ticketSubject} onChange={(e) => setTicketSubject(e.target.value)} required minLength={5} /></Field>
                    <Field label="Category">
                      <Select value={ticketCategory} onChange={(e) => setTicketCategory(e.target.value)}>
                        <option value="booking">Booking</option>
                        <option value="payment">Payment</option>
                        <option value="refund">Refund</option>
                        <option value="customization">Trip Customization</option>
                        <option value="general">General</option>
                      </Select>
                    </Field>
                  </div>
                  <Field label="Message">
                    <textarea required minLength={10} rows={3} value={ticketMessage} onChange={(e) => setTicketMessage(e.target.value)} className="w-full rounded-xl border border-border p-3 text-sm" />
                  </Field>
                  <Button type="submit" variant="primary">Create Support Ticket</Button>
                </form>
              </Card>
              <div className="space-y-3">
                {(supportData?.data ?? []).map((t) => (
                  <Card key={t._id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold text-forest">{t.ticketNumber} — {t.subject}</h4>
                      <Badge tone={t.status === 'resolved' ? 'success' : 'warning'}>{t.status}</Badge>
                    </div>
                    {t.messages.map((m, idx) => (
                      <p key={idx} className="text-xs text-ink-muted"><strong>{m.senderRole}:</strong> {m.body}</p>
                    ))}
                  </Card>
                ))}
              </div>
            </div>
          )}

          {section === 'profile' && (
            <Card className="p-6 space-y-5">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-forest" />
                <h1 className="font-heading text-2xl font-bold text-forest">Profile & Account Settings</h1>
              </div>
              <form onSubmit={handleProfileSave} className="grid gap-4 sm:grid-cols-2">
                <Field label="Full Name"><Input value={fullName} onChange={(e) => setFullName(e.target.value)} required /></Field>
                <Field label="Mobile"><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
                <Field label="City"><Input value={city} onChange={(e) => setCity(e.target.value)} /></Field>
                <Field label="State"><Input value={stateName} onChange={(e) => setStateName(e.target.value)} /></Field>
                <div className="sm:col-span-2">
                  <Button type="submit" variant="primary">Save Profile</Button>
                </div>
              </form>
            </Card>
          )}
        </main>
      </div>

      <Modal open={Boolean(cancelTarget)} title={`Cancel ${cancelTarget?.bookingReference ?? ''}`} onClose={() => setCancelTarget(null)}>
        <form onSubmit={handleCancelBooking} className="space-y-4">
          <p className="text-sm text-ink-muted">Cancelling releases reserved demo inventory and creates an 85% demo refund request for captured payments.</p>
          <Field label="Reason for cancellation">
            <Input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} required minLength={5} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelTarget(null)}>Keep Booking</Button>
            <Button type="submit" variant="danger">Confirm Cancellation</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
