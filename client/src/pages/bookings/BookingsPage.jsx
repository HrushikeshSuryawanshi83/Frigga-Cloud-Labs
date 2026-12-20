import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Package } from 'lucide-react';
import { bookingsApi } from '../../api/services';
import { useApi, useDebounce } from '../../hooks/useApi';
import { Card, PageHeader, DataTable, Pagination, SearchInput, StatusBadge, EmptyState, Tabs } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { formatCurrency, formatDate, customerDisplayName } from '../../utils/format';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'assigned,picked_up,in_transit', label: 'Active' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

export default function BookingsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const status = params.get('status') || '';
  const page = Number(params.get('page')) || 1;
  const q = useDebounce(search);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const { data, loading, error, reload } = useApi(
    () => bookingsApi.list({ search: q, status, from, to, page, limit: 15 }),
    [q, status, from, to, page]
  );

  const filtered = q || status || from || to;

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Every parcel request, from enquiry to delivery."
        actions={
          <Link to="/bookings/new">
            <Button icon={Plus}>New booking</Button>
          </Link>
        }
      />
      <Card>
        <div className="px-4 pt-2">
          <Tabs tabs={STATUS_TABS} value={status} onChange={(v) => setParam('status', v)} />
        </div>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setParam('page', '');
            }}
            placeholder="Search booking ID, customer, city, parcel…"
            className="flex-1"
          />
          <div className="flex items-center gap-2">
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="input w-auto" aria-label="From date" />
            <span className="text-sm text-slate-400">to</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input w-auto" aria-label="To date" />
            {(from || to) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFrom('');
                  setTo('');
                }}
              >
                Clear
              </Button>
            )}
          </div>
        </div>
        <DataTable
          rows={data?.items}
          loading={loading}
          error={error}
          onRetry={reload}
          onRowClick={(b) => navigate(`/bookings/${b._id}`)}
          columns={[
            {
              key: 'id',
              header: 'Booking',
              render: (b) => (
                <div>
                  <p className="font-medium text-slate-900">{b.bookingId}</p>
                  <p className="text-xs text-slate-500">{formatDate(b.bookingDate)}</p>
                </div>
              ),
            },
            { key: 'customer', header: 'Customer', render: (b) => customerDisplayName(b.customer) },
            {
              key: 'route',
              header: 'Route',
              render: (b) => (
                <div>
                  <p>
                    {b.pickup.city} → {b.destination.city}
                  </p>
                  <p className="max-w-[14rem] truncate text-xs text-slate-500">
                    {b.parcel.count} × {b.parcel.description}
                  </p>
                </div>
              ),
            },
            { key: 'vehicle', header: 'Vehicle', render: (b) => b.vehicle?.registrationNumber || <span className="text-slate-400">Unassigned</span> },
            { key: 'price', header: 'Customer price', align: 'right', render: (b) => formatCurrency(b.customerPrice) },
            {
              key: 'profit',
              header: 'Profit',
              align: 'right',
              render: (b) =>
                b.expectedProfit == null ? (
                  <span className="text-slate-400">—</span>
                ) : (
                  <span className={b.status === 'cancelled' ? 'text-slate-400 line-through' : b.expectedProfit < 0 ? 'text-rose-600' : 'text-emerald-600'}>
                    {formatCurrency(b.expectedProfit)}
                  </span>
                ),
            },
            { key: 'status', header: 'Status', render: (b) => <StatusBadge status={b.status} /> },
          ]}
          empty={
            <EmptyState
              icon={Package}
              title={filtered ? 'No matching bookings' : 'No bookings yet'}
              description={filtered ? 'Try different filters.' : 'Create your first parcel booking.'}
              action={
                !filtered && (
                  <Link to="/bookings/new">
                    <Button icon={Plus}>New booking</Button>
                  </Link>
                )
              }
            />
          }
        />
        <Pagination pagination={data?.pagination} onPage={(p) => setParam('page', String(p))} />
      </Card>
    </>
  );
}
