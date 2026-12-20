import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Pencil, Route, Wrench, CheckCircle2, Ban } from 'lucide-react';
import { vehiclesApi } from '../../api/services';
import { errorMessage } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import {
  Card,
  CardHeader,
  PageHeader,
  PageLoader,
  ErrorState,
  DetailList,
  AvailabilityBadge,
  DataTable,
  Pagination,
  EmptyState,
  StatusBadge,
  Badge,
} from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import VehicleFormModal from './VehicleFormModal';
import { formatCurrency, formatDate, vehicleTypeLabel, formatNumber } from '../../utils/format';

export default function VehicleDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [editOpen, setEditOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const detail = useApi(() => vehiclesApi.get(id), [id]);
  const history = useApi(() => vehiclesApi.history(id, { page, limit: 10 }), [id, page]);

  if (detail.loading && !detail.data) return <PageLoader />;
  if (detail.error) return <ErrorState message={detail.error} onRetry={detail.reload} />;
  const { vehicle, stats } = detail.data;

  const setAvailability = async (availability) => {
    setBusy(true);
    try {
      await vehiclesApi.setAvailability(vehicle._id, { availability });
      toast.success('Availability updated');
      detail.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onTrip = vehicle.availability === 'on_trip';

  return (
    <>
      <PageHeader
        back={
          <Link to="/vehicles" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
            <ArrowLeft className="h-4 w-4" /> Vehicles
          </Link>
        }
        title={vehicle.registrationNumber}
        description={
          <span className="flex items-center gap-2">
            <AvailabilityBadge value={vehicle.availability} />
            <span>
              {vehicleTypeLabel(vehicle.vehicleType)} · {formatNumber(vehicle.capacityKg)} kg
            </span>
          </span>
        }
        actions={
          <>
            {!onTrip && vehicle.availability !== 'available' && (
              <Button variant="secondary" icon={CheckCircle2} onClick={() => setAvailability('available')} loading={busy}>
                Mark available
              </Button>
            )}
            {!onTrip && vehicle.availability !== 'maintenance' && (
              <Button variant="secondary" icon={Wrench} onClick={() => setAvailability('maintenance')} disabled={busy}>
                Maintenance
              </Button>
            )}
            {!onTrip && vehicle.availability !== 'inactive' && (
              <Button variant="secondary" icon={Ban} onClick={() => setAvailability('inactive')} disabled={busy}>
                Deactivate
              </Button>
            )}
            <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>
              Edit
            </Button>
          </>
        }
      />

      {onTrip && vehicle.currentBooking && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 border-brand-200 bg-brand-50/50 p-4">
          <p className="text-sm text-brand-900">
            Currently on trip <span className="font-semibold">{vehicle.currentBooking.bookingId}</span> ({vehicle.currentBooking.pickup?.city} →{' '}
            {vehicle.currentBooking.destination?.city})
          </p>
          <Link to={`/bookings/${vehicle.currentBooking._id}`}>
            <Button size="sm">Open booking</Button>
          </Link>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Vehicle details" />
          <div className="p-5">
            <DetailList
              items={[
                { label: 'Owner', value: vehicle.owner ? <Link to={`/owners/${vehicle.owner._id}`} className="text-brand-600">{vehicle.owner.name}</Link> : '—' },
                { label: 'Owner phone', value: vehicle.owner?.phone },
                { label: 'Make / model', value: vehicle.model || '—' },
                { label: 'Current location', value: vehicle.currentLocation || '—' },
                { label: 'Completed trips', value: stats.completedTrips },
                { label: 'Added', value: formatDate(vehicle.createdAt) },
                {
                  label: 'Preferred routes',
                  full: true,
                  value: vehicle.preferredRoutes?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {vehicle.preferredRoutes.map((r, i) => (
                        <Badge key={i}>
                          {r.from} → {r.to}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    '—'
                  ),
                },
                { label: 'Notes', value: vehicle.notes, hidden: !vehicle.notes, full: true },
              ]}
            />
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Vehicle history" description="Every booking this vehicle was assigned to" />
          <DataTable
            rows={history.data?.items}
            loading={history.loading}
            error={history.error}
            onRowClick={(a) => a.booking && navigate(`/bookings/${a.booking._id}`)}
            empty={<EmptyState icon={Route} title="No trips yet" />}
            columns={[
              { key: 'b', header: 'Booking', render: (a) => <span className="font-medium text-slate-900">{a.booking?.bookingId}</span> },
              { key: 'r', header: 'Route', render: (a) => (a.booking ? `${a.booking.pickup.city} → ${a.booking.destination.city}` : '—') },
              { key: 'd', header: 'Assigned', render: (a) => formatDate(a.assignedAt) },
              { key: 'c', header: 'Agreed', align: 'right', render: (a) => formatCurrency(a.agreedCost) },
              { key: 's', header: 'Assignment', render: (a) => <Badge>{a.status}</Badge> },
              { key: 'bs', header: 'Booking status', render: (a) => a.booking && <StatusBadge status={a.booking.status} /> },
            ]}
          />
          <Pagination pagination={history.data?.pagination} onPage={setPage} />
        </Card>
      </div>

      <VehicleFormModal open={editOpen} vehicle={vehicle} onClose={() => setEditOpen(false)} onSaved={detail.reload} />
    </>
  );
}
