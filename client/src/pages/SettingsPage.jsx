import { useState } from 'react';
import toast from 'react-hot-toast';
import { KeyRound } from 'lucide-react';
import { authApi } from '../api/services';
import { errorMessage, fieldErrors } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Card, CardHeader, PageHeader, DetailList } from '../components/ui/Display';
import Button from '../components/ui/Button';
import { Input } from '../components/ui/Form';
import { formatDateTime } from '../utils/format';

export default function SettingsPage() {
  const { user, replaceToken } = useAuth();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (form.newPassword !== form.confirm) {
      setErrors({ confirm: 'Passwords do not match' });
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      const { token } = await authApi.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      replaceToken(token);
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password updated');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Settings" description="Your account and security." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Account" />
          <div className="p-5">
            <DetailList
              items={[
                { label: 'Name', value: user?.name },
                { label: 'Email', value: user?.email },
                { label: 'Role', value: <span className="capitalize">{user?.role}</span> },
                { label: 'Last login', value: formatDateTime(user?.lastLoginAt) },
              ]}
            />
          </div>
        </Card>
        <Card>
          <CardHeader title="Change password" description="At least 8 characters, with a letter and a number." />
          <form onSubmit={submit} className="space-y-4 p-5">
            <Input label="Current password" name="currentPassword" type="password" autoComplete="current-password" required value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} error={errors.currentPassword} />
            <Input label="New password" name="newPassword" type="password" autoComplete="new-password" required value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} error={errors.newPassword} />
            <Input label="Confirm new password" name="confirm" type="password" autoComplete="new-password" required value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} error={errors.confirm} />
            <div className="flex justify-end">
              <Button type="submit" icon={KeyRound} loading={saving}>
                Update password
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}
