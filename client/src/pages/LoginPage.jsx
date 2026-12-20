import { useState } from 'react';
import { Navigate, useLocation, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Lock, Mail, MapPinned, ShieldCheck, Truck, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../api/client';
import Button from '../components/ui/Button';
import { Input } from '../components/ui/Form';
import { Logo } from '../components/layout/AppLayout';

export default function LoginPage() {
  const { login, status } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (status === 'authenticated') return <Navigate to={location.state?.from?.pathname || '/'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(form.email.trim(), form.password);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}`);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink-950 lg:block">
        <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
        <div className="absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-brand-500/10 blur-3xl" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Logo dark />
          <div className="max-w-md">
            <h2 className="text-3xl font-semibold leading-tight tracking-tight text-white">Every booking, vehicle and rupee, in one place.</h2>
            <p className="mt-4 text-sm leading-6 text-slate-400">
              Take parcel requests, match the right tempo, track deliveries and see exactly how much margin each trip earns.
            </p>
            <div className="mt-10 grid gap-4">
              {[
                [Truck, 'Rule-based vehicle matching by route, capacity and location'],
                [Wallet, 'Receivables, payables and realised profit, always up to date'],
                [MapPinned, 'Public tracking page your customers can use'],
              ].map(([Icon, text]) => (
                <div key={text} className="flex items-center gap-3 text-sm text-slate-300">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 ring-1 ring-white/10">
                    <Icon className="h-4 w-4 text-brand-400" />
                  </div>
                  {text}
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} TempoLink</p>
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in</h1>
          <p className="mt-1 text-sm text-slate-500">Use the admin account created by the seed script.</p>

          <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700" role="alert">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> {error}
              </div>
            )}
            <div className="relative">
              <Input
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                prefix={<Mail className="h-4 w-4" />}
              />
            </div>
            <Input
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              prefix={<Lock className="h-4 w-4" />}
            />
            <Button type="submit" size="lg" className="w-full" loading={loading} disabled={!form.email || !form.password}>
              Sign in
            </Button>
          </form>

          <p className="mt-8 text-center text-sm text-slate-500">
            Customer?{' '}
            <Link to="/track" className="font-medium text-brand-600 hover:text-brand-700">
              Track your parcel
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
