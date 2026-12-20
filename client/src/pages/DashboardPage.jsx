import { Link, useNavigate } from 'react-router-dom';
import {
  Package,
  Clock,
  Truck,
  CheckCircle2,
  Users,
  Car,
  IndianRupee,
  Receipt,
  TrendingUp,
  PiggyBank,
  ArrowRight,
  Activity,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, Legend } from 'recharts';
import { insightsApi } from '../api/services';
import { useApi } from '../hooks/useApi';
import { Card, CardHeader, PageHeader, StatCard, StatusBadge, ErrorState, EmptyState, Skeleton } from '../components/ui/Display';
import Button from '../components/ui/Button';
import { formatCurrency, formatCompact, monthLabel, timeAgo, customerDisplayName, formatDate } from '../utils/format';

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-pop">
      <p className="mb-1 font-semibold text-slate-900">{monthLabel(label)}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="num flex items-center gap-2 text-slate-600">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <span className="font-medium text-slate-900">{formatCurrency(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

const axisProps = { tick: { fontSize: 12, fill: '#64748b' }, axisLine: false, tickLine: false };

export default function DashboardPage() {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useApi(() => insightsApi.dashboard(), []);

  if (error) return <ErrorState message={error} onRetry={reload} />;

  const c = data?.counts;
  const f = data?.financials;
  const hasChartData = data?.monthly?.some((m) => m.revenue || m.received);

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Live overview of bookings, fleet and money."
        actions={
          <Link to="/reports">
            <Button variant="secondary" icon={ArrowRight}>
              Detailed reports
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard loading={loading} label="Total bookings" value={c?.bookings.total ?? 0} icon={Package} hint={`${c?.bookings.cancelled ?? 0} cancelled`} />
        <StatCard loading={loading} label="Pending" value={c?.bookings.pending ?? 0} icon={Clock} tone="amber" hint="Waiting for a vehicle" />
        <StatCard loading={loading} label="Active transport" value={c?.bookings.active ?? 0} icon={Truck} tone="violet" hint="Assigned, picked up or in transit" />
        <StatCard loading={loading} label="Delivered" value={c?.bookings.delivered ?? 0} icon={CheckCircle2} tone="emerald" />
        <StatCard loading={loading} label="Total revenue" value={formatCurrency(f?.revenue)} icon={IndianRupee} hint={`${formatCurrency(f?.deliveredRevenue)} from delivered`} />
        <StatCard loading={loading} label="Transport expenses" value={formatCurrency(f?.expenses)} icon={Receipt} tone="rose" hint="Agreed with vehicle owners" />
        <StatCard loading={loading} label="Expected profit" value={formatCurrency(f?.expectedProfit)} icon={TrendingUp} tone="sky" hint="Customer price − owner price" />
        <StatCard loading={loading} label="Realised profit" value={formatCurrency(f?.realizedProfit)} icon={PiggyBank} tone="emerald" hint="Cash received − cash paid out" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard loading={loading} label="Customers" value={c?.customers ?? 0} icon={Users} tone="slate" />
        <StatCard loading={loading} label="Vehicles" value={c?.vehicles.total ?? 0} icon={Car} tone="slate" hint={`${c?.vehicles.available ?? 0} available · ${c?.vehicles.on_trip ?? 0} on trip`} />
        <Card className="p-5 sm:col-span-2">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Outstanding</p>
          {loading ? (
            <Skeleton className="mt-3 h-7 w-48" />
          ) : (
            <div className="mt-2 grid grid-cols-2 gap-4">
              <Link to="/payments?tab=receivables" className="group rounded-lg p-2 -m-2 hover:bg-slate-50">
                <p className="num text-xl font-semibold text-amber-600">{formatCurrency(f?.receivables)}</p>
                <p className="text-xs text-slate-500 group-hover:text-slate-700">To collect from customers →</p>
              </Link>
              <Link to="/payments?tab=payables" className="group rounded-lg p-2 -m-2 hover:bg-slate-50">
                <p className="num text-xl font-semibold text-rose-600">{formatCurrency(f?.payables)}</p>
                <p className="text-xs text-slate-500 group-hover:text-slate-700">To pay vehicle owners →</p>
              </Link>
            </div>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Monthly revenue" description="Revenue vs transport expenses, last 12 months" />
          <div className="h-72 p-4">
            {loading ? (
              <Skeleton className="h-full w-full" />
            ) : !hasChartData ? (
              <EmptyState title="No revenue yet" description="Create bookings to see trends here." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.monthly} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1f4ff0" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#1f4ff0" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="period" tickFormatter={monthLabel} {...axisProps} />
                  <YAxis tickFormatter={formatCompact} width={60} {...axisProps} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" name="Revenue" dataKey="revenue" stroke="#1f4ff0" strokeWidth={2} fill="url(#rev)" />
                  <Area type="monotone" name="Expenses" dataKey="expenses" stroke="#f43f5e" strokeWidth={2} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Monthly profit" description="Expected (by booking date) vs realised (by payment date)" />
          <div className="h-72 p-4">
            {loading ? (
              <Skeleton className="h-full w-full" />
            ) : !hasChartData ? (
              <EmptyState title="No profit data yet" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthly} margin={{ top: 10, right: 10, left: 0, bottom: 0 }} barGap={2}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="period" tickFormatter={monthLabel} {...axisProps} />
                  <YAxis tickFormatter={formatCompact} width={60} {...axisProps} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f1f5f9' }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Bar name="Expected" dataKey="expectedProfit" fill="#8eb4ff" radius={[4, 4, 0, 0]} />
                  <Bar name="Realised" dataKey="realizedProfit" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader
            title="Recent bookings"
            action={
              <Link to="/bookings" className="text-xs font-medium text-brand-600 hover:text-brand-700">
                View all
              </Link>
            }
          />
          {loading ? (
            <div className="space-y-3 p-5">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : !data.recentBookings.length ? (
            <EmptyState
              icon={Package}
              title="No bookings yet"
              description="Create your first parcel booking to get started."
              action={
                <Link to="/bookings/new">
                  <Button>New booking</Button>
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentBookings.map((b) => (
                <li key={b._id}>
                  <button onClick={() => navigate(`/bookings/${b._id}`)} className="flex w-full items-center gap-4 px-5 py-3 text-left hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900">
                        {b.bookingId} <span className="font-normal text-slate-500">· {customerDisplayName(b.customer)}</span>
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {b.pickup?.city} → {b.destination?.city} · {formatDate(b.bookingDate)}
                      </p>
                    </div>
                    <div className="hidden text-right sm:block">
                      <p className="num text-sm font-medium text-slate-900">{formatCurrency(b.customerPrice)}</p>
                      {b.expectedProfit != null && <p className="num text-xs text-emerald-600">+{formatCurrency(b.expectedProfit)}</p>}
                    </div>
                    <StatusBadge status={b.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title="Recent activity" />
          {loading ? (
            <div className="space-y-3 p-5">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : !data.recentActivity.length ? (
            <EmptyState icon={Activity} title="No activity yet" />
          ) : (
            <ul className="space-y-0 px-5 py-3">
              {data.recentActivity.map((a, i) => (
                <li key={a._id} className="relative flex gap-3 pb-4 last:pb-1">
                  {i < data.recentActivity.length - 1 && <span className="absolute left-[5px] top-4 h-full w-px bg-slate-200" />}
                  <span className="relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-white bg-brand-500 ring-1 ring-brand-200" />
                  <div className="min-w-0">
                    <p className="text-sm leading-5 text-slate-700">{a.message}</p>
                    <p className="text-xs text-slate-400">
                      {timeAgo(a.createdAt)}
                      {a.user?.name ? ` · ${a.user.name}` : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
