import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Form';
import RoutesEditor from '../../components/shared/RoutesEditor';
import AsyncSelect from '../../components/shared/AsyncSelect';
import { vehiclesApi, ownersApi } from '../../api/services';
import { errorMessage, fieldErrors } from '../../api/client';
import { VEHICLE_TYPES, cleanRoutes } from '../../utils/format';

const EMPTY = {
  owner: null,
  registrationNumber: '',
  vehicleType: 'tempo',
  model: '',
  capacityKg: '',
  currentLocation: '',
  availability: 'available',
  preferredRoutes: [],
  notes: '',
};

export default function VehicleFormModal({ open, onClose, vehicle, defaultOwner, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(vehicle?._id);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (vehicle) {
      setForm({
        ...EMPTY,
        ...Object.fromEntries(Object.entries(vehicle).filter(([k, v]) => k in EMPTY && v != null)),
        owner: vehicle.owner && typeof vehicle.owner === 'object' ? vehicle.owner : null,
        preferredRoutes: (vehicle.preferredRoutes || []).map((r) => ({ from: r.from, to: r.to })),
      });
    } else {
      setForm({ ...EMPTY, owner: defaultOwner || null, currentLocation: defaultOwner?.address?.city || '' });
    }
  }, [open, vehicle, defaultOwner]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.owner) {
      setErrors({ owner: 'Select the vehicle owner' });
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      const body = {
        owner: form.owner._id,
        registrationNumber: form.registrationNumber,
        vehicleType: form.vehicleType,
        model: form.model,
        capacityKg: Number(form.capacityKg),
        currentLocation: form.currentLocation,
        preferredRoutes: cleanRoutes(form.preferredRoutes),
        notes: form.notes,
      };
      if (!isEdit) body.availability = form.availability;
      const saved = isEdit ? await vehiclesApi.update(vehicle._id, body) : await vehiclesApi.create(body);
      toast.success(isEdit ? 'Vehicle updated' : 'Vehicle added');
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? 'Edit vehicle' : 'Add vehicle'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="vehicle-form" loading={saving}>
            {isEdit ? 'Save changes' : 'Add vehicle'}
          </Button>
        </>
      }
    >
      <form id="vehicle-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <AsyncSelect
            label="Owner"
            required
            value={form.owner}
            onChange={(o) => setForm((f) => ({ ...f, owner: o }))}
            load={(search) => ownersApi.list({ search, status: 'active', limit: 20 }).then((r) => r.items)}
            getLabel={(o) => o.name}
            getSub={(o) => [o.phone, o.address?.city].filter(Boolean).join(' · ')}
            placeholder="Search owners…"
            error={errors.owner}
            disabled={isEdit && vehicle?.availability === 'on_trip'}
          />
        </div>
        <Input
          label="Registration number"
          name="registrationNumber"
          required
          value={form.registrationNumber}
          onChange={(e) => setForm((f) => ({ ...f, registrationNumber: e.target.value.toUpperCase() }))}
          error={errors.registrationNumber}
          placeholder="MH12AB1234"
        />
        <Select label="Vehicle type" name="vehicleType" required value={form.vehicleType} onChange={set('vehicleType')} options={VEHICLE_TYPES} error={errors.vehicleType} />
        <Input label="Capacity (kg)" name="capacityKg" type="number" min="1" step="1" required value={form.capacityKg} onChange={set('capacityKg')} error={errors.capacityKg} />
        <Input label="Make / model" name="model" value={form.model} onChange={set('model')} placeholder="Tata 407" />
        <Input label="Current location" name="currentLocation" value={form.currentLocation} onChange={set('currentLocation')} placeholder="City" hint="Used by vehicle matching" />
        {!isEdit && (
          <Select
            label="Availability"
            name="availability"
            value={form.availability}
            onChange={set('availability')}
            options={[
              { value: 'available', label: 'Available' },
              { value: 'maintenance', label: 'Maintenance' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
        )}
        <RoutesEditor value={form.preferredRoutes} onChange={(v) => setForm((f) => ({ ...f, preferredRoutes: v }))} />
        <Textarea label="Notes" name="notes" className="sm:col-span-2" value={form.notes} onChange={set('notes')} rows={2} />
      </form>
    </Modal>
  );
}
