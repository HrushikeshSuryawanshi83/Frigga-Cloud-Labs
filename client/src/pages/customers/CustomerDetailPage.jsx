import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Pencil, Plus, Package, Power } from 'lucide-react';
import { customersApi } from '../../api/services';
import { errorMessage } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Card, CardHeader, PageHeader, PageLoader, ErrorState, DetailList, ActiveBadge, StatCard, DataTable, Pagination, StatusBadge, EmptyState, Badge } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import CustomerFormModal from './CustomerFormModal';
import { formatCurrency, formatDate } from '../../utils/format';

export default function CustomerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [editOpen, setEditOpen] = useState(false);
  const detail = useApi(() => customersApi.get(id), [id]);
  const history = useApi(() => customersApi.bookings(id, { page, limit: 10 }), [id, page]);

  if (detail.loading && !detail.data) return <PageLoader />;
  if (detail.error) return <ErrorState message={detail.error} onRetry={detail.reload} />;
  const { customer, stats } = detail.data;

  const toggleStatus = async () => {
    try {
      await customersApi.setStatus(customer._id, !customer.isActive);
      toast.success(customer.isActive ? 'Customer deactivated' : 'Customer reactivated');
      detail.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const addr = customer.address || {};
  return (
    <>
      <PageHeader
        back={
          <Link to="/customers" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
            <ArrowLeft className="h-4 w-4" /> Customers
          </Link>
        }
        title={customer.businessName || customer.name}
        description={
          <span className="flex items-center gap-2">
            <ActiveBadge active={customer.isActive} />
            <Badge>{customer.type === 'business' ? 'Business' : 'Individual'}</Badge>
          </span>
        }
        actions={
          <>
            <Button variant="secondary" icon={Power} onClick={toggleStatus}>
              {customer.isActive ? 'Deactivate' : 'Reactivate'}
            </Button>
            <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>
              Edit
            </Button>
            {customer.isActive && (
              <Button icon={Plus} onClick={() => navigate(`/bookings/new?customer=${customer._id}`)}>
                New booking
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Bookings" value={stats.counts.total} hint={`${stats.counts.delivered} delivered · ${stats.counts.cancelled} cancelled`} />
        <StatCard label="Business value" value={formatCurrency(stats.revenue)} tone="brand" />
        <StatCard label="Received" value={formatCurrency(stats.received)} tone="emerald" />
        <StatCard label="Outstanding" value={formatCurrency(stats.receivables)} tone="amber" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Contact details" />
          <div className="p-5">
            <DetailList
              items={[
                { label: customer.type === 'business' ? 'Contact person' : 'Name', value: customer.name },
                { label: 'Phone', value: <a href={`tel:${customer.phone}`} className="text-brand-600">{customer.phone}</a> },
                { label: 'Alternate phone', value: customer.alternatePhone, hidden: !customer.alternatePhone },
                { label: 'Email', value: customer.email, hidden: !customer.email },
                { label: 'GSTIN', value: customer.gstin, hidden: !customer.gstin },
                { label: 'Address', value: [addr.line, addr.city, addr.state, addr.pincode].filter(Boolean).join(', ') || '—', full: true },
                { label: 'Notes', value: customer.notes, hidden: !customer.notes, full: true },
                { label: 'Customer since', value: formatDate(customer.createdAt) },
              ]}
            />
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Booking history" />
          <DataTable
            rows={history.data?.items}
            loading={history.loading}
            error={history.error}
            onRowClick={(b) => navigate(`/bookings/${b._id}`)}
            empty={<EmptyState icon={Package} title="No bookings yet" />}
            columns={[
              { key: 'bookingId', header: 'Booking', render: (b) => <span className="font-medium text-slate-900">{b.bookingId}</span> },
              { key: 'route', header: 'Route', render: (b) => `${b.pickup.city} → ${b.destination.city}` },
              { key: 'date', header: 'Date', render: (b) => formatDate(b.bookingDate) },
              { key: 'price', header: 'Price', align: 'right', render: (b) => formatCurrency(b.customerPrice) },
              { key: 'status', header: 'Status', render: (b) => <StatusBadge status={b.status} /> },
            ]}
          />
          <Pagination pagination={history.data?.pagination} onPage={setPage} />
        </Card>
      </div>

      <CustomerFormModal open={editOpen} customer={customer} onClose={() => setEditOpen(false)} onSaved={detail.reload} />
    </>
  );
}
