const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const inrCompact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 });

export const formatCurrency = (n) => (n === null || n === undefined || Number.isNaN(Number(n)) ? '—' : inr.format(Number(n)));
export const formatCompact = (n) => inrCompact.format(Number(n) || 0);
export const formatNumber = (n) => new Intl.NumberFormat('en-IN').format(Number(n) || 0);

export function formatDate(value, opts = {}) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', ...opts });
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(value) {
  if (!value) return '';
  const s = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return formatDate(value);
}

/** yyyy-mm-dd for <input type="date"> in local time */
export function toInputDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

export function monthLabel(period) {
  // "2026-12" -> "Dec 26"
  const [y, m] = period.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
}

export function dayLabel(period) {
  const [y, m, d] = period.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export const STATUS_META = {
  pending: { label: 'Pending', className: 'bg-amber-50 text-amber-700 ring-amber-600/20', dot: 'bg-amber-500' },
  assigned: { label: 'Assigned', className: 'bg-sky-50 text-sky-700 ring-sky-600/20', dot: 'bg-sky-500' },
  picked_up: { label: 'Picked Up', className: 'bg-violet-50 text-violet-700 ring-violet-600/20', dot: 'bg-violet-500' },
  in_transit: { label: 'In Transit', className: 'bg-brand-50 text-brand-700 ring-brand-600/20', dot: 'bg-brand-500' },
  delivered: { label: 'Delivered', className: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', dot: 'bg-emerald-500' },
  cancelled: { label: 'Cancelled', className: 'bg-slate-100 text-slate-600 ring-slate-500/20', dot: 'bg-slate-400' },
};

export const STATUS_FLOW = ['pending', 'assigned', 'picked_up', 'in_transit', 'delivered'];

export const AVAILABILITY_META = {
  available: { label: 'Available', className: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', dot: 'bg-emerald-500' },
  on_trip: { label: 'On trip', className: 'bg-brand-50 text-brand-700 ring-brand-600/20', dot: 'bg-brand-500' },
  maintenance: { label: 'Maintenance', className: 'bg-amber-50 text-amber-700 ring-amber-600/20', dot: 'bg-amber-500' },
  inactive: { label: 'Inactive', className: 'bg-slate-100 text-slate-600 ring-slate-500/20', dot: 'bg-slate-400' },
};

export const VEHICLE_TYPES = [
  { value: 'tempo', label: 'Tempo' },
  { value: 'pickup', label: 'Pickup' },
  { value: 'mini_truck', label: 'Mini truck' },
  { value: 'truck', label: 'Truck' },
  { value: 'container', label: 'Container' },
  { value: 'trailer', label: 'Trailer' },
];
export const vehicleTypeLabel = (v) => VEHICLE_TYPES.find((t) => t.value === v)?.label || v || '—';

export const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank transfer' },
];
export const methodLabel = (v) => PAYMENT_METHODS.find((m) => m.value === v)?.label || v;

export const customerDisplayName = (c) => (c ? c.businessName || c.name : '—');

/** Drop blank rows and trim preferred route entries before saving. */
export const cleanRoutes = (routes = []) =>
  routes.map((r) => ({ from: r.from.trim(), to: r.to.trim() })).filter((r) => r.from && r.to);
