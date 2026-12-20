import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, UserSquare2, Pencil, Trash2, RotateCcw } from 'lucide-react';
import { ownersApi } from '../../api/services';
import { errorMessage } from '../../api/client';
import { useApi, useDebounce } from '../../hooks/useApi';
import { Card, PageHeader, DataTable, Pagination, SearchInput, FilterSelect, ActiveBadge, EmptyState } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import OwnerFormModal from './OwnerFormModal';

export default function OwnersPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const q = useDebounce(search);

  const { data, loading, error, reload } = useApi(() => ownersApi.list({ search: q, status, page, limit: 15 }), [q, status, page]);

  const onRemove = async () => {
    setBusy(true);
    try {
      const res = await ownersApi.remove(deleting._id);
      toast.success(res.message);
      setDeleting(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const reactivate = async (o) => {
    try {
      await ownersApi.setStatus(o._id, true);
      toast.success('Owner reactivated');
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Owner',
      render: (o) => (
        <div>
          <p className="font-medium text-slate-900">{o.name}</p>
          <p className="text-xs text-slate-500">{o.address?.city || '—'}</p>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone', render: (o) => <span className="num">{o.phone}</span> },
    {
      key: 'routes',
      header: 'Preferred routes',
      render: (o) =>
        o.preferredRoutes?.length ? (
          <span className="text-xs text-slate-600">
            {o.preferredRoutes.slice(0, 2).map((r) => `${r.from} → ${r.to}`).join(', ')}
            {o.preferredRoutes.length > 2 && ` +${o.preferredRoutes.length - 2}`}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    { key: 'vehicles', header: 'Vehicles', align: 'right', render: (o) => `${o.availableVehicles}/${o.vehicleCount} free` },
    { key: 'status', header: 'Status', render: (o) => <ActiveBadge active={o.isActive} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (o) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon-sm" onClick={() => setEditing(o)} aria-label="Edit">
            <Pencil className="h-4 w-4" />
          </Button>
          {o.isActive ? (
            <Button variant="danger-ghost" size="icon-sm" onClick={() => setDeleting(o)} aria-label="Delete">
              <Trash2 className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="ghost" size="icon-sm" onClick={() => reactivate(o)} aria-label="Reactivate" title="Reactivate">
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
        title="Vehicle owners"
        description="Tempo and truck owners in your network."
        actions={
          <Button icon={Plus} onClick={() => setEditing({})}>
            Add owner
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
            placeholder="Search name, phone, city, route…"
            className="flex-1"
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
          onRowClick={(o) => navigate(`/owners/${o._id}`)}
          empty={
            <EmptyState
              icon={UserSquare2}
              title={q || status ? 'No matching owners' : 'No vehicle owners yet'}
              description={q || status ? 'Try a different search.' : 'Add the tempo and truck owners you work with.'}
              action={!q && !status && <Button icon={Plus} onClick={() => setEditing({})}>Add owner</Button>}
            />
          }
        />
        <Pagination pagination={data?.pagination} onPage={setPage} />
      </Card>

      <OwnerFormModal open={editing !== null} owner={editing?._id ? editing : null} onClose={() => setEditing(null)} onSaved={reload} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={onRemove}
        loading={busy}
        title="Remove vehicle owner?"
        message={`"${deleting?.name}" will be deleted. Owners with vehicles or trip history are deactivated instead, so records stay intact.`}
        confirmLabel="Remove"
      />
    </>
  );
}
