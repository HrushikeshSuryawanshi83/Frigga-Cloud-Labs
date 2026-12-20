import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Plus, TrendingUp } from 'lucide-react';
import { bookingsApi, customersApi } from '../../api/services';
import { errorMessage, fieldErrors } from '../../api/client';
import { Card, PageHeader, PageLoader, ErrorState } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { Input, Select, Textarea, FormSection } from '../../components/ui/Form';
import AsyncSelect from '../../components/shared/AsyncSelect';
import CustomerFormModal from '../customers/CustomerFormModal';
import { VEHICLE_TYPES, formatCurrency, toInputDate, customerDisplayName } from '../../utils/format';

const place = { city: '', address: '', pincode: '', contactName: '', contactPhone: '' };
const EMPTY = {
  customer: null,
  pickup: { ...place },
  destination: { ...place },
  parcel: { description: '', count: 1, weightKg: '' },
  vehicleRequirement: { vehicleType: '', minCapacityKg: '', notes: '' },
  bookingDate: toInputDate(new Date()),
  expectedDeliveryDate: '',
  customerPrice: '',
  ownerPrice: '',
  notes: '',
};

const pick = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj?.[k] ?? '']));

export default function BookingFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState(EMPTY);
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(isEdit || Boolean(params.get('customer')));
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);

  useEffect(() => {
    if (isEdit) {
      bookingsApi
        .get(id)
        .then(({ booking: b }) => {
          setBooking(b);
          setForm({
            customer: b.customer,
            pickup: pick(b.pickup, Object.keys(place)),
            destination: pick(b.destination, Object.keys(place)),
            parcel: { description: b.parcel.description, count: b.parcel.count, weightKg: b.parcel.weightKg || '' },
            vehicleRequirement: {
              vehicleType: b.vehicleRequirement?.vehicleType || '',
              minCapacityKg: b.vehicleRequirement?.minCapacityKg || '',
              notes: b.vehicleRequirement?.notes || '',
            },
            bookingDate: toInputDate(b.bookingDate),
            expectedDeliveryDate: toInputDate(b.expectedDeliveryDate),
            customerPrice: b.customerPrice,
            ownerPrice: b.ownerPrice ?? '',
            notes: b.notes || '',
          });
        })
        .catch((err) => setLoadError(errorMessage(err)))
        .finally(() => setLoading(false));
    } else if (params.get('customer')) {
      customersApi
        .get(params.get('customer'))
        .then(({ customer }) => setForm((f) => ({ ...f, customer, pickup: { ...f.pickup, city: customer.address?.city || '' } })))
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [id, isEdit, params]);

  const locked = isEdit && booking && !['pending', 'assigned'].includes(booking.status);
  const hasAssignment = Boolean(booking?.currentAssignment);

  const profit = useMemo(() => {
    if (form.customerPrice === '' || form.ownerPrice === '') return null;
    return Math.round((Number(form.customerPrice) - Number(form.ownerPrice)) * 100) / 100;
  }, [form.customerPrice, form.ownerPrice]);

  const setNested = (group, key) => (e) => setForm((f) => ({ ...f, [group]: { ...f[group], [key]: e.target.value } }));
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.customer) {
      setErrors({ customer: 'Select a customer' });
      return;
    }
    setSaving(true);
    setErrors({});
    const body = locked
      ? { notes: form.notes, expectedDeliveryDate: form.expectedDeliveryDate || null }
      : {
          customer: form.customer._id,
          pickup: form.pickup,
          destination: form.destination,
          parcel: { description: form.parcel.description, count: Number(form.parcel.count) || 1, weightKg: Number(form.parcel.weightKg) || 0 },
          vehicleRequirement: {
            vehicleType: form.vehicleRequirement.vehicleType || null,
            minCapacityKg: Number(form.vehicleRequirement.minCapacityKg) || 0,
            notes: form.vehicleRequirement.notes,
          },
          bookingDate: form.bookingDate || undefined,
          expectedDeliveryDate: form.expectedDeliveryDate || null,
          customerPrice: Number(form.customerPrice),
          notes: form.notes,
        };
    if (!locked && !hasAssignment) body.ownerPrice = form.ownerPrice === '' ? null : Number(form.ownerPrice);
    if (!locked && hasAssignment && form.ownerPrice !== '') body.ownerPrice = Number(form.ownerPrice);
    if (locked && !body.expectedDeliveryDate) delete body.expectedDeliveryDate;

    try {
      const saved = isEdit ? await bookingsApi.update(id, body) : await bookingsApi.create(body);
      toast.success(isEdit ? 'Booking updated' : `Booking ${saved.bookingId} created`);
      navigate(`/bookings/${saved._id}`);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader />;
  if (loadError) return <ErrorState message={loadError} />;

  return (
    <>
      <PageHeader
        back={
          <Link to={isEdit ? `/bookings/${id}` : '/bookings'} className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
            <ArrowLeft className="h-4 w-4" /> {isEdit ? booking?.bookingId : 'Bookings'}
          </Link>
        }
        title={isEdit ? `Edit ${booking?.bookingId}` : 'New booking'}
        description={locked ? 'This booking is in progress or closed — only notes and expected delivery date can change.' : 'Capture the parcel request and the price agreed with the customer.'}
      />

      <form onSubmit={submit}>
        <Card className="space-y-6 p-6">
          <FormSection title="Customer" description="Who is sending this parcel?">
            <div className="sm:col-span-2">
              <AsyncSelect
                label="Customer"
                required
                value={form.customer}
                onChange={(c) => setForm((f) => ({ ...f, customer: c }))}
                load={(search) => customersApi.list({ search, status: 'active', limit: 20 }).then((r) => r.items)}
                getLabel={customerDisplayName}
                getSub={(c) => [c.businessName ? c.name : null, c.phone, c.address?.city].filter(Boolean).join(' · ')}
                placeholder="Search customers by name or phone…"
                error={errors.customer}
                disabled={locked || (isEdit && booking?.status !== 'pending')}
              />
              {!isEdit && (
                <button type="button" onClick={() => setNewCustomerOpen(true)} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700">
                  <Plus className="h-3.5 w-3.5" /> Add a new customer
                </button>
              )}
            </div>
          </FormSection>

          <FormSection title="Pickup" description="Where the vehicle collects the parcel.">
            <Input label="City" name="pickup.city" required value={form.pickup.city} onChange={setNested('pickup', 'city')} error={errors['pickup.city']} disabled={locked} />
            <Input label="Pincode" name="pickup.pincode" value={form.pickup.pincode} onChange={setNested('pickup', 'pincode')} error={errors['pickup.pincode']} maxLength={6} disabled={locked} />
            <Input label="Address" name="pickup.address" className="sm:col-span-2" value={form.pickup.address} onChange={setNested('pickup', 'address')} disabled={locked} />
            <Input label="Contact name" name="pickup.contactName" value={form.pickup.contactName} onChange={setNested('pickup', 'contactName')} disabled={locked} />
            <Input label="Contact phone" name="pickup.contactPhone" value={form.pickup.contactPhone} onChange={setNested('pickup', 'contactPhone')} error={errors['pickup.contactPhone']} disabled={locked} />
          </FormSection>

          <FormSection title="Destination" description="Where the parcel is delivered.">
            <Input label="City" name="destination.city" required value={form.destination.city} onChange={setNested('destination', 'city')} error={errors['destination.city']} disabled={locked} />
            <Input label="Pincode" name="destination.pincode" value={form.destination.pincode} onChange={setNested('destination', 'pincode')} error={errors['destination.pincode']} maxLength={6} disabled={locked} />
            <Input label="Address" name="destination.address" className="sm:col-span-2" value={form.destination.address} onChange={setNested('destination', 'address')} disabled={locked} />
            <Input label="Receiver name" name="destination.contactName" value={form.destination.contactName} onChange={setNested('destination', 'contactName')} disabled={locked} />
            <Input label="Receiver phone" name="destination.contactPhone" value={form.destination.contactPhone} onChange={setNested('destination', 'contactPhone')} error={errors['destination.contactPhone']} disabled={locked} />
          </FormSection>

          <FormSection title="Parcel & vehicle" description="Used by the matching engine to suggest vehicles.">
            <Textarea label="Parcel description" name="parcel.description" required className="sm:col-span-2" rows={2} value={form.parcel.description} onChange={setNested('parcel', 'description')} error={errors['parcel.description']} disabled={locked} />
            <Input label="Number of parcels" name="parcel.count" type="number" min="1" required value={form.parcel.count} onChange={setNested('parcel', 'count')} error={errors['parcel.count']} disabled={locked} />
            <Input label="Total weight (kg)" name="parcel.weightKg" type="number" min="0" step="0.1" value={form.parcel.weightKg} onChange={setNested('parcel', 'weightKg')} error={errors['parcel.weightKg']} disabled={locked} />
            <Select label="Vehicle type needed" name="vehicleRequirement.vehicleType" value={form.vehicleRequirement.vehicleType} onChange={setNested('vehicleRequirement', 'vehicleType')} options={VEHICLE_TYPES} placeholder="Any type" disabled={locked} />
            <Input label="Minimum capacity (kg)" name="vehicleRequirement.minCapacityKg" type="number" min="0" value={form.vehicleRequirement.minCapacityKg} onChange={setNested('vehicleRequirement', 'minCapacityKg')} disabled={locked} />
          </FormSection>

          <FormSection title="Schedule">
            <Input label="Booking date" name="bookingDate" type="date" value={form.bookingDate} onChange={set('bookingDate')} disabled={locked} />
            <Input label="Expected delivery" name="expectedDeliveryDate" type="date" value={form.expectedDeliveryDate} onChange={set('expectedDeliveryDate')} error={errors.expectedDeliveryDate} min={form.bookingDate} />
          </FormSection>

          <FormSection title="Pricing" description="Expected profit = customer price − owner price. The owner price can be filled now or when you assign a vehicle.">
            <Input label="Customer agreed price" name="customerPrice" type="number" min="1" step="0.01" prefix="₹" required value={form.customerPrice} onChange={set('customerPrice')} error={errors.customerPrice} disabled={locked} />
            <Input
              label="Owner agreed price"
              name="ownerPrice"
              type="number"
              min="0"
              step="0.01"
              prefix="₹"
              value={form.ownerPrice}
              onChange={set('ownerPrice')}
              error={errors.ownerPrice}
              disabled={locked}
              hint={hasAssignment ? 'Updates the current assignment too' : 'Optional until a vehicle is assigned'}
            />
            <div className="sm:col-span-2">
              <div className={`flex items-center justify-between rounded-lg border px-4 py-3 ${profit == null ? 'border-slate-200 bg-slate-50' : profit < 0 ? 'border-rose-200 bg-rose-50' : 'border-emerald-200 bg-emerald-50'}`}>
                <span className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <TrendingUp className="h-4 w-4" /> Expected profit
                </span>
                <span className={`num text-lg font-semibold ${profit == null ? 'text-slate-400' : profit < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                  {profit == null ? 'Enter both prices' : formatCurrency(profit)}
                </span>
              </div>
            </div>
          </FormSection>

          <FormSection title="Notes">
            <Textarea label="Internal notes" name="notes" className="sm:col-span-2" rows={3} value={form.notes} onChange={set('notes')} />
          </FormSection>
        </Card>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => navigate(-1)}>
            Cancel
          </Button>
          <Button type="submit" loading={saving} size="lg">
            {isEdit ? 'Save changes' : 'Create booking'}
          </Button>
        </div>
      </form>

      <CustomerFormModal
        open={newCustomerOpen}
        onClose={() => setNewCustomerOpen(false)}
        onSaved={(c) => setForm((f) => ({ ...f, customer: c, pickup: { ...f.pickup, city: f.pickup.city || c.address?.city || '' } }))}
      />
    </>
  );
}
