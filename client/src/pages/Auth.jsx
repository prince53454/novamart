import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, User, Phone, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { apiError } from '../lib/api';
import { Spinner } from '../components/ui';
import Logo from '../components/Logo';

function AuthShell({ title, subtitle, children, image = '/images/hero/hero-1.jpg', footer }) {
  return (
    <div className="grid min-h-[calc(100vh-104px)] lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-6 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-[26px] font-bold md:text-[32px]">{title}</h1>
          {subtitle && <p className="mt-2 text-[13.5px] leading-6 text-muted">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-5 text-[12.5px] text-muted">{footer}</div>}
        </div>
      </div>
      <div className="relative hidden lg:block">
        <img src={image} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/70 to-transparent" />
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">NOVAMART</p>
          <p className="mt-2 font-display text-[26px] font-bold leading-tight">
            Good products. Honest prices. No noise.
          </p>
        </div>
      </div>
    </div>
  );
}

function PasswordInput({ id, value, onChange, error, placeholder = 'Your password', autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Lock size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
        className={`input pl-10 pr-11 ${error ? 'input-error' : ''}`}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink"
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

export function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/account';
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Enter your email or phone and password');
      return;
    }
    setLoading(true);
    try {
      await login(identifier.trim(), password);
      toast.success('Welcome back');
      navigate(next, { replace: true });
    } catch (err) {
      setError(apiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to track orders, save addresses and keep your wishlist in sync."
      footer={
        <>
          New to NOVAMART?{' '}
          <Link to={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold text-brand hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger/5 p-3 text-[12.5px] text-danger">
            <AlertCircle size={15} className="mt-0.5 shrink-0" /> {error}
          </div>
        )}
        <label className="block">
          <span className="label">Email or phone number</span>
          <div className="relative">
            <Mail size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              className="input pl-10"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="you@example.com"
              autoComplete="username"
            />
          </div>
        </label>
        <label className="block">
          <span className="label">Password</span>
          <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        <div className="flex items-center justify-between">
          <Link to="/forgot-password" className="text-[12.5px] font-medium text-brand hover:underline">
            Forgot password?
          </Link>
        </div>
        <button className="btn-primary w-full" disabled={loading}>
          {loading ? <Spinner /> : <>Sign in <ArrowRight size={16} /></>}
        </button>
      </form>

      <div className="mt-5 rounded-xl border border-line bg-canvas p-3 text-[11.5px] leading-5 text-muted">
        <p className="font-semibold text-ink">Demo accounts</p>
        <p>Customer: customer@novamart.example / Customer@12345</p>
        <p>Admin: admin@novamart.example / Admin@12345</p>
      </div>
    </AuthShell>
  );
}

export function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/account';
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '', terms: false });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState('');

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);
    try {
      const res = await register(form);
      toast.success('Account created');
      if (res.verifyLink) setInfo('A verification email was prepared. In development, the link is printed in the server log.');
      navigate(next, { replace: true });
    } catch (err) {
      const e2 = apiError(err);
      setErrors({ ...e2.fields, form: e2.fields && Object.keys(e2.fields).length ? '' : e2.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="One account for orders, addresses and saved items."
      image="/images/hero/hero-3.jpg"
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3.5" noValidate>
        {errors.form && (
          <div className="rounded-xl border border-danger/25 bg-danger/5 p-3 text-[12.5px] text-danger">{errors.form}</div>
        )}
        <label className="block">
          <span className="label">Full name</span>
          <div className="relative">
            <User size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input className={`input pl-10 ${errors.name ? 'input-error' : ''}`} value={form.name} onChange={set('name')} autoComplete="name" />
          </div>
          {errors.name && <span className="field-error">{errors.name}</span>}
        </label>

        <label className="block">
          <span className="label">Email address</span>
          <div className="relative">
            <Mail size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input type="email" className={`input pl-10 ${errors.email ? 'input-error' : ''}`} value={form.email} onChange={set('email')} autoComplete="email" />
          </div>
          {errors.email && <span className="field-error">{errors.email}</span>}
        </label>

        <label className="block">
          <span className="label">Mobile number</span>
          <div className="relative">
            <Phone size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              className={`input pl-10 ${errors.phone ? 'input-error' : ''}`}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
              inputMode="tel"
              autoComplete="tel"
            />
          </div>
          {errors.phone && <span className="field-error">{errors.phone}</span>}
        </label>

        <label className="block">
          <span className="label">Password</span>
          <PasswordInput id="new-password" value={form.password} onChange={set('password')} error={errors.password} autoComplete="new-password" />
          {errors.password ? (
            <span className="field-error">{errors.password}</span>
          ) : (
            <span className="mt-1 block text-[11px] text-muted">At least 8 characters, with letters and numbers.</span>
          )}
        </label>

        <label className="block">
          <span className="label">Confirm password</span>
          <PasswordInput
            id="confirm-password"
            value={form.confirmPassword}
            onChange={set('confirmPassword')}
            error={errors.confirmPassword}
            placeholder="Repeat password"
            autoComplete="new-password"
          />
          {errors.confirmPassword && <span className="field-error">{errors.confirmPassword}</span>}
        </label>

        <label className="flex items-start gap-2 text-[12px] text-muted">
          <input
            type="checkbox"
            checked={form.terms}
            onChange={set('terms')}
            className="mt-0.5 h-4 w-4 rounded border-line text-brand focus:ring-brand/30"
          />
          <span>
            I agree to the{' '}
            <Link to="/terms" className="font-medium text-ink underline">
              terms
            </Link>{' '}
            and{' '}
            <Link to="/privacy-policy" className="font-medium text-ink underline">
              privacy policy
            </Link>
            .
          </span>
        </label>
        {errors.terms && <span className="field-error">{errors.terms}</span>}

        <button className="btn-primary w-full" disabled={loading}>
          {loading ? <Spinner /> : 'Create account'}
        </button>
        {info && <p className="text-[12px] text-success">{info}</p>}
      </form>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle');
  const [message, setMessage] = useState('');
  const [devLink, setDevLink] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setState('loading');
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setMessage(res.data.message);
      setDevLink(res.data.devLink || '');
      setState('done');
    } catch (err) {
      setMessage(apiError(err).message);
      setState('error');
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email on your account. We will send a link to set a new password."
      footer={
        <Link to="/login" className="font-semibold text-brand hover:underline">
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="label">Email address</span>
          <div className="relative">
            <Mail size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="email"
              className="input pl-10"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </label>
        <button className="btn-primary w-full" disabled={state === 'loading'}>
          {state === 'loading' ? <Spinner /> : 'Send reset link'}
        </button>
        {message && (
          <p className={`flex items-start gap-2 rounded-xl p-3 text-[12.5px] ${state === 'error' ? 'bg-danger/5 text-danger' : 'bg-success/10 text-success'}`}>
            <CheckCircle2 size={15} className="mt-0.5 shrink-0" /> {message}
          </p>
        )}
        {devLink && (
          <p className="break-all rounded-xl border border-line bg-canvas p-3 text-[11.5px] text-muted">
            Email service is not configured. Use this link: <br />
            <Link to={devLink.replace(window.location.origin, '')} className="font-semibold text-brand">
              {devLink}
            </Link>
          </p>
        )}
      </form>
    </AuthShell>
  );
}

export function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post(`/auth/reset-password/${token}`, { password, confirmPassword });
      toast.success('Password updated. Sign in with the new password.');
      navigate('/login');
    } catch (err) {
      setError(apiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Choose a new password" subtitle="The link expires one hour after it is sent.">
      <form onSubmit={submit} className="space-y-4">
        {error && <p className="rounded-xl border border-danger/25 bg-danger/5 p-3 text-[12.5px] text-danger">{error}</p>}
        <label className="block">
          <span className="label">New password</span>
          <PasswordInput id="reset" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        </label>
        <label className="block">
          <span className="label">Confirm new password</span>
          <PasswordInput id="reset2" value={confirmPassword} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat password" autoComplete="new-password" />
        </label>
        <button className="btn-primary w-full" disabled={loading}>
          {loading ? <Spinner /> : 'Update password'}
        </button>
      </form>
    </AuthShell>
  );
}

export function VerifyEmail() {
  const { token } = useParams();
  const [state, setState] = useState('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    api
      .get(`/auth/verify-email/${token}`)
      .then((res) => {
        setState('done');
        setMessage(res.data.message);
      })
      .catch((err) => {
        setState('error');
        setMessage(apiError(err).message);
      });
  }, []);

  return (
    <AuthShell title="Email verification" subtitle="One moment while we check the link.">
      <div className="rounded-2xl border border-line p-6 text-center">
        {state === 'loading' && <Spinner size={22} className="mx-auto text-brand" />}
        {state === 'done' && <CheckCircle2 size={34} className="mx-auto text-success" />}
        {state === 'error' && <AlertCircle size={34} className="mx-auto text-danger" />}
        <p className="mt-3 text-[13.5px]">{state === 'loading' ? 'Verifying…' : message}</p>
        <Link to="/login" className="btn-primary mt-4">
          Continue to sign in
        </Link>
      </div>
    </AuthShell>
  );
}
