import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  BarChart3,
  Briefcase,
  Building2,
  Bus,
  Car,
  CreditCard,
  Download,
  HelpCircle,
  MapPin,
  MessageSquare,
  Palmtree,
  Plane,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Tag,
  TrainFront,
  Trash2,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatINR, formatISTDate } from '@yatra-mitra/shared';
import { API_BASE_URL, apiRequest } from '../lib/api';
import { Alert, Badge, Button, Card, Field, Input, Modal, Select, Skeleton } from '../components/ui/Primitives';

type AdminSection =
  | 'analytics'
  | 'users'
  | 'bookings'
  | 'destinations'
  | 'hotels'
  | 'flights'
  | 'trains'
  | 'buses'
  | 'cabs'
  | 'packages'
  | 'coupons'
  | 'payments'
  | 'refunds'
  | 'reviews'
  | 'support'
  | 'audit'
  | 'settings';

const SIDEBAR_ITEMS: { id: AdminSection; label: string; icon: typeof BarChart3 }[] = [
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'bookings', label: 'Bookings', icon: Briefcase },
  { id: 'destinations', label: 'Destinations', icon: MapPin },
  { id: 'hotels', label: 'Hotels', icon: Building2 },
  { id: 'flights', label: 'Flights', icon: Plane },
  { id: 'trains', label: 'Trains', icon: TrainFront },
  { id: 'buses', label: 'Buses', icon: Bus },
  { id: 'cabs', label: 'Cabs', icon: Car },
  { id: 'packages', label: 'Holiday Packages', icon: Palmtree },
  { id: 'coupons', label: 'Coupons', icon: Tag },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'refunds', label: 'Refunds', icon: RotateCcw },
  { id: 'reviews', label: 'Reviews', icon: MessageSquare },
  { id: 'support', label: 'Support', icon: HelpCircle },
  { id: 'audit', label: 'Audit Logs', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const INVENTORY_SECTIONS = new Set<AdminSection>([
  'destinations',
  'hotels',
  'flights',
  'trains',
  'buses',
  'cabs',
  'packages',
  'coupons',
]);

export default function AdminDashboardPage() {
  const qc = useQueryClient();
  const [section, setSection] = useState<AdminSection>('analytics');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<{ entity: string; id: string; label: string } | null>(null);

  const [couponCode, setCouponCode] = useState('');
  const [couponTitle, setCouponTitle] = useState('');

  const switchSection = (s: AdminSection) => {
    setSection(s);
    setPage(1);
    setSearch('');
  };

  const { data: analyticsData, isLoading: aLoad } = useQuery({
    queryKey: ['admin-analytics'],
    enabled: section === 'analytics',
    queryFn: () =>
      apiRequest<{
        kpis: {
          totalUsers: number;
          totalBookings: number;
          verifiedRevenuePaise: number;
          pendingBookings: number;
          cancelledBookings: number;
          confirmedBookings: number;
        };
        bookingsByType: { type: string; count: number; revenuePaise: number }[];
        popularDestinations: { destination: string; count: number }[];
      }>('/admin/analytics'),
  });

  const { data: usersData } = useQuery({
    queryKey: ['admin-users', page, search],
    enabled: section === 'users',
    queryFn: () =>
      apiRequest<{ _id: string; fullName: string; email: string; role: string; isActive: boolean; createdAt: string }[]>(
        '/admin/users',
        { query: { page, limit: 15, search: search || undefined } }
      ),
  });

  const { data: bookingsData } = useQuery({
    queryKey: ['admin-bookings', page, search],
    enabled: section === 'bookings',
    queryFn: () =>
      apiRequest<{ _id: string; bookingReference: string; bookingType: string; status: string; contactEmail: string; pricing: { totalAmountPaise: number } }[]>(
        '/admin/bookings',
        { query: { page, limit: 15, search: search || undefined } }
      ),
  });

  const { data: inventoryData } = useQuery({
    queryKey: ['admin-inventory', section, page],
    enabled: INVENTORY_SECTIONS.has(section),
    queryFn: () => apiRequest<Record<string, unknown>[]>(`/admin/inventory/${section}`, { query: { page, limit: 20 } }),
  });

  const { data: paymentsData } = useQuery({
    queryKey: ['admin-payments'],
    enabled: section === 'payments',
    queryFn: () => apiRequest<{ _id: string; provider: string; providerOrderId: string; amountPaise: number; status: string; createdAt: string }[]>('/admin/payments'),
  });

  const { data: refundsData } = useQuery({
    queryKey: ['admin-refunds'],
    enabled: section === 'refunds',
    queryFn: () => apiRequest<{ _id: string; amountPaise: number; reason: string; status: string; bookingId?: { bookingReference?: string } }[]>('/admin/refunds'),
  });

  const { data: reviewsData } = useQuery({
    queryKey: ['admin-reviews'],
    enabled: section === 'reviews',
    queryFn: () => apiRequest<{ _id: string; userName: string; title: string; rating: number; isApproved: boolean }[]>('/admin/reviews'),
  });

  const { data: supportData } = useQuery({
    queryKey: ['admin-support'],
    enabled: section === 'support',
    queryFn: () => apiRequest<{ _id: string; ticketNumber: string; subject: string; userEmail: string; status: string }[]>('/admin/support'),
  });

  const { data: auditData } = useQuery({
    queryKey: ['admin-audit'],
    enabled: section === 'audit',
    queryFn: () => apiRequest<{ _id: string; action: string; actorEmail?: string; summary: string; createdAt: string }[]>('/admin/audit-logs'),
  });

  const { data: settingsData } = useQuery({
    queryKey: ['admin-settings'],
    enabled: section === 'settings',
    queryFn: () => apiRequest<{ _id: string; key: string; value: unknown; description: string }[]>('/admin/settings'),
  });

  const createQuickCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: couponCode.toUpperCase(),
          title: couponTitle,
          discountType: 'flat',
          discountValue: 400,
          minBookingRupees: 2500,
          validFrom: new Date().toISOString(),
          validUntil: new Date(Date.now() + 90 * 86400000).toISOString(),
        }),
      });
      setToast(`Created coupon ${couponCode.toUpperCase()}`);
      setCouponCode('');
      setCouponTitle('');
      await qc.invalidateQueries({ queryKey: ['admin-inventory', 'coupons'] });
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Coupon creation failed.');
    }
  };

  const executeConfirmedDelete = async () => {
    if (!confirmDelete) return;
    await apiRequest(`/admin/inventory/${confirmDelete.entity}/${confirmDelete.id}`, { method: 'DELETE' });
    await qc.invalidateQueries({ queryKey: ['admin-inventory', confirmDelete.entity] });
    setToast(`Deleted "${confirmDelete.label}" from ${confirmDelete.entity}.`);
    setConfirmDelete(null);
  };

  const kpis = analyticsData?.data?.kpis;

  return (
    <div className="ym-container py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-forest flex items-center gap-2.5">
            <ShieldCheck className="h-7 w-7 text-gold-dark" /> Operations Admin Panel
          </h1>
          <p className="text-sm text-ink-muted">RBAC-protected controls, audited actions, and CSV export.</p>
        </div>
        <a
          href={`${API_BASE_URL}/admin/bookings/export`}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border bg-white text-sm font-medium text-forest hover:border-forest"
        >
          <Download className="h-4 w-4" /> Export Bookings CSV
        </a>
      </div>

      {toast && <Alert tone="success">{toast}</Alert>}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Responsive Sidebar */}
        <aside className="lg:col-span-3">
          <div className="lg:hidden mb-3">
            <Select aria-label="Admin section" value={section} onChange={(e) => switchSection(e.target.value as AdminSection)}>
              {SIDEBAR_ITEMS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </Select>
          </div>
          <Card className="hidden lg:block p-2.5 space-y-1">
            {SIDEBAR_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => switchSection(id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-sm font-medium cursor-pointer transition ${
                  section === id ? 'bg-forest text-white' : 'text-ink-muted hover:bg-cream hover:text-forest'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </button>
            ))}
          </Card>
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 space-y-5 min-w-0">
          {section === 'analytics' && (
            aLoad ? <Skeleton className="h-64" /> : kpis && (
              <div className="space-y-6">
                <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
                  <Card className="p-4"><p className="text-xs text-ink-muted">Total Users</p><p className="font-heading text-2xl font-bold text-forest mt-1">{kpis.totalUsers}</p></Card>
                  <Card className="p-4"><p className="text-xs text-ink-muted">Total Bookings</p><p className="font-heading text-2xl font-bold text-forest mt-1">{kpis.totalBookings}</p></Card>
                  <Card className="p-4"><p className="text-xs text-ink-muted">Verified Revenue</p><p className="font-heading text-2xl font-bold text-gold-dark mt-1">{formatINR(kpis.verifiedRevenuePaise)}</p></Card>
                  <Card className="p-4"><p className="text-xs text-ink-muted">Pending</p><p className="font-heading text-2xl font-bold text-amber-700 mt-1">{kpis.pendingBookings}</p></Card>
                  <Card className="p-4"><p className="text-xs text-ink-muted">Cancelled</p><p className="font-heading text-2xl font-bold text-red-700 mt-1">{kpis.cancelledBookings}</p></Card>
                </div>
                <div className="grid gap-6 lg:grid-cols-2">
                  <Card className="p-5 space-y-3">
                    <h3 className="font-heading font-semibold text-forest">Bookings by Category</h3>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analyticsData.data.bookingsByType}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E5E8E1" />
                          <XAxis dataKey="type" tick={{ fontSize: 12 }} />
                          <YAxis tick={{ fontSize: 12 }} />
                          <Tooltip />
                          <Bar dataKey="count" fill="#123B2A" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                  <Card className="p-5 space-y-3">
                    <h3 className="font-heading font-semibold text-forest">Popular Booked Destinations</h3>
                    {analyticsData.data.popularDestinations.length === 0 ? (
                      <p className="text-xs text-ink-muted">Bookings will appear here as customers reserve trips.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {analyticsData.data.popularDestinations.map((d) => (
                          <div key={d.destination} className="flex justify-between p-2.5 rounded-lg bg-muted text-sm">
                            <span className="font-medium text-forest">{d.destination}</span>
                            <Badge tone="cream">{d.count} bookings</Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              </div>
            )
          )}

          {(section === 'users' || section === 'bookings') && (
            <Card className="p-4 flex items-center gap-3">
              <Search className="h-4 w-4 text-ink-muted" />
              <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={`Search ${section}...`} />
            </Card>
          )}

          {section === 'users' && (
            <Card className="p-5 overflow-x-auto space-y-4">
              <table className="w-full text-sm min-w-[540px]">
                <thead><tr className="border-b border-border text-left text-xs text-ink-muted"><th className="py-2">Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {(usersData?.data ?? []).map((u) => (
                    <tr key={u._id} className="border-b border-border/60">
                      <td className="py-2.5 font-medium">{u.fullName}</td>
                      <td className="text-xs">{u.email}</td>
                      <td><Badge tone="cream">{u.role}</Badge></td>
                      <td><Badge tone={u.isActive ? 'success' : 'danger'}>{u.isActive ? 'Active' : 'Disabled'}</Badge></td>
                      <td>
                        <Button size="sm" variant="outline" onClick={async () => {
                          await apiRequest(`/admin/users/${u._id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !u.isActive }) });
                          await qc.invalidateQueries({ queryKey: ['admin-users'] });
                          setToast(`Updated status for ${u.email}`);
                        }}>{u.isActive ? 'Disable' : 'Enable'}</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {usersData?.meta && (
                <div className="flex justify-between items-center text-xs text-ink-muted pt-2">
                  <span>Page {usersData.meta.page} of {usersData.meta.totalPages}</span>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" disabled={!usersData.meta.hasPrev} onClick={() => setPage((p) => p - 1)}>Prev</Button>
                    <Button size="sm" variant="outline" disabled={!usersData.meta.hasNext} onClick={() => setPage((p) => p + 1)}>Next</Button>
                  </div>
                </div>
              )}
            </Card>
          )}

          {section === 'bookings' && (
            <Card className="p-5 overflow-x-auto space-y-4">
              <table className="w-full text-sm min-w-[600px]">
                <thead><tr className="border-b border-border text-left text-xs text-ink-muted"><th className="py-2">Ref</th><th>Type</th><th>Email</th><th>Total</th><th>Status</th><th>Update</th></tr></thead>
                <tbody>
                  {(bookingsData?.data ?? []).map((b) => (
                    <tr key={b._id} className="border-b border-border/60">
                      <td className="py-2.5 font-mono text-xs">{b.bookingReference}</td>
                      <td className="uppercase text-xs">{b.bookingType}</td>
                      <td className="text-xs">{b.contactEmail}</td>
                      <td className="font-semibold text-forest">{formatINR(b.pricing.totalAmountPaise)}</td>
                      <td><Badge tone="cream">{b.status}</Badge></td>
                      <td>
                        <Select
                          value={b.status}
                          className="py-1 text-xs w-36"
                          onChange={async (e) => {
                            await apiRequest(`/admin/bookings/${b._id}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) });
                            await qc.invalidateQueries({ queryKey: ['admin-bookings'] });
                            setToast(`Updated ${b.bookingReference}`);
                          }}
                        >
                          <option value="pending_payment">pending_payment</option>
                          <option value="confirmed">confirmed</option>
                          <option value="completed">completed</option>
                          <option value="cancelled">cancelled</option>
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {bookingsData?.meta && (
                <div className="flex justify-between items-center text-xs text-ink-muted pt-2">
                  <span>Page {bookingsData.meta.page} of {bookingsData.meta.totalPages}</span>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" disabled={!bookingsData.meta.hasPrev} onClick={() => setPage((p) => p - 1)}>Prev</Button>
                    <Button size="sm" variant="outline" disabled={!bookingsData.meta.hasNext} onClick={() => setPage((p) => p + 1)}>Next</Button>
                  </div>
                </div>
              )}
            </Card>
          )}

          {INVENTORY_SECTIONS.has(section) && (
            <div className="space-y-4">
              {section === 'coupons' && (
                <Card className="p-4">
                  <form onSubmit={createQuickCoupon} className="flex flex-wrap gap-2 items-center">
                    <Input value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="CODE (e.g. MONSOON400)" className="w-48" required />
                    <Input value={couponTitle} onChange={(e) => setCouponTitle(e.target.value)} placeholder="Title (e.g. Flat ₹400 Monsoon Off)" className="w-64" required />
                    <Button type="submit" variant="primary">Create Flat ₹400 Coupon</Button>
                  </form>
                </Card>
              )}

              <Card className="p-5 overflow-x-auto space-y-4">
                <table className="w-full text-xs min-w-[480px]">
                  <thead><tr className="border-b border-border text-left text-ink-muted"><th className="py-2">Name / Code / Title</th><th>Detail</th><th>Delete</th></tr></thead>
                  <tbody>
                    {(inventoryData?.data ?? []).map((row) => {
                      const label = String(row.name ?? row.title ?? row.trainName ?? row.operatorName ?? row.modelName ?? row.flightNumber ?? row.code ?? row._id);
                      return (
                        <tr key={String(row._id)} className="border-b border-border/60">
                          <td className="py-2.5 font-semibold text-forest">{label}</td>
                          <td className="text-ink-muted">{String(row.slug ?? row.flightNumber ?? row.trainNumber ?? row.busNumber ?? row.city ?? row.discountType ?? '')}</td>
                          <td>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ entity: section, id: String(row._id), label })}
                              className="p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                              aria-label={`Delete ${label}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            </div>
          )}

          {section === 'payments' && (
            <Card className="p-5 overflow-x-auto">
              <table className="w-full text-sm min-w-[520px]">
                <thead><tr className="border-b border-border text-left text-xs text-ink-muted"><th className="py-2">Order</th><th>Provider</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>
                  {(paymentsData?.data ?? []).map((p) => (
                    <tr key={p._id} className="border-b border-border/60">
                      <td className="py-2.5 font-mono text-xs">{p.providerOrderId}</td>
                      <td className="text-xs uppercase">{p.provider}</td>
                      <td className="font-semibold text-forest">{formatINR(p.amountPaise)}</td>
                      <td><Badge tone={p.status === 'captured' ? 'success' : 'neutral'}>{p.status}</Badge></td>
                      <td className="text-xs">{formatISTDate(p.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {section === 'refunds' && (
            <div className="space-y-3">
              {(refundsData?.data ?? []).map((r) => (
                <Card key={r._id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-forest">{r.bookingId?.bookingReference} · {formatINR(r.amountPaise)}</p>
                    <p className="text-xs text-ink-muted">{r.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="warning">{r.status}</Badge>
                    {r.status !== 'completed' && (
                      <Button size="sm" variant="primary" onClick={async () => {
                        await apiRequest(`/admin/refunds/${r._id}`, { method: 'PATCH', body: JSON.stringify({ status: 'completed' }) });
                        await qc.invalidateQueries({ queryKey: ['admin-refunds'] });
                        setToast('Refund completed.');
                      }}>Mark Completed</Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}

          {section === 'reviews' && (
            <div className="space-y-3">
              {(reviewsData?.data ?? []).map((r) => (
                <Card key={r._id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-forest">{r.title} ({r.rating}★)</p>
                    <p className="text-xs text-ink-muted">{r.userName}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={async () => {
                      await apiRequest(`/admin/reviews/${r._id}`, { method: 'PATCH', body: JSON.stringify({ isApproved: !r.isApproved }) });
                      await qc.invalidateQueries({ queryKey: ['admin-reviews'] });
                    }}>{r.isApproved ? 'Hide' : 'Approve'}</Button>
                    <Button size="sm" variant="danger" onClick={async () => {
                      await apiRequest(`/admin/reviews/${r._id}`, { method: 'DELETE' });
                      await qc.invalidateQueries({ queryKey: ['admin-reviews'] });
                    }}>Delete</Button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {section === 'support' && (
            <div className="space-y-3">
              {(supportData?.data ?? []).map((t) => (
                <Card key={t._id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-forest">{t.ticketNumber} — {t.subject}</p>
                    <p className="text-xs text-ink-muted">{t.userEmail}</p>
                  </div>
                  <Button size="sm" variant="primary" onClick={async () => {
                    await apiRequest(`/admin/support/${t._id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ status: 'resolved', adminReply: 'Thanks for reaching out — our team has resolved this request.' }),
                    });
                    await qc.invalidateQueries({ queryKey: ['admin-support'] });
                    setToast(`Resolved ${t.ticketNumber}`);
                  }}>Resolve</Button>
                </Card>
              ))}
            </div>
          )}

          {section === 'audit' && (
            <Card className="p-5 overflow-x-auto">
              <table className="w-full text-xs min-w-[540px]">
                <thead><tr className="border-b border-border text-left text-ink-muted"><th className="py-2">Time</th><th>Actor</th><th>Action</th><th>Summary</th></tr></thead>
                <tbody>
                  {(auditData?.data ?? []).map((log) => (
                    <tr key={log._id} className="border-b border-border/60">
                      <td className="py-2 whitespace-nowrap">{formatISTDate(log.createdAt)}</td>
                      <td>{log.actorEmail ?? 'system'}</td>
                      <td className="font-mono text-forest">{log.action}</td>
                      <td>{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {section === 'settings' && (
            <Card className="p-6 space-y-4">
              <h3 className="font-heading text-xl font-bold text-forest">System Settings</h3>
              {(settingsData?.data ?? []).map((s) => (
                <div key={s._id} className="p-4 rounded-xl border border-border flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs font-bold text-forest">{s.key}</p>
                    <p className="text-xs text-ink-muted">{s.description}</p>
                  </div>
                  <Field label="Value">
                    <Input value={String(s.value)} disabled className="w-40" />
                  </Field>
                </div>
              ))}
            </Card>
          )}
        </div>
      </div>

      {/* Confirmation Dialog */}
      <Modal open={Boolean(confirmDelete)} title="Confirm Deletion" onClose={() => setConfirmDelete(null)}>
        <div className="space-y-4">
          <p className="text-sm text-ink-muted">
            Are you sure you want to permanently delete <strong>{confirmDelete?.label}</strong> from <code>{confirmDelete?.entity}</code>? This action is audited.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={executeConfirmedDelete}>Delete Permanently</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
