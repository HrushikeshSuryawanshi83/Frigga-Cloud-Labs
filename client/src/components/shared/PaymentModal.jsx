import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Select, Textarea } from '../ui/Form';
import AsyncSelect from './AsyncSelect';
import { bookingsApi, paymentsApi } from '../../api/services';
import { errorMessage, fieldErrors } from '../../api/client';
import { PAYMENT_METHODS, formatCurrency, toInputDate, customerDisplayName } from '../../utils/format';

function outstandingFor(booking, direction, kind) {
  if (!booking) return null;
  const s = booking.paymentSummary || {};
  if (direction === 'received') {
    return kind === 'refund' ? s.customerPaid || 0 : Math.max(0, booking.customerPrice - (s.customerPaid || 0));
  }
  if (booking.ownerPrice == null) return null;
  return kind === 'refund' ? s.ownerPaid || 0 : Math.max(0, booking.ownerPrice - (s.ownerPaid || 0));
}

/**
 * Record a customer receipt or an owner payment (or a refund of either).
 * Pass `booking` to lock the booking; otherwise the user searches for one.
 */
export default function PaymentModal({ open, onClose, booking: lockedBooking, direction: initialDirection = 'received', onSaved }) {
  const [booking, setBooking] = useState(null);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setBooking(lockedBooking || null);
    const kind = lockedBooking?.status === 'cancelled' ? 'refund' : 'payment';
    setForm({ direction: initialDirection, kind, amount: '', method: 'upi', reference: '', paidAt: toInputDate(new Date()), notes: '' });
  }, [open, lockedBooking, initialDirection]);

  const max = useMemo(() => outstandingFor(booking, form.direction, form.kind), [booking, form.direction, form.kind]);

  useEffect(() => {
    if (open && booking && max != null && form.amount === '') setForm((f) => ({ ...f, amount: max > 0 ? String(max) : '' }));
    // only prefill when booking/direction/kind changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking, form.direction, form.kind, open]);

  // Changing the payment type resets the amount so it is re-prefilled with the new outstanding
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value, ...(key === 'kind' ? { amount: '' } : {}) }));

  const submit = async (e) => {
    e.preventDefault();
    if (!booking) {
      setErrors({ booking: 'Select a booking' });
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      await paymentsApi.create({
        booking: booking._id,
        direction: form.direction,
        kind: form.kind,
        amount: Number(form.amount),
        method: form.method,
        reference: form.reference,
        paidAt: form.paidAt || undefined,
        notes: form.notes,
      });
      toast.success(form.kind === 'refund' ? 'Refund recorded' : 'Payment recorded');
      onSaved?.();
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const party = form.direction === 'received' ? customerDisplayName(booking?.customer) : booking?.owner?.name;
  const ownerMissing = form.direction === 'paid' && booking && !booking.owner;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={form.kind === 'refund' ? 'Record refund' : form.direction === 'received' ? 'Record customer payment' : 'Record owner payment'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="payment-form" loading={saving} disabled={ownerMissing}>
            Save
          </Button>
        </>
      }
    >
      <form id="payment-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {!lockedBooking && (
          <div className="sm:col-span-2">
            <AsyncSelect
              label="Booking"
              required
              value={booking}
              onChange={(b) => {
                setBooking(b);
                setForm((f) => ({ ...f, amount: '' }));
              }}
              load={(search) => bookingsApi.list({ search, limit: 15 }).then((r) => r.items)}
              getLabel={(b) => `${b.bookingId} · ${b.pickup.city} → ${b.destination.city}`}
              getSub={(b) => `${customerDisplayName(b.customer)} · ${formatCurrency(b.customerPrice)} · ${b.status.replace('_', ' ')}`}
              placeholder="Search booking ID or customer…"
              error={errors.booking}
            />
          </div>
        )}

        <div className="sm:col-span-2 grid grid-cols-2 gap-2">
          {[
            ['received', 'From customer'],
            ['paid', 'To vehicle owner'],
          ].map(([value, label]) => (
            <button
              type="button"
              key={value}
              onClick={() => setForm((f) => ({ ...f, direction: value, amount: '' }))}
              className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                form.direction === value ? 'border-brand-500 bg-brand-50 text-brand-700 ring-1 ring-brand-500' : 'border-slate-300 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {booking && (
          <div className="sm:col-span-2 rounded-lg bg-slate-50 px-4 py-3 text-sm">
            {ownerMissing ? (
              <p className="text-amber-700">Assign a vehicle to this booking before paying an owner.</p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-600">
                  {form.direction === 'received' ? 'Customer' : 'Owner'}: <span className="font-medium text-slate-900">{party || '—'}</span>
                </span>
                <span className="text-slate-600">
                  {form.kind === 'refund' ? 'Refundable' : 'Outstanding'}: <span className="num font-semibold text-slate-900">{max == null ? 'Owner price not set' : formatCurrency(max)}</span>
                </span>
              </div>
            )}
          </div>
        )}

        <Select
          label="Type"
          name="kind"
          value={form.kind}
          onChange={set('kind')}
          options={[
            { value: 'payment', label: 'Payment' },
            { value: 'refund', label: 'Refund' },
          ]}
        />
        <Input label="Amount" name="amount" type="number" min="0.01" step="0.01" prefix="₹" required value={form.amount ?? ''} onChange={set('amount')} error={errors.amount} max={max ?? undefined} />
        <Select label="Method" name="method" value={form.method} onChange={set('method')} options={PAYMENT_METHODS} />
        <Input label="Date" name="paidAt" type="date" value={form.paidAt} onChange={set('paidAt')} max={toInputDate(new Date())} />
        <Input label="Reference / UTR" name="reference" className="sm:col-span-2" value={form.reference} onChange={set('reference')} placeholder="Optional transaction reference" />
        <Textarea label="Notes" name="notes" className="sm:col-span-2" rows={2} value={form.notes} onChange={set('notes')} />
      </form>
    </Modal>
  );
}
