import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, ShieldCheck, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatINR, formatISTDate } from '@yatra-mitra/shared';
import { API_BASE_URL, apiRequest } from '../lib/api';
import { Alert, Badge, Button, Card, Input, Select, Skeleton } from '../components/ui/Primitives';

const ADMIN_TABS = [
  'analytics',
  'users',
  'bookings',
  'payments',
  'refunds',
  'inventory',
  'reviews',
  'support',
  'audit',
] as const;

type AdminTab = (typeof ADMIN_TABS)[number];

const INVENTORY_ENTITIES = ['destinations', 'flights', 'hotels', 'trains', 'buses', 'cabs', 'packages', 'coupons'] as const;

export default function AdminDashboardPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [entity, setEntity] = useState<(typeof INVENTORY_ENTITIES)[number]>('destinations');
  const [toast, setToast] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponTitle, setCouponTitle] = useState('');

  const { data: analyticsData, isLoading: aLoad } = useQuery({
    queryKey: ['admin-analytics'],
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
        trends: { date: string; bookings: number; volumePaise: number }[];
      }>('/admin/analytics'),
  });

  const { data: usersData } = useQuery({
    queryKey: ['admin-users'],
    enabled: tab === 'users',
    queryFn: () => apiRequest<{ _id: string; fullName: string; email: string; role: string; isActive: boolean; createdAt: string }[]>('/admin/users'),
  });

  const { data: bookingsData } = useQuery({
    queryKey: ['admin-bookings'],
    enabled: tab === 'bookings',
    queryFn: () => apiRequest<{ _id: string; bookingReference: string; bookingType: string; status: string; contactEmail: string; pricing: { totalAmountPaise: number }; travelDate: string }[]>('/admin/bookings'),
  });

  const { data: paymentsData } = useQuery({
    queryKey: ['admin-payments'],
    enabled: tab === 'payments',
    queryFn: () => apiRequest<{ _id: string; provider: string; providerOrderId: string; amountPaise: number; status: string; createdAt: string }[]>('/admin/payments'),
  });

  const { data: refundsData } = useQuery({
    queryKey: ['admin-refunds'],
    enabled: tab === 'refunds',
    queryFn: () => apiRequest<{ _id: string; amountPaise: number; reason: string; status: string; bookingId?: { bookingReference?: string } }[]>('/admin/refunds'),
  });

  const { data: inventoryData } = useQuery({
    queryKey: ['admin-inventory', entity],
    enabled: tab === 'inventory',
    queryFn: () => apiRequest<Record<string, unknown>[]>(`/admin/inventory/${entity}`),
  });

  const { data: reviewsData } = useQuery({
    queryKey: ['admin-reviews'],
    enabled: tab === 'reviews',
    queryFn: () => apiRequest<{ _id: string; userName: string; title: string; rating: number; isApproved: boolean }[]>('/admin/reviews'),
  });

  const { data: supportData } = useQuery({
    queryKey: ['admin-support'],
    enabled: tab === 'support',
    queryFn: () => apiRequest<{ _id: string; ticketNumber: string; subject: string; userEmail: string; status: string }[]>('/admin/support'),
  });

  const { data: auditData } = useQuery({
    queryKey: ['admin-audit'],
    enabled: tab === 'audit',
    queryFn: () => apiRequest<{ _id: string; action: string; entityType: string; actorEmail?: string; summary: string; createdAt: string }[]>('/admin/audit-logs'),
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

  const kpis = analyticsData?.data?.kpis;

  return (
    <div className="ym-container py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-forest flex items-center gap-2.5">
            <ShieldCheck className="h-7 w-7 text-gold-dark" /> Operations Admin Panel
          </h1>
          <p className="text-sm text-ink-muted">RBAC-protected controls with full audit logging and CSV export.</p>
        </div>
        <a
          href={`${API_BASE_URL}/admin/bookings/export`}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border bg-white text-sm font-medium text-forest hover:border-forest"
        >
          <Download className="h-4 w-4" /> Export Bookings CSV
        </a>
      </div>

      {toast && <Alert tone="success">{toast}</Alert>}

      <div className="flex flex-wrap gap-1.5 pb-2 border-b border-border">
        {ADMIN_TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold uppercase tracking-wide cursor-pointer transition ${
              tab === t ? 'bg-forest text-white' : 'bg-white border border-border text-ink-muted hover:text-forest'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'analytics' && (
        aLoad ? <Skeleton className="h-64" /> : kpis && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <Card className="p-5"><p className="text-xs text-ink-muted">Total Users</p><p className="font-heading text-2xl font-bold text-forest mt-1">{kpis.totalUsers}</p></Card>
              <Card className="p-5"><p className="text-xs text-ink-muted">Total Bookings</p><p className="font-heading text-2xl font-bold text-forest mt-1">{kpis.totalBookings}</p></Card>
              <Card className="p-5"><p className="text-xs text-ink-muted">Verified Revenue</p><p className="font-heading text-2xl font-bold text-gold-dark mt-1">{formatINR(kpis.verifiedRevenuePaise)}</p></Card>
              <Card className="p-5"><p className="text-xs text-ink-muted">Pending</p><p className="font-heading text-2xl font-bold text-amber-700 mt-1">{kpis.pendingBookings}</p></Card>
              <Card className="p-5"><p className="text-xs text-ink-muted">Cancelled</p><p className="font-heading text-2xl font-bold text-red-700 mt-1">{kpis.cancelledBookings}</p></Card>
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

      {tab === 'users' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-sm">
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
                    }}>{u.isActive ? 'Disable' : 'Enable'}</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'bookings' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-sm">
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
        </Card>
      )}

      {tab === 'payments' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-sm">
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

      {tab === 'refunds' && (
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

      {tab === 'inventory' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {INVENTORY_ENTITIES.map((ent) => (
              <button
                key={ent}
                type="button"
                onClick={() => setEntity(ent)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${entity === ent ? 'bg-gold text-forest-dark' : 'bg-white border border-border text-ink-muted'}`}
              >
                {ent}
              </button>
            ))}
          </div>

          {entity === 'coupons' && (
            <Card className="p-4">
              <form onSubmit={createQuickCoupon} className="flex flex-wrap gap-2 items-center">
                <Input value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="CODE (e.g. MONSOON400)" className="w-48" required />
                <Input value={couponTitle} onChange={(e) => setCouponTitle(e.target.value)} placeholder="Title (e.g. Flat ₹400 Monsoon Off)" className="w-64" required />
                <Button type="submit" variant="primary">Create Flat ₹400 Coupon</Button>
              </form>
            </Card>
          )}

          <Card className="p-5 overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="border-b border-border text-left text-ink-muted"><th className="py-2">Name / Code / Title</th><th>Detail</th><th>Delete</th></tr></thead>
              <tbody>
                {(inventoryData?.data ?? []).map((row) => (
                  <tr key={String(row._id)} className="border-b border-border/60">
                    <td className="py-2.5 font-semibold text-forest">{String(row.name ?? row.title ?? row.trainName ?? row.operatorName ?? row.modelName ?? row.flightNumber ?? row.code ?? row._id)}</td>
                    <td className="text-ink-muted">{String(row.slug ?? row.flightNumber ?? row.trainNumber ?? row.busNumber ?? row.city ?? row.discountType ?? '')}</td>
                    <td>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/admin/inventory/${entity}/${String(row._id)}`, { method: 'DELETE' });
                          await qc.invalidateQueries({ queryKey: ['admin-inventory', entity] });
                          setToast(`Deleted record from ${entity}.`);
                        }}
                        className="p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                        aria-label="Delete item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === 'reviews' && (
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

      {tab === 'support' && (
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

      {tab === 'audit' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-xs">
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
    </div>
  );
}
