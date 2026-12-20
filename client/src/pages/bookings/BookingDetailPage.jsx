import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Pencil,
  XCircle,
  Truck,
  PackageCheck,
  Navigation,
  PackageOpen,
  Plus,
  Repeat,
  MapPin,
  Phone,
  ExternalLink,
  Ban,
  Check,
  Copy,
} from 'lucide-react';
import { bookingsApi, paymentsApi } from '../../api/services';
import { errorMessage } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Card, CardHeader, PageHeader, PageLoader, ErrorState, StatusBadge, DetailList, Badge, EmptyState } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import PaymentModal from '../../components/shared/PaymentModal';
import AssignVehicleModal from './AssignVehicleModal';
import DeliverModal from './DeliverModal';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  methodLabel,
  vehicleTypeLabel,
  formatNumber,
  STATUS_FLOW,
  STATUS_META,
  customerDisplayName,
} from '../../utils/format';

function Stepper({ status }) {
  if (status === 'cancelled') {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-600">
        <Ban className="h-4 w-4" /> This booking was cancelled.
      </div>
    );
  }
  const current = STATUS_FLOW.indexOf(status);
  return (
    <ol className="flex items-center">
      {STATUS_FLOW.map((s, i) => {
        const done = i < current || status === 'delivered';
        const active = i === current && status !== 'delivered';
        return (
          <li key={s} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ring-4 ring-white ${
                  done ? 'bg-emerald-500 text-white' : active ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-500'
                }`}
              >
                {done ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <span className={`whitespace-nowrap text-[11px] font-medium ${active ? 'text-brand-700' : done ? 'text-emerald-700' : 'text-slate-400'}`}>{STATUS_META[s].label}</span>
            </div>
            {i < STATUS_FLOW.length - 1 && <span className={`mx-1 mb-5 h-0.5 flex-1 rounded ${i < current || status === 'delivered' ? 'bg-emerald-400' : 'bg-slate-200'}`} />}
          </li>
        );
      })}
    </ol>
  );
}

function MoneyRow({ label, value, tone = 'text-slate-900', strong }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className={`num ${strong ? 'font-semibold' : 'font-medium'} ${tone}`}>{value}</span>
    </div>
  );
}

export default function BookingDetailPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useApi(() => bookingsApi.get(id), [id]);
  const [modal, setModal] = useState(null); // 'assign' | 'deliver' | 'cancel' | 'pay-in' | 'pay-out' | {void: payment}
  const [busy, setBusy] = useState(false);

  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const { booking: b, assignments, payments } = data;

  const s = b.paymentSummary || {};
  const receivable = b.status === 'cancelled' ? 0 : Math.max(0, b.customerPrice - (s.customerPaid || 0));
  const payable = b.status === 'cancelled' || b.ownerPrice == null ? 0 : Math.max(0, b.ownerPrice - (s.ownerPaid || 0));
  const realized = Math.round(((s.customerPaid || 0) - (s.ownerPaidAll || 0)) * 100) / 100;

  const setStatus = async (status) => {
    setBusy(true);
    try {
      await bookingsApi.setStatus(b._id, { status });
      toast.success(`Marked ${STATUS_META[status].label}`);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (reason) => {
    setBusy(true);
    try {
      await bookingsApi.cancel(b._id, reason);
      toast.success('Booking cancelled');
      setModal(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const voidPayment = async (reason) => {
    setBusy(true);
    try {
      await paymentsApi.void(modal.void._id, reason);
      toast.success('Payment voided');
      setModal(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const copyTrackingLink = async () => {
    const url = `${window.location.origin}/track/${b.bookingId}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Tracking link copied');
    } catch {
      toast(url);
    }
  };

  const editable = ['pending', 'assigned'].includes(b.status);
  const proof = b.deliveryProof;

  return (
    <>
      <PageHeader
        back={
          <Link to="/bookings" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
            <ArrowLeft className="h-4 w-4" /> Bookings
          </Link>
        }
        title={
          <span className="flex items-center gap-3">
            {b.bookingId} <StatusBadge status={b.status} />
          </span>
        }
        description={`Booked ${formatDate(b.bookingDate)} · ${customerDisplayName(b.customer)}`}
        actions={
          <>
            <Button variant="ghost" icon={Copy} onClick={copyTrackingLink}>
              Tracking link
            </Button>
            <Link to={`/bookings/${b._id}/edit`}>
              <Button variant="secondary" icon={Pencil}>
                Edit
              </Button>
            </Link>
            {editable && (
              <Button variant="danger-ghost" icon={XCircle} onClick={() => setModal('cancel')}>
                Cancel
              </Button>
            )}
            {b.status === 'pending' && (
              <Button icon={Truck} onClick={() => setModal('assign')}>
                Assign vehicle
              </Button>
            )}
            {b.status === 'assigned' && (
              <Button icon={PackageOpen} onClick={() => setStatus('picked_up')} loading={busy}>
                Mark picked up
              </Button>
            )}
            {b.status === 'picked_up' && (
              <Button variant="secondary" icon={Navigation} onClick={() => setStatus('in_transit')} loading={busy}>
                Mark in transit
              </Button>
            )}
            {['picked_up', 'in_transit'].includes(b.status) && (
              <Button variant="success" icon={PackageCheck} onClick={() => setModal('deliver')}>
                Confirm delivery
              </Button>
            )}
          </>
        }
      />

      <Card className="mb-6 p-5">
        <Stepper status={b.status} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Shipment" />
            <div className="grid gap-6 p-5 sm:grid-cols-2">
              {[
                ['Pickup', b.pickup, 'text-brand-600'],
                ['Destination', b.destination, 'text-emerald-600'],
              ].map(([label, p, tone]) => (
                <div key={label}>
                  <p className={`mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide ${tone}`}>
                    <MapPin className="h-3.5 w-3.5" /> {label}
                  </p>
                  <p className="text-base font-semibold text-slate-900">{p.city}</p>
                  <p className="text-sm text-slate-600">{[p.address, p.pincode].filter(Boolean).join(', ') || '—'}</p>
                  {(p.contactName || p.contactPhone) && (
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                      <Phone className="h-3.5 w-3.5 text-slate-400" /> {p.contactName} {p.contactPhone && <a href={`tel:${p.contactPhone}`} className="text-brand-600">{p.contactPhone}</a>}
                    </p>
                  )}
                </div>
              ))}
            </div>
            <div className="border-t border-slate-100 p-5">
              <DetailList
                items={[
                  { label: 'Parcel', value: b.parcel.description, full: true },
                  { label: 'Number of parcels', value: formatNumber(b.parcel.count) },
                  { label: 'Weight', value: b.parcel.weightKg ? `${formatNumber(b.parcel.weightKg)} kg` : '—' },
                  { label: 'Vehicle needed', value: b.vehicleRequirement?.vehicleType ? vehicleTypeLabel(b.vehicleRequirement.vehicleType) : 'Any' },
                  { label: 'Min. capacity', value: b.vehicleRequirement?.minCapacityKg ? `${formatNumber(b.vehicleRequirement.minCapacityKg)} kg` : '—' },
                  { label: 'Expected delivery', value: formatDate(b.expectedDeliveryDate) },
                  { label: 'Delivered', value: b.deliveredAt ? formatDateTime(b.deliveredAt) : '—' },
                  { label: 'Customer', value: <Link to={`/customers/${b.customer?._id}`} className="text-brand-600">{customerDisplayName(b.customer)}</Link> },
                  { label: 'Customer phone', value: b.customer?.phone },
                  { label: 'Notes', value: b.notes, hidden: !b.notes, full: true },
                  { label: 'Cancellation reason', value: b.cancellation?.reason, hidden: b.status !== 'cancelled', full: true },
                ]}
              />
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Vehicle assignment"
              action={
                b.status === 'assigned' && (
                  <Button variant="secondary" size="sm" icon={Repeat} onClick={() => setModal('assign')}>
                    Re-assign
                  </Button>
                )
              }
            />
            {b.vehicle ? (
              <div className="flex flex-wrap items-center gap-4 p-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Truck className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <Link to={`/vehicles/${b.vehicle._id}`} className="font-semibold tracking-wide text-slate-900 hover:text-brand-700">
                    {b.vehicle.registrationNumber}
                  </Link>
                  <p className="text-sm text-slate-500">
                    {vehicleTypeLabel(b.vehicle.vehicleType)} · {formatNumber(b.vehicle.capacityKg)} kg · Owner{' '}
                    <Link to={`/owners/${b.owner?._id}`} className="text-brand-600">
                      {b.owner?.name}
                    </Link>{' '}
                    {b.owner?.phone && <a href={`tel:${b.owner.phone}`}>({b.owner.phone})</a>}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Agreed cost</p>
                  <p className="num text-lg font-semibold text-slate-900">{formatCurrency(b.ownerPrice)}</p>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={Truck}
                title={b.status === 'cancelled' ? 'No vehicle' : 'No vehicle assigned yet'}
                description={b.status === 'pending' ? 'Use smart matching to find the best available vehicle.' : undefined}
                action={b.status === 'pending' && <Button icon={Truck} onClick={() => setModal('assign')}>Find a vehicle</Button>}
              />
            )}
            {assignments.length > 0 && (
              <div className="border-t border-slate-100 px-5 py-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Assignment history</p>
                <ul className="space-y-2">
                  {assignments.map((a) => (
                    <li key={a._id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="text-slate-700">
                        <span className="font-medium">{a.vehicle?.registrationNumber}</span> · {a.owner?.name} · {formatCurrency(a.agreedCost)}
                        {a.endReason && <span className="text-slate-500"> — {a.endReason}</span>}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">{formatDateTime(a.assignedAt)}</span>
                        <Badge
                          className={
                            a.status === 'active'
                              ? 'bg-brand-50 text-brand-700 ring-brand-600/20'
                              : a.status === 'completed'
                                ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                                : 'bg-slate-100 text-slate-600 ring-slate-500/20'
                          }
                        >
                          {a.status}
                        </Badge>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          {proof && (
            <Card>
              <CardHeader title="Delivery proof" />
              <div className="flex flex-col gap-5 p-5 sm:flex-row">
                {proof.photo?.url && (
                  <a href={proof.photo.url} target="_blank" rel="noreferrer" className="group relative shrink-0">
                    <img src={proof.photo.url} alt="Delivery proof" className="h-40 w-56 rounded-lg object-cover ring-1 ring-slate-200" />
                    <span className="absolute bottom-2 right-2 rounded bg-white/90 p-1 opacity-0 transition group-hover:opacity-100">
                      <ExternalLink className="h-3.5 w-3.5" />
                    </span>
                  </a>
                )}
                <DetailList
                  items={[
                    { label: 'Received by', value: proof.recipientName },
                    { label: 'Delivered at', value: formatDateTime(proof.deliveredAt) },
                    { label: 'Notes', value: proof.notes || '—', full: true },
                  ]}
                />
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Financials" />
            <div className="divide-y divide-slate-100 px-5">
              <div className="py-3">
                <MoneyRow label="Customer agreed price" value={formatCurrency(b.customerPrice)} />
                <MoneyRow label="Owner agreed price" value={b.ownerPrice == null ? 'Not set' : formatCurrency(b.ownerPrice)} />
                <MoneyRow
                  label="Expected profit"
                  strong
                  value={b.expectedProfit == null ? '—' : formatCurrency(b.expectedProfit)}
                  tone={b.status === 'cancelled' ? 'text-slate-400 line-through' : b.expectedProfit < 0 ? 'text-rose-600' : 'text-emerald-600'}
                />
              </div>
              <div className="py-3">
                <MoneyRow label="Received from customer" value={formatCurrency(s.customerPaid)} />
                <MoneyRow label="Paid to owner(s)" value={formatCurrency(s.ownerPaidAll)} />
                <MoneyRow label="Realised so far" strong value={formatCurrency(realized)} tone={realized < 0 ? 'text-rose-600' : 'text-slate-900'} />
              </div>
              <div className="py-3">
                <MoneyRow label="To collect" value={formatCurrency(receivable)} tone={receivable > 0 ? 'text-amber-600' : 'text-slate-900'} />
                <MoneyRow label="To pay owner" value={formatCurrency(payable)} tone={payable > 0 ? 'text-rose-600' : 'text-slate-900'} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-4">
              <Button variant="secondary" size="sm" icon={Plus} onClick={() => setModal('pay-in')}>
                {b.status === 'cancelled' ? 'Refund' : 'Customer'}
              </Button>
              <Button variant="secondary" size="sm" icon={Plus} onClick={() => setModal('pay-out')} disabled={!b.owner}>
                Owner
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader title="Payments" description={`${payments.filter((p) => !p.isVoided).length} recorded`} />
            {payments.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-slate-500">No payments recorded yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <li key={p._id} className={`flex items-center gap-3 px-5 py-3 ${p.isVoided ? 'opacity-50' : ''}`}>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900">
                        {p.direction === 'received' ? 'From customer' : `To ${p.owner?.name || 'owner'}`}
                        {p.kind === 'refund' && <span className="ml-1.5 text-xs font-normal text-amber-600">(refund)</span>}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {formatDate(p.paidAt)} · {methodLabel(p.method)}
                        {p.reference ? ` · ${p.reference}` : ''}
                        {p.isVoided ? ` · VOID: ${p.voidReason}` : ''}
                      </p>
                    </div>
                    <span className={`num text-sm font-semibold ${p.isVoided ? 'line-through' : ''} ${(p.direction === 'received') !== (p.kind === 'refund') ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {(p.direction === 'received') !== (p.kind === 'refund') ? '+' : '−'}
                      {formatCurrency(p.amount)}
                    </span>
                    {!p.isVoided && (
                      <button onClick={() => setModal({ void: p })} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Void payment" aria-label="Void payment">
                        <XCircle className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Timeline" />
            <ol className="px-5 py-4">
              {[...b.statusHistory].reverse().map((e, i, arr) => (
                <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < arr.length - 1 && <span className="absolute left-[5px] top-4 h-full w-px bg-slate-200" />}
                  <span className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full ${STATUS_META[e.status]?.dot || 'bg-slate-400'}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{STATUS_META[e.status]?.label}</p>
                    {e.note && <p className="text-sm text-slate-600">{e.note}</p>}
                    <p className="text-xs text-slate-400">
                      {formatDateTime(e.at)}
                      {e.by?.name ? ` · ${e.by.name}` : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      <AssignVehicleModal open={modal === 'assign'} booking={b} onClose={() => setModal(null)} onAssigned={reload} />
      <DeliverModal open={modal === 'deliver'} booking={b} onClose={() => setModal(null)} onDelivered={reload} />
      <PaymentModal open={modal === 'pay-in' || modal === 'pay-out'} booking={b} direction={modal === 'pay-out' ? 'paid' : 'received'} onClose={() => setModal(null)} onSaved={reload} />
      <ConfirmDialog
        open={modal === 'cancel'}
        onClose={() => setModal(null)}
        onConfirm={cancel}
        loading={busy}
        title={`Cancel ${b.bookingId}?`}
        message={`The booking will be cancelled${b.vehicle ? ` and ${b.vehicle.registrationNumber} will be released` : ''}. Cancelled bookings are excluded from revenue and profit. Any payments already recorded stay in history; record refunds if needed.`}
        confirmLabel="Cancel booking"
        requireReason
        reasonLabel="Cancellation reason"
      />
      <ConfirmDialog
        open={Boolean(modal?.void)}
        onClose={() => setModal(null)}
        onConfirm={voidPayment}
        loading={busy}
        title="Void this payment?"
        message={modal?.void ? `${formatCurrency(modal.void.amount)} via ${methodLabel(modal.void.method)} on ${formatDate(modal.void.paidAt)}. Voided payments stay visible for audit but no longer count towards totals.` : ''}
        confirmLabel="Void payment"
        requireReason
        reasonLabel="Why is this being voided?"
      />
    </>
  );
}
