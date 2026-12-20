import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Form';
import RoutesEditor from '../../components/shared/RoutesEditor';
import { ownersApi } from '../../api/services';
import { errorMessage, fieldErrors } from '../../api/client';
import { cleanRoutes } from '../../utils/format';

const EMPTY = {
  name: '',
  phone: '',
  alternatePhone: '',
  email: '',
  upiId: '',
  address: { line: '', city: '', state: '', pincode: '' },
  preferredRoutes: [],
  notes: '',
};

export default function OwnerFormModal({ open, onClose, owner, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(owner?._id);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      owner
        ? {
            ...EMPTY,
            ...Object.fromEntries(Object.entries(owner).filter(([k, v]) => k in EMPTY && v != null)),
            address: { ...EMPTY.address, ...(owner.address || {}) },
            preferredRoutes: (owner.preferredRoutes || []).map((r) => ({ from: r.from, to: r.to })),
          }
        : EMPTY
    );
  }, [open, owner]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setAddr = (key) => (e) => setForm((f) => ({ ...f, address: { ...f.address, [key]: e.target.value } }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const body = { ...form, preferredRoutes: cleanRoutes(form.preferredRoutes) };
      const saved = isEdit ? await ownersApi.update(owner._id, body) : await ownersApi.create(body);
      toast.success(isEdit ? 'Owner updated' : 'Owner added');
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? 'Edit vehicle owner' : 'Add vehicle owner'}
      description="Tempo and truck owners you hire for trips."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="owner-form" loading={saving}>
            {isEdit ? 'Save changes' : 'Add owner'}
          </Button>
        </>
      }
    >
      <form id="owner-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Input label="Full name" name="name" required value={form.name} onChange={set('name')} error={errors.name} />
        <Input label="Phone" name="phone" required value={form.phone} onChange={set('phone')} error={errors.phone} inputMode="tel" />
        <Input label="Alternate phone" name="alternatePhone" value={form.alternatePhone} onChange={set('alternatePhone')} error={errors.alternatePhone} inputMode="tel" />
        <Input label="UPI ID" name="upiId" value={form.upiId} onChange={set('upiId')} error={errors.upiId} placeholder="name@okaxis" hint="Used when you pay this owner" />
        <Input label="Email" name="email" type="email" value={form.email} onChange={set('email')} error={errors.email} />
        <Input label="City" name="address.city" value={form.address.city} onChange={setAddr('city')} />
        <Input label="Address" name="address.line" className="sm:col-span-2" value={form.address.line} onChange={setAddr('line')} />
        <RoutesEditor value={form.preferredRoutes} onChange={(v) => setForm((f) => ({ ...f, preferredRoutes: v }))} />
        <Textarea label="Notes" name="notes" className="sm:col-span-2" value={form.notes} onChange={set('notes')} rows={2} />
      </form>
    </Modal>
  );
}
