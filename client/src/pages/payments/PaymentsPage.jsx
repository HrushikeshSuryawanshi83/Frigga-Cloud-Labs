import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Wallet, XCircle, ArrowDownLeft, ArrowUpRight, Download } from 'lucide-react';
import { paymentsApi } from '../../api/services';
import { errorMessage, downloadFile } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Card, PageHeader, DataTable, Pagination, FilterSelect, EmptyState, Tabs, Badge, StatusBadge, StatCard } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import PaymentModal from '../../components/shared/PaymentModal';
import { PAYMENT_METHODS, formatCurrency, formatDate, methodLabel, customerDisplayName } from '../../utils/format';

function History({ refreshKey, onVoid }) {
  const navigate = useNavigate();
  const [direction, setDirection] = useState('');
  const [method, setMethod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [voided, setVoided] = useState(false);
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi(
    () => paymentsApi.list({ direction, method, from, to, voided: voided ? 'true' : undefined, page, limit: 15 }),
    [direction, method, from, to, voided, page, refreshKey]
  );
  const reset = (fn) => (v) => {
    fn(v);
    setPage(1);
  };

  return (
    <>
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <FilterSelect
          value={direction}
          onChange={reset(setDirection)}
          placeholder="All directions"
          options={[
            { value: 'received', label: 'Received from customers' },
            { value: 'paid', label: 'Paid to owners' },
          ]}
        />
        <FilterSelect value={method} onChange={reset(setMethod)} placeholder="All methods" options={PAYMENT_METHODS} />
        <div className="flex items-center gap-2">
          <input type="date" value={from} onChange={(e) => reset(setFrom)(e.target.value)} className="input w-auto" aria-label="From" />
          <span className="text-sm text-slate-400">to</span>
          <input type="date" value={to} onChange={(e) => reset(setTo)(e.target.value)} className="input w-auto" aria-label="To" />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600 lg:ml-auto">
          <input type="checkbox" checked={voided} onChange={(e) => reset(setVoided)(e.target.checked)} className="rounded border-slate-300 text-brand-600" />
          Include voided
        </label>
      </div>
      <DataTable
        rows={data?.items}
        loading={loading}
        error={error}
        onRetry={reload}
        onRowClick={(p) => p.booking && navigate(`/bookings/${p.booking._id}`)}
        empty={<EmptyState icon={Wallet} title="No payments found" description="Payments you record against bookings appear here." />}
        columns={[
          { key: 'd', header: 'Date', render: (p) => formatDate(p.paidAt) },
          {
            key: 'dir',
            header: 'Direction',
            render: (p) =>
              p.direction === 'received' ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <ArrowDownLeft className="h-4 w-4" /> Received
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-rose-700">
                  <ArrowUpRight className="h-4 w-4" /> Paid
                </span>
              ),
          },
          { key: 'b', header: 'Booking', render: (p) => <span className="font-medium text-slate-900">{p.booking?.bookingId}</span> },
          { key: 'party', header: 'Party', render: (p) => (p.direction === 'received' ? customerDisplayName(p.customer) : p.owner?.name) },
          { key: 'm', header: 'Method', render: (p) => methodLabel(p.method) },
          {
            key: 'k',
            header: 'Type',
            render: (p) =>
              p.isVoided ? (
                <Badge>Voided</Badge>
              ) : p.kind === 'refund' ? (
                <Badge className="bg-amber-50 text-amber-700 ring-amber-600/20">Refund</Badge>
              ) : (
                <span className="text-slate-500">Payment</span>
              ),
          },
          { key: 'a', header: 'Amount', align: 'right', render: (p) => <span className={p.isVoided ? 'line-through text-slate-400' : 'font-medium text-slate-900'}>{formatCurrency(p.amount)}</span> },
          {
            key: 'x',
            header: '',
            align: 'right',
            render: (p) =>
              !p.isVoided && (
                <span onClick={(e) => e.stopPropagation()}>
                  <Button variant="danger-ghost" size="icon-sm" onClick={() => onVoid(p)} aria-label="Void">
                    <XCircle className="h-4 w-4" />
                  </Button>
                </span>
              ),
          },
        ]}
      />
      <Pagination pagination={data?.pagination} onPage={setPage} />
    </>
  );
}

function Outstanding({ type, refreshKey }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi(() => paymentsApi.outstanding({ type, page, limit: 15 }), [type, page, refreshKey]);
  const isRec = type === 'receivables';
  return (
    <>
      <div className="grid gap-4 border-b border-slate-100 p-4 sm:grid-cols-3">
        <StatCard loading={loading} label={isRec ? 'Total to collect' : 'Total to pay'} value={formatCurrency(data?.totalOutstanding)} tone={isRec ? 'amber' : 'rose'} />
        <StatCard loading={loading} label="Bookings" value={data?.pagination?.total ?? 0} tone="slate" />
        <div className="flex items-center justify-end">
          <Button
            variant="secondary"
            icon={Download}
            onClick={() => downloadFile('/reports/export', { type }, `${type}.csv`).catch((e) => toast.error(errorMessage(e)))}
          >
            Export CSV
          </Button>
        </div>
      </div>
      <DataTable
        rows={data?.items}
        loading={loading}
        error={error}
        onRetry={reload}
        onRowClick={(b) => navigate(`/bookings/${b._id}`)}
        empty={<EmptyState icon={Wallet} title={isRec ? 'Nothing to collect' : 'Nothing to pay'} description="All settled. 🎉" />}
        columns={[
          { key: 'id', header: 'Booking', render: (b) => <span className="font-medium text-slate-900">{b.bookingId}</span> },
          { key: 'd', header: 'Date', render: (b) => formatDate(b.bookingDate) },
          { key: 'p', header: isRec ? 'Customer' : 'Owner', render: (b) => (isRec ? customerDisplayName(b.customer) : b.owner?.name) },
          { key: 'ph', header: 'Phone', render: (b) => (isRec ? b.customer?.phone : b.owner?.phone) },
          { key: 's', header: 'Status', render: (b) => <StatusBadge status={b.status} /> },
          { key: 'ag', header: 'Agreed', align: 'right', render: (b) => formatCurrency(isRec ? b.customerPrice : b.ownerPrice) },
          { key: 'pd', header: 'Settled', align: 'right', render: (b) => formatCurrency(isRec ? b.paymentSummary?.customerPaid : b.paymentSummary?.ownerPaid) },
          { key: 'o', header: 'Outstanding', align: 'right', render: (b) => <span className={`font-semibold ${isRec ? 'text-amber-600' : 'text-rose-600'}`}>{formatCurrency(b.outstanding)}</span> },
        ]}
      />
      <Pagination pagination={data?.pagination} onPage={setPage} />
    </>
  );
}

export default function PaymentsPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'history';
  const [open, setOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [voiding, setVoiding] = useState(null);
  const [busy, setBusy] = useState(false);

  const doVoid = async (reason) => {
    setBusy(true);
    try {
      await paymentsApi.void(voiding._id, reason);
      toast.success('Payment voided');
      setVoiding(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Payments"
        description="Money in from customers, money out to vehicle owners."
        actions={
          <Button icon={Plus} onClick={() => setOpen(true)}>
            Record payment
          </Button>
        }
      />
      <Card>
        <div className="px-4 pt-2">
          <Tabs
            value={tab}
            onChange={(t) => setParams({ tab: t }, { replace: true })}
            tabs={[
              { value: 'history', label: 'Payment history' },
              { value: 'receivables', label: 'Receivables' },
              { value: 'payables', label: 'Payables' },
            ]}
          />
        </div>
        {tab === 'history' && <History refreshKey={refreshKey} onVoid={setVoiding} />}
        {tab === 'receivables' && <Outstanding type="receivables" refreshKey={refreshKey} />}
        {tab === 'payables' && <Outstanding type="payables" refreshKey={refreshKey} />}
      </Card>

      <PaymentModal open={open} onClose={() => setOpen(false)} onSaved={() => setRefreshKey((k) => k + 1)} />
      <ConfirmDialog
        open={Boolean(voiding)}
        onClose={() => setVoiding(null)}
        onConfirm={doVoid}
        loading={busy}
        title="Void this payment?"
        message={voiding ? `${formatCurrency(voiding.amount)} on ${voiding.booking?.bookingId}. It stays visible for audit but stops counting in totals.` : ''}
        confirmLabel="Void payment"
        requireReason
      />
    </>
  );
}
