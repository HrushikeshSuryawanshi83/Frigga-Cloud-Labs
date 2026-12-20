import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Search, MapPin, Package, Calendar, CheckCircle2, Ban, Truck } from 'lucide-react';
import { publicApi } from '../api/services';
import { errorMessage } from '../api/client';
import Button from '../components/ui/Button';
import { Spinner, StatusBadge } from '../components/ui/Display';
import { Logo } from '../components/layout/AppLayout';
import { STATUS_FLOW, STATUS_META, formatDate, formatDateTime, vehicleTypeLabel } from '../utils/format';

export default function TrackPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(bookingId || '');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!bookingId) {
      setResult(null);
      return;
    }
    setLoading(true);
    setError('');
    publicApi
      .track(bookingId)
      .then(setResult)
      .catch((err) => {
        setResult(null);
        setError(errorMessage(err, 'Could not find that booking'));
      })
      .finally(() => setLoading(false));
  }, [bookingId]);

  const submit = (e) => {
    e.preventDefault();
    const id = input.trim().toUpperCase();
    if (id) navigate(`/track/${encodeURIComponent(id)}`);
  };

  const current = result ? STATUS_FLOW.indexOf(result.status) : -1;
  const reachedAt = (s) => result?.timeline?.filter((t) => t.status === s).slice(-1)[0]?.at;

  return (
    <div className="relative min-h-screen bg-slate-50">
      <div className="absolute inset-x-0 top-0 h-[320px] bg-ink-950" aria-hidden="true" />
      <header className="relative mx-auto flex max-w-3xl items-center justify-between px-4 py-6">
        <Logo dark />
        <Link to="/login" className="text-xs font-medium text-slate-400 hover:text-white">
          Staff login
        </Link>
      </header>

      <main className="relative mx-auto max-w-3xl px-4 pb-16">
        <div className="pb-8 pt-4 text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-white">Track your parcel</h1>
          <p className="mt-2 text-sm text-slate-400">Enter the booking ID shared with you (e.g. TL2612-00042).</p>
        </div>

        <form onSubmit={submit} className="card flex flex-col gap-2 p-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Booking ID"
              className="h-12 w-full rounded-lg border-0 pl-11 pr-3 text-base uppercase tracking-wide placeholder:normal-case placeholder:tracking-normal focus:ring-2 focus:ring-brand-500/30"
              aria-label="Booking ID"
              maxLength={30}
            />
          </div>
          <Button type="submit" size="lg" className="h-12" disabled={!input.trim()}>
            Track
          </Button>
        </form>

        <div className="mt-6">
          {loading && (
            <div className="card flex justify-center p-10">
              <Spinner className="h-7 w-7" />
            </div>
          )}

          {!loading && error && (
            <div className="card p-8 text-center">
              <Package className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-3 font-medium text-slate-900">{error}</p>
              <p className="mt-1 text-sm text-slate-500">Check the ID and try again, or contact the person who booked your shipment.</p>
            </div>
          )}

          {!loading && result && (
            <div className="card overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 p-6">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Booking</p>
                  <p className="text-xl font-semibold tracking-wide text-slate-900">{result.bookingId}</p>
                </div>
                <StatusBadge status={result.status} />
              </div>

              <div className="grid gap-4 border-b border-slate-100 p-6 sm:grid-cols-3">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 text-brand-600" />
                  <div>
                    <p className="text-xs text-slate-500">Route</p>
                    <p className="font-medium text-slate-900">
                      {result.from} → {result.to}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Calendar className="mt-0.5 h-5 w-5 text-brand-600" />
                  <div>
                    <p className="text-xs text-slate-500">{result.deliveredAt ? 'Delivered on' : 'Expected delivery'}</p>
                    <p className="font-medium text-slate-900">{formatDate(result.deliveredAt || result.expectedDeliveryDate)}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Truck className="mt-0.5 h-5 w-5 text-brand-600" />
                  <div>
                    <p className="text-xs text-slate-500">Shipment</p>
                    <p className="font-medium text-slate-900">
                      {result.parcelCount} parcel{result.parcelCount === 1 ? '' : 's'}
                      {result.vehicleType ? ` · ${vehicleTypeLabel(result.vehicleType)}` : ''}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6">
                {result.status === 'cancelled' ? (
                  <div className="flex items-center gap-3 rounded-lg bg-slate-100 p-4 text-sm text-slate-700">
                    <Ban className="h-5 w-5 text-slate-500" /> This shipment was cancelled. Please contact the sender for details.
                  </div>
                ) : (
                  <ol className="space-y-0">
                    {STATUS_FLOW.map((s, i) => {
                      const done = i <= current;
                      const at = reachedAt(s);
                      return (
                        <li key={s} className="relative flex gap-4 pb-6 last:pb-0">
                          {i < STATUS_FLOW.length - 1 && <span className={`absolute left-[11px] top-7 h-[calc(100%-20px)] w-0.5 ${i < current ? 'bg-emerald-400' : 'bg-slate-200'}`} />}
                          <span className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${done ? 'bg-emerald-500 text-white' : 'bg-slate-200'}`}>
                            {done && <CheckCircle2 className="h-4 w-4" />}
                          </span>
                          <div>
                            <p className={`text-sm font-medium ${done ? 'text-slate-900' : 'text-slate-400'}`}>{s === 'pending' ? 'Booking confirmed' : STATUS_META[s].label}</p>
                            {at && <p className="text-xs text-slate-500">{formatDateTime(at)}</p>}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
