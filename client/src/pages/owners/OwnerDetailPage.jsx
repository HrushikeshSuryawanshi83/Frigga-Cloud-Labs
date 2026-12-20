import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Pencil, Plus, Power, Truck, Wallet, Route } from 'lucide-react';
import { ownersApi } from '../../api/services';
import { errorMessage } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import {
  Card,
  CardHeader,
  PageHeader,
  PageLoader,
  ErrorState,
  DetailList,
  ActiveBadge,
  StatCard,
  DataTable,
  Pagination,
  EmptyState,
  AvailabilityBadge,
  Tabs,
  StatusBadge,
  Badge,
} from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import OwnerFormModal from './OwnerFormModal';
import VehicleFormModal from '../vehicles/VehicleFormModal';
import { formatCurrency, formatDate, methodLabel, vehicleTypeLabel, formatNumber } from '../../utils/format';

export default function OwnerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState('vehicles');
  const [page, setPage] = useState(1);
  const [editOpen, setEditOpen] = useState(false);
  const [vehicleOpen, setVehicleOpen] = useState(false);
  const detail = useApi(() => ownersApi.get(id), [id]);
  const payments = useApi(() => ownersApi.payments(id, { page, limit: 10 }), [id, page, tab], { enabled: tab === 'payments' });
  const trips = useApi(() => ownersApi.assignments(id, { page, limit: 10 }), [id, page, tab], { enabled: tab === 'trips' });

  if (detail.loading && !detail.data) return <PageLoader />;
  if (detail.error) return <ErrorState message={detail.error} onRetry={detail.reload} />;
  const { owner, vehicles, stats } = detail.data;

  const toggleStatus = async () => {
    try {
      await ownersApi.setStatus(owner._id, !owner.isActive);
      toast.success(owner.isActive ? 'Owner deactivated' : 'Owner reactivated');
      detail.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <>
      <PageHeader
        back={
          <Link to="/owners" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
            <ArrowLeft className="h-4 w-4" /> Vehicle owners
          </Link>
        }
        title={owner.name}
        description={<ActiveBadge active={owner.isActive} />}
        actions={
          <>
            <Button variant="secondary" icon={Power} onClick={toggleStatus}>
              {owner.isActive ? 'Deactivate' : 'Reactivate'}
            </Button>
            <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>
              Edit
            </Button>
            {owner.isActive && (
              <Button icon={Plus} onClick={() => setVehicleOpen(true)}>
                Add vehicle
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Vehicles" value={vehicles.length} icon={Truck} tone="slate" />
        <StatCard label="Trips" value={stats.trips} icon={Route} tone="violet" />
        <StatCard label="Total paid" value={formatCurrency(stats.totalPaid)} icon={Wallet} tone="emerald" hint={`of ${formatCurrency(stats.totalEarned)} agreed`} />
        <StatCard label="Outstanding payable" value={formatCurrency(stats.outstanding)} tone="rose" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Owner details" />
          <div className="p-5">
            <DetailList
              items={[
                { label: 'Phone', value: <a href={`tel:${owner.phone}`} className="text-brand-600">{owner.phone}</a> },
                { label: 'Alternate phone', value: owner.alternatePhone, hidden: !owner.alternatePhone },
                { label: 'UPI ID', value: owner.upiId, hidden: !owner.upiId },
                { label: 'Email', value: owner.email, hidden: !owner.email },
                { label: 'City', value: owner.address?.city },
                {
                  label: 'Preferred routes',
                  full: true,
                  value: owner.preferredRoutes?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {owner.preferredRoutes.map((r, i) => (
                        <Badge key={i}>
                          {r.from} → {r.to}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    '—'
                  ),
                },
                { label: 'Notes', value: owner.notes, hidden: !owner.notes, full: true },
              ]}
            />
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div className="px-5 pt-2">
            <Tabs
              value={tab}
              onChange={(t) => {
                setTab(t);
                setPage(1);
              }}
              tabs={[
                { value: 'vehicles', label: 'Vehicles', count: vehicles.length },
                { value: 'trips', label: 'Trip history' },
                { value: 'payments', label: 'Payment history' },
              ]}
            />
          </div>
          {tab === 'vehicles' && (
            <DataTable
              rows={vehicles}
              onRowClick={(v) => navigate(`/vehicles/${v._id}`)}
              empty={<EmptyState icon={Truck} title="No vehicles yet" description="Add this owner's tempos and trucks." />}
              columns={[
                { key: 'reg', header: 'Registration', render: (v) => <span className="font-medium text-slate-900">{v.registrationNumber}</span> },
                { key: 'type', header: 'Type', render: (v) => vehicleTypeLabel(v.vehicleType) },
                { key: 'cap', header: 'Capacity', align: 'right', render: (v) => `${formatNumber(v.capacityKg)} kg` },
                { key: 'loc', header: 'Location', render: (v) => v.currentLocation || '—' },
                { key: 'av', header: 'Status', render: (v) => <AvailabilityBadge value={v.availability} /> },
              ]}
            />
          )}
          {tab === 'trips' && (
            <>
              <DataTable
                rows={trips.data?.items}
                loading={trips.loading}
                error={trips.error}
                onRowClick={(a) => a.booking && navigate(`/bookings/${a.booking._id}`)}
                empty={<EmptyState icon={Route} title="No trips yet" />}
                columns={[
                  { key: 'b', header: 'Booking', render: (a) => <span className="font-medium text-slate-900">{a.booking?.bookingId}</span> },
                  { key: 'r', header: 'Route', render: (a) => (a.booking ? `${a.booking.pickup.city} → ${a.booking.destination.city}` : '—') },
                  { key: 'v', header: 'Vehicle', render: (a) => a.vehicle?.registrationNumber },
                  { key: 'c', header: 'Agreed', align: 'right', render: (a) => formatCurrency(a.agreedCost) },
                  { key: 's', header: 'Assignment', render: (a) => <Badge>{a.status}</Badge> },
                  { key: 'bs', header: 'Booking', render: (a) => a.booking && <StatusBadge status={a.booking.status} /> },
                ]}
              />
              <Pagination pagination={trips.data?.pagination} onPage={setPage} />
            </>
          )}
          {tab === 'payments' && (
            <>
              <DataTable
                rows={payments.data?.items}
                loading={payments.loading}
                error={payments.error}
                empty={<EmptyState icon={Wallet} title="No payments yet" />}
                columns={[
                  { key: 'd', header: 'Date', render: (p) => formatDate(p.paidAt) },
                  { key: 'b', header: 'Booking', render: (p) => p.booking?.bookingId },
                  { key: 'k', header: 'Type', render: (p) => (p.kind === 'refund' ? <Badge className="bg-amber-50 text-amber-700 ring-amber-600/20">Refund</Badge> : 'Payment') },
                  { key: 'm', header: 'Method', render: (p) => methodLabel(p.method) },
                  { key: 'a', header: 'Amount', align: 'right', render: (p) => formatCurrency(p.amount) },
                ]}
              />
              <Pagination pagination={payments.data?.pagination} onPage={setPage} />
            </>
          )}
        </Card>
      </div>

      <OwnerFormModal open={editOpen} owner={owner} onClose={() => setEditOpen(false)} onSaved={detail.reload} />
      <VehicleFormModal open={vehicleOpen} defaultOwner={owner} onClose={() => setVehicleOpen(false)} onSaved={detail.reload} />
    </>
  );
}
