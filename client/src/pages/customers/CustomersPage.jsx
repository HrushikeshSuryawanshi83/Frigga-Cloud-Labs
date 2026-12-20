import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Users, Pencil, Trash2, Building2, User, RotateCcw } from 'lucide-react';
import { customersApi } from '../../api/services';
import { errorMessage } from '../../api/client';
import { useApi, useDebounce } from '../../hooks/useApi';
import { Card, PageHeader, DataTable, Pagination, SearchInput, FilterSelect, ActiveBadge, EmptyState } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import CustomerFormModal from './CustomerFormModal';
import { formatDate } from '../../utils/format';

export default function CustomersPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null | {} | customer
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const q = useDebounce(search);

  const { data, loading, error, reload } = useApi(() => customersApi.list({ search: q, type, status, page, limit: 15 }), [q, type, status, page]);

  const onRemove = async () => {
    setBusy(true);
    try {
      const res = await customersApi.remove(deleting._id);
      toast.success(res.message);
      setDeleting(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const reactivate = async (c) => {
    try {
      await customersApi.setStatus(c._id, true);
      toast.success('Customer reactivated');
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Customer',
      render: (c) => (
        <div className="flex items-center gap-3">
          <div className={`flex h-9 w-9 items-center justify-center rounded-full ${c.type === 'business' ? 'bg-violet-50 text-violet-600' : 'bg-sky-50 text-sky-600'}`}>
            {c.type === 'business' ? <Building2 className="h-4 w-4" /> : <User className="h-4 w-4" />}
          </div>
          <div>
            <p className="font-medium text-slate-900">{c.businessName || c.name}</p>
            <p className="text-xs text-slate-500">{c.businessName ? c.name : c.type === 'business' ? 'Business' : 'Individual'}</p>
          </div>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone', render: (c) => <span className="num">{c.phone}</span> },
    { key: 'city', header: 'City', render: (c) => c.address?.city || '—' },
    { key: 'bookingCount', header: 'Bookings', align: 'right', render: (c) => c.bookingCount },
    { key: 'status', header: 'Status', render: (c) => <ActiveBadge active={c.isActive} /> },
    { key: 'createdAt', header: 'Added', render: (c) => formatDate(c.createdAt) },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (c) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon-sm" onClick={() => setEditing(c)} aria-label="Edit">
            <Pencil className="h-4 w-4" />
          </Button>
          {c.isActive ? (
            <Button variant="danger-ghost" size="icon-sm" onClick={() => setDeleting(c)} aria-label="Delete">
              <Trash2 className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="ghost" size="icon-sm" onClick={() => reactivate(c)} aria-label="Reactivate" title="Reactivate">
              <RotateCcw className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Customers"
        description="Individuals and businesses who send parcels with you."
        actions={
          <Button icon={Plus} onClick={() => setEditing({})}>
            Add customer
          </Button>
        }
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search name, business, phone, city…"
            className="flex-1"
          />
          <FilterSelect
            value={type}
            onChange={(v) => {
              setType(v);
              setPage(1);
            }}
            placeholder="All types"
            options={[
              { value: 'individual', label: 'Individual' },
              { value: 'business', label: 'Business' },
            ]}
          />
          <FilterSelect
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            placeholder="Any status"
            options={[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
        </div>
        <DataTable
          columns={columns}
          rows={data?.items}
          loading={loading}
          error={error}
          onRetry={reload}
          onRowClick={(c) => navigate(`/customers/${c._id}`)}
          empty={
            <EmptyState
              icon={Users}
              title={q || type || status ? 'No matching customers' : 'No customers yet'}
              description={q || type || status ? 'Try a different search or filter.' : 'Add your first customer to start taking bookings.'}
              action={!q && !type && !status && <Button icon={Plus} onClick={() => setEditing({})}>Add customer</Button>}
            />
          }
        />
        <Pagination pagination={data?.pagination} onPage={setPage} />
      </Card>

      <CustomerFormModal open={editing !== null} customer={editing?._id ? editing : null} onClose={() => setEditing(null)} onSaved={reload} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={onRemove}
        loading={busy}
        title="Remove customer?"
        message={`"${deleting?.businessName || deleting?.name}" will be deleted. If they have any booking history they will be deactivated instead, so past records stay intact.`}
        confirmLabel="Remove"
      />
    </>
  );
}
