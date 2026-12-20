import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ImagePlus, X } from 'lucide-react';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Form';
import { bookingsApi, publicApi } from '../../api/services';
import { errorMessage, fieldErrors } from '../../api/client';

function nowLocal() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function DeliverModal({ open, onClose, booking, onDelivered }) {
  const [form, setForm] = useState({ recipientName: '', deliveredAt: nowLocal(), notes: '' });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [uploadsEnabled, setUploadsEnabled] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({ recipientName: booking?.destination?.contactName || '', deliveredAt: nowLocal(), notes: '' });
    setFile(null);
    setErrors({});
    publicApi
      .config()
      .then((c) => setUploadsEnabled(Boolean(c.uploadsEnabled)))
      .catch(() => setUploadsEnabled(false));
  }, [open, booking]);

  useEffect(() => {
    if (!file) {
      setPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const onFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) {
      toast.error('Image must be 5 MB or smaller');
      return;
    }
    setFile(f);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const fd = new FormData();
      fd.append('recipientName', form.recipientName);
      fd.append('deliveredAt', new Date(form.deliveredAt).toISOString());
      if (form.notes) fd.append('notes', form.notes);
      if (file) fd.append('photo', file);
      const res = await bookingsApi.deliver(booking._id, fd);
      if (res.data?.warning) toast(res.data.warning, { icon: '⚠️', duration: 6000 });
      else toast.success('Delivery confirmed');
      onDelivered?.();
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
      title="Confirm delivery"
      description={`${booking?.bookingId} · ${booking?.destination?.city}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="deliver-form" variant="success" loading={saving}>
            Mark delivered
          </Button>
        </>
      }
    >
      <form id="deliver-form" onSubmit={submit} className="grid gap-4">
        <Input label="Recipient name" name="recipientName" required value={form.recipientName} onChange={(e) => setForm({ ...form, recipientName: e.target.value })} error={errors.recipientName} />
        <Input label="Delivered at" name="deliveredAt" type="datetime-local" required value={form.deliveredAt} max={nowLocal()} onChange={(e) => setForm({ ...form, deliveredAt: e.target.value })} error={errors.deliveredAt} />
        <Textarea label="Delivery notes" name="notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Condition of goods, who signed, etc." />
        <div>
          <span className="label">Delivery photo (optional)</span>
          {!uploadsEnabled ? (
            <p className="rounded-lg border border-dashed border-slate-300 px-3 py-3 text-xs text-slate-500">
              Photo uploads are off because Cloudinary is not configured on the server. Delivery can still be confirmed.
            </p>
          ) : preview ? (
            <div className="relative inline-block">
              <img src={preview} alt="Delivery proof preview" className="h-40 rounded-lg object-cover ring-1 ring-slate-200" />
              <button type="button" onClick={() => setFile(null)} className="absolute -right-2 -top-2 rounded-full bg-white p-1 shadow ring-1 ring-slate-200" aria-label="Remove photo">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-6 text-sm text-slate-500 hover:border-brand-400 hover:bg-brand-50/30">
              <ImagePlus className="h-6 w-6 text-slate-400" />
              Click to add a photo (JPG, PNG, WEBP · max 5 MB)
              <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" className="sr-only" onChange={onFile} />
            </label>
          )}
        </div>
      </form>
    </Modal>
  );
}
