import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Truck, Pencil, Trash2 } from 'lucide-react';
import { vehiclesApi } from '../../api/services';
import { errorMessage } from '../../api/client';
import { useApi, useDebounce } from '../../hooks/useApi';
import { Card, PageHeader, DataTable, Pagination, SearchInput, FilterSelect, AvailabilityBadge, EmptyState } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import VehicleFormModal from './VehicleFormModal';
import { VEHICLE_TYPES, vehicleTypeLabel, formatNumber } from '../../utils/format';

export default function VehiclesPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [availability, setAvailability] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const q = useDebounce(search);

  const { data, loading, error, reload } = useApi(
    () => vehiclesApi.list({ search: q, vehicleType, availability, page, limit: 15 }),
    [q, vehicleType, availability, page]
  );

  const onRemove = async () => {
    setBusy(true);
    try {
      const res = await vehiclesApi.remove(deleting._id);
      toast.success(res.message);
      setDeleting(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const filtered = q || vehicleType || availability;
  const resetPage = (fn) => (v) => {
    fn(v);
    setPage(1);
  };

  return (
    <>
      <PageHeader
        title="Vehicles"
        description="Every tempo and truck in your network, with live availability."
        actions={
          <Button icon={Plus} onClick={() => setEditing({})}>
            Add vehicle
          </Button>
        }
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row">
          <SearchInput value={search} onChange={resetPage(setSearch)} placeholder="Search registration, owner, location, route…" className="flex-1" />
          <FilterSelect value={vehicleType} onChange={resetPage(setVehicleType)} placeholder="All types" options={VEHICLE_TYPES} />
          <FilterSelect
            value={availability}
            onChange={resetPage(setAvailability)}
            placeholder="Any availability"
            options={[
              { value: 'available', label: 'Available' },
              { value: 'on_trip', label: 'On trip' },
              { value: 'maintenance', label: 'Maintenance' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
        </div>
        <DataTable
          rows={data?.items}
          loading={loading}
          error={error}
          onRetry={reload}
          onRowClick={(v) => navigate(`/vehicles/${v._id}`)}
          columns={[
            {
              key: 'reg',
              header: 'Vehicle',
              render: (v) => (
                <div>
                  <p className="font-medium tracking-wide text-slate-900">{v.registrationNumber}</p>
                  <p className="text-xs text-slate-500">
                    {vehicleTypeLabel(v.vehicleType)}
                    {v.model ? ` · ${v.model}` : ''}
                  </p>
                </div>
              ),
            },
            { key: 'owner', header: 'Owner', render: (v) => v.owner?.name || '—' },
            { key: 'cap', header: 'Capacity', align: 'right', render: (v) => `${formatNumber(v.capacityKg)} kg` },
            { key: 'loc', header: 'Location', render: (v) => v.currentLocation || '—' },
            {
              key: 'av',
              header: 'Availability',
              render: (v) => (
                <div className="flex items-center gap-2">
                  <AvailabilityBadge value={v.availability} />
                  {v.currentBooking && <span className="text-xs text-slate-500">{v.currentBooking.bookingId}</span>}
                </div>
              ),
            },
            {
              key: 'actions',
              header: '',
              align: 'right',
              render: (v) => (
                <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                  <Button variant="ghost" size="icon-sm" onClick={() => setEditing(v)} aria-label="Edit">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="danger-ghost" size="icon-sm" onClick={() => setDeleting(v)} aria-label="Delete" disabled={v.availability === 'on_trip'}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ),
            },
          ]}
          empty={
            <EmptyState
              icon={Truck}
              title={filtered ? 'No matching vehicles' : 'No vehicles yet'}
              description={filtered ? 'Try different filters.' : 'Add vehicles so you can assign them to bookings.'}
              action={!filtered && <Button icon={Plus} onClick={() => setEditing({})}>Add vehicle</Button>}
            />
          }
        />
        <Pagination pagination={data?.pagination} onPage={setPage} />
      </Card>

      <VehicleFormModal open={editing !== null} vehicle={editing?._id ? editing : null} onClose={() => setEditing(null)} onSaved={reload} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={onRemove}
        loading={busy}
        title="Remove vehicle?"
        message={`${deleting?.registrationNumber} will be deleted. Vehicles with trip history are marked inactive instead.`}
        confirmLabel="Remove"
      />
    </>
  );
}
