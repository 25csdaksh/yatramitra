import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Compass, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type LoginInput,
  type RegisterInput,
} from '@yatra-mitra/shared';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { Alert, Button, Card, Field, Input } from '../components/ui/Primitives';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="ym-container py-12 sm:py-16 flex items-center justify-center">
      <Card className="w-full max-w-md p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto h-11 w-11 rounded-xl bg-forest text-gold flex items-center justify-center">
            <Compass className="h-6 w-6" />
          </div>
          <h1 className="font-heading text-2xl font-bold text-forest">{title}</h1>
          <p className="text-sm text-ink-muted">{subtitle}</p>
        </div>
        {children}
      </Card>
    </div>
  );
}

function PasswordStrengthMeter({ value }: { value: string }) {
  const rules = [
    { label: '8+ chars', ok: value.length >= 8 },
    { label: 'Uppercase', ok: /[A-Z]/.test(value) },
    { label: 'Lowercase', ok: /[a-z]/.test(value) },
    { label: 'Number', ok: /[0-9]/.test(value) },
    { label: 'Symbol', ok: /[^A-Za-z0-9]/.test(value) },
  ];
  const score = rules.filter((r) => r.ok).length;
  const barColor = score <= 2 ? 'bg-red-600' : score <= 4 ? 'bg-amber-500' : 'bg-emerald-600';

  if (!value) return null;

  return (
    <div className="space-y-1.5 pt-1">
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={`h-full transition-all duration-200 ${barColor}`} style={{ width: `${(score / 5) * 100}%` }} />
      </div>
      <div className="flex flex-wrap gap-2">
        {rules.map((r) => (
          <span key={r.label} className={`inline-flex items-center gap-1 text-[11px] ${r.ok ? 'text-emerald-700 font-medium' : 'text-ink-muted'}`}>
            <Check className={`h-3 w-3 ${r.ok ? 'opacity-100' : 'opacity-25'}`} />
            {r.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next') || '/dashboard';
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginInput) => {
    setError('');
    try {
      const user = await login(values);
      if (user.role === 'admin' || user.role === 'super_admin') {
        navigate(nextPath === '/dashboard' ? '/admin' : nextPath, { replace: true });
      } else {
        navigate(nextPath, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to view trips, manage bookings, and save itineraries.">
      {error && <Alert tone="error">{error}</Alert>}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Field label="Email Address" error={errors.email?.message}>
          <Input type="email" placeholder="traveller@yatramitra.in" {...register('email')} />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <div className="relative">
            <Input type={showPassword ? 'text' : 'password'} placeholder="Enter your password" className="pr-10" {...register('password')} />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-2.5 text-ink-muted hover:text-forest cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-xs font-semibold text-forest hover:text-gold-dark">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting}>
          Sign in
        </Button>
      </form>

      <div className="rounded-xl bg-cream border border-cream-dark p-3.5 text-xs text-ink-muted space-y-1">
        <p className="font-semibold text-forest flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-gold-dark" /> Demo Accounts (Local Dev)
        </p>
        <p>Customer: <code>traveller@yatramitra.in</code> / <code>Travel@Yatra2026!</code></p>
        <p>Admin: <code>admin@yatramitra.in</code> / <code>Admin@Yatra2026!</code></p>
      </div>

      <p className="text-center text-sm text-ink-muted">
        New to Yatra Mitra?{' '}
        <Link to="/register" className="font-semibold text-forest hover:text-gold-dark">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register: signup } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [demoToken, setDemoToken] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { preferredLanguage: 'en' },
  });

  const passwordVal = watch('password') ?? '';

  const onSubmit = async (values: RegisterInput) => {
    setError('');
    try {
      const res = await signup(values);
      if (res.demoVerificationToken) {
        setDemoToken(res.demoVerificationToken);
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register.');
    }
  };

  if (demoToken) {
    return (
      <AuthShell title="Account Created" subtitle="Demo mode email verification link">
        <Alert tone="success" title="Welcome to Yatra Mitra!">
          Your account is active. In demo email mode, click below to verify your email address directly.
        </Alert>
        <div className="space-y-3">
          <Link to={`/verify-email?token=${demoToken}`}>
            <Button variant="accent" size="lg" className="w-full">Verify Email Now</Button>
          </Link>
          <Button variant="outline" size="lg" className="w-full" onClick={() => navigate('/dashboard')}>
            Continue to Dashboard
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" subtitle="Save budget itineraries and manage all bookings in INR.">
      {error && <Alert tone="error">{error}</Alert>}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Field label="Full Name" error={errors.fullName?.message}>
          <Input placeholder="Aarav Desai" {...register('fullName')} />
        </Field>
        <Field label="Email Address" error={errors.email?.message}>
          <Input type="email" placeholder="you@example.com" {...register('email')} />
        </Field>
        <Field label="Mobile Number (Optional)" error={errors.phone?.message}>
          <Input placeholder="+919876543210" {...register('phone')} />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <div className="relative">
            <Input type={showPassword ? 'text' : 'password'} placeholder="Create a strong password" className="pr-10" {...register('password')} />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-2.5 text-ink-muted hover:text-forest cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <PasswordStrengthMeter value={passwordVal} />
        </Field>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting}>
          Sign up
        </Button>
      </form>
      <p className="text-center text-sm text-ink-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-forest hover:text-gold-dark">Sign in</Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [demoResetToken, setDemoResetToken] = useState('');

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ email: string }>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (values: { email: string }) => {
    setError('');
    setMsg('');
    try {
      const res = await apiRequest<{ submitted: boolean; demoResetToken?: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setMsg(res.message ?? 'Check your email for reset instructions.');
      if (res.data.demoResetToken) setDemoResetToken(res.data.demoResetToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="Enter the email registered with Yatra Mitra.">
      {error && <Alert tone="error">{error}</Alert>}
      {msg && <Alert tone="success">{msg}</Alert>}
      {demoResetToken && (
        <Alert tone="info" title="Demo Email Mode">
          <Link className="underline font-semibold" to={`/reset-password?token=${demoResetToken}`}>
            Open Reset Password Link
          </Link>
        </Alert>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Field label="Email Address" error={errors.email?.message}>
          <Input type="email" placeholder="you@example.com" {...register('email')} />
        </Field>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting}>
          Send Reset Link
        </Button>
      </form>
      <p className="text-center text-sm">
        <Link to="/login" className="font-semibold text-forest">Back to Sign in</Link>
      </p>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const { register, watch, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ token: string; password: string }>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: '' },
  });

  const passwordVal = watch('password') ?? '';

  const onSubmit = async (values: { token: string; password: string }) => {
    setError('');
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setMsg(res.message ?? 'Password updated!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    }
  };

  return (
    <AuthShell title="Choose a new password" subtitle="All previous sessions will be signed out for security.">
      {error && <Alert tone="error">{error}</Alert>}
      {msg && (
        <Alert tone="success">
          {msg}{' '}
          <Link to="/login" className="underline font-semibold">Sign in now</Link>
        </Alert>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <input type="hidden" {...register('token')} />
        <Field label="New Password" error={errors.password?.message}>
          <div className="relative">
            <Input type={showPassword ? 'text' : 'password'} placeholder="Min 8 chars, mixed case, number, symbol" className="pr-10" {...register('password')} />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-2.5 text-ink-muted hover:text-forest cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <PasswordStrengthMeter value={passwordVal} />
        </Field>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting}>
          Update Password
        </Button>
      </form>
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    setStatus('loading');
    try {
      const res = await apiRequest('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
      setStatus('success');
      setMessage(res.message ?? 'Email verified!');
      await refreshUser();
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  return (
    <AuthShell title="Verify your email" subtitle="Confirm your email address to complete account setup.">
      {status === 'success' && <Alert tone="success">{message}</Alert>}
      {status === 'error' && <Alert tone="error">{message}</Alert>}
      <form onSubmit={handleVerify} className="space-y-4">
        <Button type="submit" variant="accent" size="lg" className="w-full" loading={status === 'loading'} disabled={!token || status === 'success'}>
          Confirm Email Verification
        </Button>
      </form>
      <p className="text-center text-sm">
        <Link to="/dashboard" className="font-semibold text-forest">Go to Dashboard</Link>
      </p>
    </AuthShell>
  );
}
