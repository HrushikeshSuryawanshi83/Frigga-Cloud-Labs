import { useState } from 'react';
import toast from 'react-hot-toast';
import { Download, IndianRupee, Receipt, TrendingUp, PiggyBank, Package, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { insightsApi } from '../api/services';
import { downloadFile, errorMessage } from '../api/client';
import { useApi } from '../hooks/useApi';
import { Card, CardHeader, PageHeader, StatCard, ErrorState, DataTable, Skeleton, Tabs } from '../components/ui/Display';
import Button from '../components/ui/Button';
import { formatCurrency, formatCompact, monthLabel, dayLabel, toInputDate } from '../utils/format';

const EXPORTS = [
  { type: 'summary', label: 'Summary' },
  { type: 'bookings', label: 'Bookings' },
  { type: 'payments', label: 'Payments' },
  { type: 'receivables', label: 'Receivables' },
  { type: 'payables', label: 'Payables' },
];

function defaultRange(groupBy) {
  const to = new Date();
  const from = groupBy === 'month' ? new Date(to.getFullYear(), to.getMonth() - 11, 1) : new Date(Date.now() - 29 * 86400000);
  return { from: toInputDate(from), to: toInputDate(to) };
}

export default function ReportsPage() {
  const [groupBy, setGroupBy] = useState('day');
  const [range, setRange] = useState(defaultRange('day'));
  const [exporting, setExporting] = useState('');
  const { data, loading, error, reload } = useApi(() => insightsApi.summary({ groupBy, ...range }), [groupBy, range.from, range.to]);

  const label = groupBy === 'month' ? monthLabel : dayLabel;

  const exportCsv = async (type) => {
    setExporting(type);
    try {
      await downloadFile('/reports/export', { type, groupBy, ...range }, `tempolink-${type}.csv`);
      toast.success('CSV downloaded');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting('');
    }
  };

  const t = data?.totals;
  const c = data?.counts;

  return (
    <>
      <PageHeader title="Reports" description="Revenue, expenses, profit and booking statistics for any period." />

      <Card className="mb-6">
        <div className="flex flex-col gap-4 p-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full lg:w-auto">
            <Tabs
              value={groupBy}
              onChange={(g) => {
                setGroupBy(g);
                setRange(defaultRange(g));
              }}
              tabs={[
                { value: 'day', label: 'Daily' },
                { value: 'month', label: 'Monthly' },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs text-slate-500">
              From
              <input type="date" className="input mt-1" value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value })} />
            </label>
            <label className="text-xs text-slate-500">
              To
              <input type="date" className="input mt-1" value={range.to} min={range.from} onChange={(e) => setRange({ ...range, to: e.target.value })} />
            </label>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-3">
          <span className="mr-1 text-xs font-medium uppercase tracking-wide text-slate-500">Export CSV</span>
          {EXPORTS.map((e) => (
            <Button key={e.type} variant="secondary" size="sm" icon={Download} loading={exporting === e.type} onClick={() => exportCsv(e.type)}>
              {e.label}
            </Button>
          ))}
        </div>
      </Card>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard loading={loading} label="Revenue" value={formatCurrency(t?.revenue)} icon={IndianRupee} hint="Excludes cancelled bookings" />
            <StatCard loading={loading} label="Transport expenses" value={formatCurrency(t?.expenses)} icon={Receipt} tone="rose" />
            <StatCard loading={loading} label="Expected profit" value={formatCurrency(t?.expectedProfit)} icon={TrendingUp} tone="sky" />
            <StatCard loading={loading} label="Realised profit" value={formatCurrency(t?.cashRealizedProfit)} icon={PiggyBank} tone="emerald" hint={`${formatCurrency(t?.cashReceived)} in · ${formatCurrency(t?.cashPaidOut)} out`} />
            <StatCard loading={loading} label="Bookings" value={c?.total ?? 0} icon={Package} tone="slate" />
            <StatCard loading={loading} label="Delivered" value={c?.delivered ?? 0} icon={CheckCircle2} tone="emerald" hint={`${c?.active ?? 0} active · ${c?.pending ?? 0} pending`} />
            <StatCard loading={loading} label="Cancelled" value={c?.cancelled ?? 0} icon={XCircle} tone="slate" />
            <StatCard
              loading={loading}
              label="Pending payments (all time)"
              value={formatCurrency(data?.outstanding?.receivables)}
              icon={Clock}
              tone="amber"
              hint={`to collect · ${formatCurrency(data?.outstanding?.payables)} to pay`}
            />
          </div>

          <Card className="mt-6">
            <CardHeader title={groupBy === 'month' ? 'Monthly performance' : 'Daily performance'} description="Bars: revenue & expenses (by booking date). Line: realised profit (by payment date)." />
            <div className="h-80 p-4">
              {loading ? (
                <Skeleton className="h-full w-full" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data.rows} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="period" tickFormatter={label} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} minTickGap={16} />
                    <YAxis tickFormatter={formatCompact} width={60} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v) => formatCurrency(v)} labelFormatter={label} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    <Bar name="Revenue" dataKey="revenue" fill="#1f4ff0" radius={[3, 3, 0, 0]} />
                    <Bar name="Expenses" dataKey="expenses" fill="#fda4af" radius={[3, 3, 0, 0]} />
                    <Line name="Realised profit" type="monotone" dataKey="realizedProfit" stroke="#059669" strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          <Card className="mt-6">
            <CardHeader title="Breakdown" />
            <DataTable
              rowKey={(r) => r.period}
              rows={data?.rows ? [...data.rows].reverse() : []}
              loading={loading}
              columns={[
                { key: 'period', header: groupBy === 'month' ? 'Month' : 'Date', render: (r) => <span className="font-medium text-slate-900">{label(r.period)}</span> },
                { key: 'bookings', header: 'Bookings', align: 'right' },
                { key: 'delivered', header: 'Delivered', align: 'right' },
                { key: 'cancelled', header: 'Cancelled', align: 'right' },
                { key: 'revenue', header: 'Revenue', align: 'right', render: (r) => formatCurrency(r.revenue) },
                { key: 'expenses', header: 'Expenses', align: 'right', render: (r) => formatCurrency(r.expenses) },
                { key: 'expectedProfit', header: 'Exp. profit', align: 'right', render: (r) => formatCurrency(r.expectedProfit) },
                { key: 'received', header: 'Received', align: 'right', render: (r) => formatCurrency(r.received) },
                { key: 'paidOut', header: 'Paid out', align: 'right', render: (r) => formatCurrency(r.paidOut) },
                {
                  key: 'realizedProfit',
                  header: 'Realised',
                  align: 'right',
                  render: (r) => <span className={r.realizedProfit < 0 ? 'text-rose-600' : r.realizedProfit > 0 ? 'text-emerald-600' : ''}>{formatCurrency(r.realizedProfit)}</span>,
                },
              ]}
            />
          </Card>
        </>
      )}
    </>
  );
}
