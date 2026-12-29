import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronRight, X } from 'lucide-react';
import { cn, initials } from '../../lib/utils';
import { useApp } from '../../lib/store';

/* ---------------- Avatar ---------------- */
export const Avatar: React.FC<{
  name: string;
  color?: string;
  size?: number;
  rounded?: boolean;
  status?: boolean;
  photo?: string;
  style?: React.CSSProperties;
}> = ({ name, color = '#0A4E50', size = 36, rounded, status, photo, style }) => (
  <div
    className={cn('avatar', rounded && 'rounded')}
    style={{
      width: size,
      height: size,
      background: color,
      fontSize: Math.max(10, size * 0.36),
      ...style,
    }}
    title={name}
  >
    {photo ? <img src={photo} alt={name} className="avatar-photo" loading="lazy" /> : initials(name)}
    {status && <span className="avatar-status" />}
  </div>
);

export const AvatarStack: React.FC<{ people: { name: string; color?: string }[]; size?: number; max?: number }> = ({
  people,
  size = 30,
  max = 4,
}) => (
  <div className="avatar-stack">
    {people.slice(0, max).map((p, i) => (
      <Avatar key={i} name={p.name} color={p.color} size={size} />
    ))}
    {people.length > max && (
      <div
        className="avatar"
        style={{ width: size, height: size, background: 'var(--surface-3)', color: 'var(--ink-2)', fontSize: size * 0.32 }}
      >
        +{people.length - max}
      </div>
    )}
  </div>
);

/* ---------------- Botões ---------------- */
type BtnVariant = 'primary' | 'accent' | 'soft' | 'outline' | 'ghost' | 'danger';
export const Btn: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: BtnVariant;
    size?: 'xs' | 'sm' | 'md' | 'lg';
    icon?: React.ReactNode;
    iconRight?: React.ReactNode;
    block?: boolean;
    round?: boolean;
  }
> = ({ variant = 'outline', size = 'md', icon, iconRight, block, round, className, children, ...rest }) => (
  <button
    className={cn(
      'btn',
      `btn-${variant}`,
      size !== 'md' && `btn-${size}`,
      block && 'btn-block',
      round && 'btn-icon',
      className,
    )}
    {...rest}
  >
    {icon}
    {children}
    {iconRight}
  </button>
);

/* ---------------- Chips / badges ---------------- */
export const Chip: React.FC<
  React.HTMLAttributes<HTMLSpanElement> & { tone?: string; size?: 'sm' | 'md' | 'lg'; dot?: boolean }
> = ({ tone, size = 'md', dot, className, children, ...rest }) => (
  <span className={cn('chip', tone, size !== 'md' && size, dot && 'dot', className)} {...rest}>
    {children}
  </span>
);

export const StatusBadge: React.FC<{ status: string; label?: string }> = ({ status, label }) => {
  const MAP: Record<string, string> = {
    published: 'Publicado',
    draft: 'Rascunho',
    done: 'Realizado',
    cancelled: 'Cancelado',
    active: 'Ativo',
    pending: 'Aguardando',
    inactive: 'Inativo',
    assigned: 'Escalado',
    confirmed: 'Confirmado',
    checked_in: 'Presente',
    absent: 'Ausente',
    open: 'Vaga aberta',
    accepted: 'Aceita',
    approved: 'Aprovada',
    declined: 'Recusada',
    filled: 'Preenchida',
  };
  return <span className={cn('badge-status', status)}>{label || MAP[status] || status}</span>;
};

/* ---------------- Cards ---------------- */
export const Card: React.FC<React.HTMLAttributes<HTMLDivElement> & { pad?: boolean; hover?: boolean }> = ({
  pad,
  hover,
  className,
  children,
  ...rest
}) => (
  <div className={cn('card', pad && 'pad', hover && 'card-hover', className)} {...rest}>
    {children}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'lilac' | 'mint' | 'peach' | 'sky' | 'gold' | 'rose' | 'teal';
  trend?: { value: string; up?: boolean };
  hint?: string;
  onClick?: () => void;
}> = ({ label, value, icon, tone = 'lilac', trend, hint, onClick }) => (
  <div
    className={cn('stat', onClick && 'card-hover')}
    style={{ cursor: onClick ? 'pointer' : undefined }}
    onClick={onClick}
  >
    {icon && (
      <div className="stat-icon" style={{ background: `var(--${tone})`, color: `var(--${tone}-ink)` }}>
        {icon}
      </div>
    )}
    <div className="stat-value">{value}</div>
    <div className="stat-label">{label}</div>
    {trend && (
      <div className={cn('stat-trend', trend.up ? 'up' : 'down')}>
        {trend.up ? '▲' : '▼'} {trend.value}
      </div>
    )}
    {hint && <div className="tiny mt-8" style={{ fontWeight: 500 }}>{hint}</div>}
  </div>
);

/* ---------------- Modal / Drawer ---------------- */
export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}> = ({ open, onClose, title, subtitle, children, footer, wide }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cn('modal', wide && 'wide')} role="dialog" aria-modal="true">
        {title && (
          <div className="modal-head">
            <div>
              <h3 className="h2">{title}</h3>
              {subtitle && <p className="sub mt-4">{subtitle}</p>}
            </div>
            <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Fechar">
              <X size={18} />
            </button>
          </div>
        )}
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
};

export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, subtitle, children, footer }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="overlay drawer-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="drawer" role="dialog" aria-modal="true">
        <div className="modal-head" style={{ borderBottom: '1px solid var(--line)' }}>
          <div>
            <h3 className="h2">{title}</h3>
            {subtitle && <p className="sub mt-4">{subtitle}</p>}
          </div>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <div style={{ padding: '18px 24px', flex: 1 }}>{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
};

/* ---------------- Formulário ---------------- */
export const Field: React.FC<{ label?: string; hint?: string; error?: string; children: React.ReactNode; required?: boolean }> = ({
  label,
  hint,
  error,
  required,
  children,
}) => (
  <div className="field">
    {label && (
      <label>
        {label}
        {required && <span style={{ color: 'var(--danger)' }}> *</span>}
      </label>
    )}
    {children}
    {hint && !error && <span className="tiny" style={{ fontWeight: 500 }}>{hint}</span>}
    {error && <span className="tiny" style={{ color: 'var(--danger)' }}>{error}</span>}
  </div>
);

export const Checkbox: React.FC<{
  checked: boolean;
  onChange: (v: boolean) => void;
  label: React.ReactNode;
}> = ({ checked, onChange, label }) => (
  <label className="check">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span>{label}</span>
  </label>
);

export const Switch: React.FC<{ on: boolean; onChange: (v: boolean) => void; label?: string }> = ({ on, onChange, label }) => (
  <div className="row between" style={{ width: '100%' }}>
    {label && <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-2)' }}>{label}</span>}
    <button
      type="button"
      className={cn('switch', on && 'on')}
      onClick={() => onChange(!on)}
      aria-pressed={on}
      aria-label={label || 'Alternar'}
    />
  </div>
);

/* ---------------- Tabs / Segmented ---------------- */
export const Tabs: React.FC<{
  tabs: { id: string; label: string; icon?: React.ReactNode; count?: number }[];
  active: string;
  onChange: (id: string) => void;
}> = ({ tabs, active, onChange }) => (
  <div className="tabs" role="tablist">
    {tabs.map((t) => (
      <button
        key={t.id}
        role="tab"
        aria-selected={active === t.id}
        className={cn('tab', active === t.id && 'active')}
        onClick={() => onChange(t.id)}
      >
        {t.icon}
        {t.label}
        {typeof t.count === 'number' && <span className="chip sm">{t.count}</span>}
      </button>
    ))}
  </div>
);

export const Segmented: React.FC<{ options: { id: string; label: string }[]; value: string; onChange: (id: string) => void }> = ({
  options,
  value,
  onChange,
}) => (
  <div className="segmented">
    {options.map((o) => (
      <button key={o.id} className={cn(value === o.id && 'active')} onClick={() => onChange(o.id)} type="button">
        {o.label}
      </button>
    ))}
  </div>
);

/* ---------------- Diversos ---------------- */
export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="empty">
    {icon && <div className="empty-icon">{icon}</div>}
    <strong style={{ color: 'var(--ink)', fontSize: 15 }}>{title}</strong>
    {description && <span style={{ maxWidth: 380, fontSize: 13 }}>{description}</span>}
    {action && <div className="mt-8">{action}</div>}
  </div>
);

export const ProgressBar: React.FC<{ value: number; tone?: 'default' | 'mint' | 'accent' | 'rose'; height?: number }> = ({
  value,
  tone = 'default',
  height,
}) => (
  <div className={cn('progress', tone)} style={{ height }}>
    <span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
  </div>
);

export const SectionTitle: React.FC<{ title: string; sub?: string; action?: React.ReactNode }> = ({ title, sub, action }) => (
  <div className="section-title">
    <div>
      <h3>{title}</h3>
      {sub && <p className="sub" style={{ fontSize: 12.5 }}>{sub}</p>}
    </div>
    {action}
  </div>
);

export const PageHead: React.FC<{
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  eyebrow?: string;
}> = ({ title, subtitle, children, eyebrow }) => (
  <div className="page-head">
    <div>
      {eyebrow && <div className="eyebrow mb-8">{eyebrow}</div>}
      <h1>{title}</h1>
      {subtitle && <p className="sub">{subtitle}</p>}
    </div>
    {children && <div className="row wrap gap-8">{children}</div>}
  </div>
);

export const LinkRow: React.FC<{
  icon?: React.ReactNode;
  title: string;
  meta?: React.ReactNode;
  right?: React.ReactNode;
  onClick?: () => void;
  done?: boolean;
}> = ({ icon, title, meta, right, onClick, done }) => (
  <div className="list-row click" onClick={onClick} role={onClick ? 'button' : undefined}>
    {icon}
    <div className="grow" style={{ minWidth: 0 }}>
      <div className="row gap-6">
        <span className="strong truncate" style={{ fontSize: 13.5, textDecoration: done ? 'line-through' : undefined, opacity: done ? 0.6 : 1 }}>
          {title}
        </span>
      </div>
      {meta && <div className="tiny mt-4" style={{ fontWeight: 500 }}>{meta}</div>}
    </div>
    {right}
  </div>
);

export const Divider: React.FC<{ label?: string }> = ({ label }) =>
  label ? (
    <div className="row gap-12" style={{ margin: '18px 0', color: 'var(--muted-2)' }}>
      <span style={{ height: 1, background: 'var(--line)', flex: 1 }} />
      <span className="tiny">{label}</span>
      <span style={{ height: 1, background: 'var(--line)', flex: 1 }} />
    </div>
  ) : (
    <div style={{ height: 1, background: 'var(--line)', margin: '16px 0' }} />
  );

export const CheckItem: React.FC<{ done: boolean; label: string }> = ({ done, label }) => (
  <div className="row gap-8" style={{ fontSize: 13 }}>
    <span
      style={{
        width: 18,
        height: 18,
        borderRadius: 6,
        background: done ? 'var(--success)' : 'var(--surface-3)',
        display: 'grid',
        placeItems: 'center',
        color: '#fff',
        flex: 'none',
      }}
    >
      {done && <Check size={12} strokeWidth={3} />}
    </span>
    <span style={{ color: done ? 'var(--muted)' : 'var(--ink-2)' }}>{label}</span>
  </div>
);

export const ArrowLink: React.FC<{ children: React.ReactNode; onClick?: () => void }> = ({ children, onClick }) => (
  <button className="btn btn-ghost btn-sm" onClick={onClick} style={{ color: 'var(--primary)', fontWeight: 700 }}>
    {children} <ChevronRight size={15} />
  </button>
);

/* ---------------- Toasts ---------------- */
export const ToastHost: React.FC = () => {
  const { toasts } = useApp();
  return createPortal(
    <div className="toast-wrap" aria-live="polite">
      {toasts.map((t) => (
        <div className="toast" key={t.id}>
          <Check size={16} />
          {t.message}
        </div>
      ))}
    </div>,
    document.body,
  );
};
