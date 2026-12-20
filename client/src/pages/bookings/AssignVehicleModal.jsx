import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Sparkles, MapPin, CheckCircle2, AlertTriangle } from 'lucide-react';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Form';
import { Spinner, EmptyState, ErrorState, AvailabilityBadge } from '../../components/ui/Display';
import { bookingsApi } from '../../api/services';
import { errorMessage, fieldErrors } from '../../api/client';
import { formatCurrency, vehicleTypeLabel, formatNumber } from '../../utils/format';

function ScorePill({ score }) {
  const tone = score >= 70 ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' : score >= 40 ? 'bg-brand-50 text-brand-700 ring-brand-600/20' : 'bg-slate-100 text-slate-600 ring-slate-500/20';
  return <span className={`num inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${tone}`}>{score}</span>;
}

export default function AssignVehicleModal({ open, onClose, booking, onAssigned }) {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState(null);
  const [agreedCost, setAgreedCost] = useState('');
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isReassign = booking?.status === 'assigned';

  useEffect(() => {
    if (!open || !booking) return;
    setSelected(null);
    setErrors({});
    setReason('');
    setNotes('');
    setAgreedCost(booking.ownerPrice ?? '');
  }, [open, booking]);

  useEffect(() => {
    if (!open || !booking) return;
    setLoading(true);
    setError('');
    bookingsApi
      .matches(booking._id, showAll ? { all: 'true' } : undefined)
      .then(setMatches)
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [open, booking, showAll]);

  const submit = async () => {
    if (!selected) return;
    setSaving(true);
    setErrors({});
    try {
      await bookingsApi.assign(booking._id, { vehicleId: selected._id, agreedCost: Number(agreedCost), notes, reason: reason || undefined });
      toast.success(isReassign ? 'Vehicle re-assigned' : 'Vehicle assigned');
      onAssigned?.();
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const profit = agreedCost === '' ? null : Math.round((booking?.customerPrice - Number(agreedCost)) * 100) / 100;
  const sameVehicle = selected && booking?.vehicle && String(booking.vehicle._id || booking.vehicle) === String(selected._id);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={isReassign ? 'Re-assign vehicle' : 'Assign vehicle'}
      description={`${booking?.pickup?.city} → ${booking?.destination?.city} · ${formatNumber(booking?.parcel?.weightKg)} kg${
        booking?.vehicleRequirement?.vehicleType ? ` · needs ${vehicleTypeLabel(booking.vehicleRequirement.vehicleType)}` : ''
      }`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving} disabled={!selected || agreedCost === '' || (isReassign && !sameVehicle && !reason.trim())}>
            {sameVehicle ? 'Update agreed cost' : isReassign ? 'Re-assign vehicle' : 'Assign vehicle'}
          </Button>
        </>
      }
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
          <Sparkles className="h-4 w-4 text-brand-500" /> Recommended vehicles
          <span className="font-normal text-slate-500">ranked by location, route and capacity fit</span>
        </p>
        <label className="flex items-center gap-2 text-xs text-slate-600">
          <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
          Show ineligible too
        </label>
      </div>

      <div className="scroll-thin max-h-[42vh] space-y-2 overflow-y-auto pr-1">
        {loading ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : matches.length === 0 ? (
          <EmptyState title="No matching vehicles available" description="Free up a vehicle, add a new one, or tick “Show ineligible too” to see why vehicles were excluded." />
        ) : (
          matches.map(({ vehicle: v, score, reasons, rejections, eligible }) => {
            const active = selected?._id === v._id;
            return (
              <button
                type="button"
                key={v._id}
                disabled={!eligible && !(booking?.vehicle && String(booking.vehicle._id || booking.vehicle) === String(v._id))}
                onClick={() => setSelected(v)}
                className={`w-full rounded-xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  active ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 font-semibold tracking-wide text-slate-900">
                      {v.registrationNumber}
                      {active && <CheckCircle2 className="h-4 w-4 text-brand-600" />}
                    </p>
                    <p className="text-xs text-slate-500">
                      {vehicleTypeLabel(v.vehicleType)} · {formatNumber(v.capacityKg)} kg · {v.owner?.name} ({v.owner?.phone})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!eligible && <AvailabilityBadge value={v.availability} />}
                    <span className="flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5" /> {v.currentLocation || 'Unknown'}
                    </span>
                    <ScorePill score={score} />
                  </div>
                </div>
                {(reasons.length > 0 || rejections.length > 0) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {reasons.map((r) => (
                      <span key={r} className="rounded-md bg-white px-2 py-0.5 text-[11px] text-slate-600 ring-1 ring-slate-200">
                        {r}
                      </span>
                    ))}
                    {rejections.map((r) => (
                      <span key={r} className="flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] text-rose-700 ring-1 ring-rose-200">
                        <AlertTriangle className="h-3 w-3" /> {r}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>

      {selected && (
        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <Input
            label="Agreed transport cost (owner)"
            name="agreedCost"
            type="number"
            min="1"
            step="0.01"
            prefix="₹"
            required
            value={agreedCost}
            onChange={(e) => setAgreedCost(e.target.value)}
            error={errors.agreedCost}
            hint={profit == null ? `Customer pays ${formatCurrency(booking.customerPrice)}` : `Expected profit: ${formatCurrency(profit)}`}
          />
          <Input label="Notes" name="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
          {isReassign && !sameVehicle && (
            <Textarea label="Reason for re-assignment" name="reason" required className="sm:col-span-2" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} error={errors.reason} placeholder="e.g. Vehicle breakdown, owner unavailable" />
          )}
        </div>
      )}
    </Modal>
  );
}
