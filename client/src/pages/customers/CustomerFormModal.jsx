import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Form';
import { customersApi } from '../../api/services';
import { errorMessage, fieldErrors } from '../../api/client';

const EMPTY = {
  type: 'individual',
  name: '',
  businessName: '',
  gstin: '',
  phone: '',
  alternatePhone: '',
  email: '',
  address: { line: '', city: '', state: '', pincode: '' },
  notes: '',
};

export default function CustomerFormModal({ open, onClose, customer, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(customer?._id);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      customer
        ? {
            ...EMPTY,
            ...Object.fromEntries(Object.entries(customer).filter(([k, v]) => k in EMPTY && v != null)),
            address: { ...EMPTY.address, ...(customer.address || {}) },
          }
        : EMPTY
    );
  }, [open, customer]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setAddr = (key) => (e) => setForm((f) => ({ ...f, address: { ...f.address, [key]: e.target.value } }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const body = { ...form };
      if (body.type === 'individual') {
        body.businessName = '';
        body.gstin = '';
      }
      const saved = isEdit ? await customersApi.update(customer._id, body) : await customersApi.create(body);
      toast.success(isEdit ? 'Customer updated' : 'Customer added');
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
      title={isEdit ? 'Edit customer' : 'Add customer'}
      description="Contact details are used on bookings and for payment follow-ups."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="customer-form" loading={saving}>
            {isEdit ? 'Save changes' : 'Add customer'}
          </Button>
        </>
      }
    >
      <form id="customer-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <span className="label">Customer type</span>
          <div className="grid grid-cols-2 gap-2">
            {['individual', 'business'].map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setForm((f) => ({ ...f, type: t }))}
                className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize transition ${
                  form.type === t ? 'border-brand-500 bg-brand-50 text-brand-700 ring-1 ring-brand-500' : 'border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        {form.type === 'business' && (
          <>
            <Input label="Business name" name="businessName" required value={form.businessName} onChange={set('businessName')} error={errors.businessName} />
            <Input label="GSTIN" name="gstin" value={form.gstin} onChange={set('gstin')} error={errors.gstin} placeholder="27ABCDE1234F1Z5" maxLength={15} />
          </>
        )}
        <Input label={form.type === 'business' ? 'Contact person' : 'Full name'} name="name" required value={form.name} onChange={set('name')} error={errors.name} />
        <Input label="Phone" name="phone" required value={form.phone} onChange={set('phone')} error={errors.phone} placeholder="9876543210" inputMode="tel" />
        <Input label="Alternate phone" name="alternatePhone" value={form.alternatePhone} onChange={set('alternatePhone')} error={errors.alternatePhone} inputMode="tel" />
        <Input label="Email" name="email" type="email" value={form.email} onChange={set('email')} error={errors.email} />
        <Input label="Address" name="address.line" className="sm:col-span-2" value={form.address.line} onChange={setAddr('line')} />
        <Input label="City" name="address.city" value={form.address.city} onChange={setAddr('city')} />
        <Input label="State" name="address.state" value={form.address.state} onChange={setAddr('state')} />
        <Input label="Pincode" name="address.pincode" value={form.address.pincode} onChange={setAddr('pincode')} error={errors['address.pincode']} maxLength={6} inputMode="numeric" />
        <Textarea label="Notes" name="notes" className="sm:col-span-2" value={form.notes} onChange={set('notes')} rows={2} />
      </form>
    </Modal>
  );
}
