import React from 'react';

/* Série de linha com área suave */
export const TrendChart: React.FC<{
  data: number[];
  labels?: string[];
  height?: number;
  color?: string;
  showGrid?: boolean;
}> = ({ data, labels, height = 130, color = '#0A4E50', showGrid }) => {
  const w = 100;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = data.length === 1 ? w / 2 : (i / (data.length - 1)) * w;
    const y = 100 - ((v - min) / range) * 78 - 11;
    return [x, y] as const;
  });

  const path = pts
    .map(([x, y], i) => {
      if (i === 0) return `M ${x} ${y}`;
      const [px, py] = pts[i - 1];
      const cx = (px + x) / 2;
      return `C ${cx} ${py}, ${cx} ${y}, ${x} ${y}`;
    })
    .join(' ');
  const area = `${path} L ${w} 100 L 0 100 Z`;

  return (
    <div style={{ width: '100%' }}>
      <svg viewBox={`0 0 ${w} 100`} preserveAspectRatio="none" style={{ width: '100%', height }} role="img" aria-label="Gráfico de tendência">
        <defs>
          <linearGradient id={`grad-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.26" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {showGrid &&
          [25, 50, 75].map((y) => (
            <line key={y} x1="0" y1={y} x2={w} y2={y} stroke="#ECEAF4" strokeWidth="0.6" strokeDasharray="2 2" />
          ))}
        <path d={area} fill={`url(#grad-${color.replace('#', '')})`} />
        <path d={path} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {pts.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.6" fill="var(--surface)" stroke={color} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {labels && (
        <div className="row between" style={{ marginTop: 6 }}>
          {labels.map((l) => (
            <span key={l} className="tiny" style={{ fontWeight: 500 }}>
              {l}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

/* Barras verticais */
export const BarChart: React.FC<{
  data: { label: string; value: number; highlight?: boolean }[];
  height?: number;
  color?: string;
  suffix?: string;
}> = ({ data, height = 150, color = '#0A4E50', suffix }) => {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="row gap-8" style={{ alignItems: 'flex-end', height, paddingTop: 8 }}>
      {data.map((d) => (
        <div key={d.label} className="col" style={{ flex: 1, alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
          <span className="tiny" style={{ fontWeight: 700, color: 'var(--ink-2)' }}>
            {d.value}
            {suffix}
          </span>
          <div
            style={{
              width: '100%',
              maxWidth: 34,
              height: `${Math.max(3, (d.value / max) * 100)}%`,
              borderRadius: 8,
              background: d.highlight ? 'var(--accent)' : color,
              opacity: d.highlight ? 1 : 0.85,
              transition: 'height .4s var(--ease)',
            }}
          />
          <span className="tiny" style={{ fontWeight: 500, fontSize: 10.5 }}>
            {d.label}
          </span>
        </div>
      ))}
    </div>
  );
};

/* Donut */
export const Donut: React.FC<{
  segments: { value: number; color: string; label?: string }[];
  size?: number;
  thickness?: number;
  center?: React.ReactNode;
}> = ({ segments, size = 128, thickness = 13, center }) => {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F2F0FA" strokeWidth={thickness} />
        {segments.map((s, i) => {
          const len = (s.value / total) * c;
          const el = (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={thickness}
              strokeDasharray={`${Math.max(0, len - 2)} ${c - Math.max(0, len - 2)}`}
              strokeDashoffset={-offset}
              strokeLinecap="round"
            />
          );
          offset += len;
          return el;
        })}
      </svg>
      {center && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            textAlign: 'center',
          }}
        >
          {center}
        </div>
      )}
    </div>
  );
};

/* Ranking horizontal */
export const RankBars: React.FC<{
  items: { label: string; value: number; color?: string; note?: string }[];
  suffix?: string;
}> = ({ items, suffix }) => {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <div className="col gap-12">
      {items.map((it) => (
        <div key={it.label}>
          <div className="row between" style={{ marginBottom: 5 }}>
            <span style={{ fontSize: 12.5, fontWeight: 650 }}>{it.label}</span>
            <span className="tiny strong" style={{ color: 'var(--ink-2)' }}>
              {it.value}
              {suffix}
              {it.note && <span className="muted" style={{ fontWeight: 500 }}> · {it.note}</span>}
            </span>
          </div>
          <div className="progress" style={{ height: 6 }}>
            <span style={{ width: `${(it.value / max) * 100}%`, background: it.color || 'var(--primary)' }} />
          </div>
        </div>
      ))}
    </div>
  );
};

/* Mini indicador de humor (1-5) */
export const MoodDots: React.FC<{ score: number; size?: number }> = ({ score, size = 8 }) => (
  <div className="row gap-4" style={{ alignItems: 'center' }}>
    {[1, 2, 3, 4, 5].map((n) => (
      <span
        key={n}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          background:
            n <= score
              ? score >= 4
                ? 'var(--success)'
                : score === 3
                  ? 'var(--warning)'
                  : 'var(--danger)'
              : 'var(--surface-3)',
          opacity: n <= score ? 1 : 0.9,
        }}
      />
    ))}
  </div>
);
