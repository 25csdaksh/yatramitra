import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, X } from 'lucide-react';

function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-forest text-white hover:bg-forest-light shadow-sm',
    secondary: 'bg-cream text-forest hover:bg-cream-dark border border-border',
    accent: 'bg-gold text-forest-dark hover:bg-gold-dark hover:text-white shadow-sm font-semibold',
    outline: 'bg-white text-forest border border-border hover:border-forest hover:bg-muted',
    ghost: 'bg-transparent text-ink hover:bg-muted',
    danger: 'bg-red-700 text-white hover:bg-red-800',
  };
  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
    md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
    lg: 'px-6 py-3 text-base rounded-xl gap-2',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center font-medium transition-colors duration-150 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className
      )}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cx('bg-white border border-border rounded-2xl shadow-[0_1px_2px_rgba(18,59,42,0.04)]', className)}>
      {children}
    </div>
  );
}

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: 'forest' | 'gold' | 'cream' | 'success' | 'warning' | 'danger' | 'neutral';
  className?: string;
  children: ReactNode;
}) {
  const tones = {
    forest: 'bg-forest text-white',
    gold: 'bg-gold/15 text-[#7A5110] border border-gold/30',
    cream: 'bg-cream text-forest border border-cream-dark',
    success: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border border-amber-200',
    danger: 'bg-red-50 text-red-800 border border-red-200',
    neutral: 'bg-muted text-ink-muted border border-border',
  };
  return (
    <span className={cx('inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium', tones[tone], className)}>
      {children}
    </span>
  );
}

export function DemoBadge({ label = 'Demo Inventory' }: { label?: string }) {
  return (
    <Badge tone="gold" className="uppercase tracking-wide text-[10px]">
      <Info className="h-3 w-3" />
      {label}
    </Badge>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cx(
        'w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-forest focus:ring-2 focus:ring-forest/10 transition',
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cx(
        'w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-ink focus:border-forest focus:ring-2 focus:ring-forest/10 transition',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-semibold text-ink tracking-wide uppercase">{label}</span>
      {children}
      {error && <span className="block text-xs text-red-700">{error}</span>}
      {!error && hint && <span className="block text-xs text-ink-muted">{hint}</span>}
    </label>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-xl bg-[#E9ECE6]', className)} />;
}

export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const styles = {
    info: 'bg-cream/80 border-border text-ink',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
    error: 'bg-red-50 border-red-200 text-red-900',
  };
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertCircle;
  return (
    <div className={cx('flex items-start gap-3 rounded-xl border px-4 py-3 text-sm', styles[tone], className)} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon className="h-4 w-4 mt-0.5 shrink-0" />
      <div className="space-y-0.5 min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Card className="p-10 text-center flex flex-col items-center gap-3">
      {icon && <div className="h-12 w-12 rounded-full bg-cream text-forest flex items-center justify-center">{icon}</div>}
      <h3 className="text-lg font-semibold text-forest">{title}</h3>
      <p className="text-sm text-ink-muted max-w-md">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </Card>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 backdrop-blur-[2px] p-2 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'w-full bg-white rounded-2xl border border-border shadow-xl max-h-[92vh] flex flex-col overflow-hidden',
          wide ? 'max-w-3xl' : 'max-w-lg'
        )}
      >
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-border bg-cream/40">
          <h3 className="text-base sm:text-lg font-semibold text-forest truncate pr-2">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-ink-muted hover:bg-muted hover:text-ink cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-4 sm:p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
