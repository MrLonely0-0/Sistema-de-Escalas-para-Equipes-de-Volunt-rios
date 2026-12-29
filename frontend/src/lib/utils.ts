/* Utilitários gerais */

export const uid = (prefix = 'id') =>
  `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;

export const cn = (...parts: (string | false | null | undefined)[]) =>
  parts.filter(Boolean).join(' ');

export const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** Datas são tratadas como strings YYYY-MM-DD para evitar fuso horário. */
export const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const parseISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

export const todayISO = () => toISO(new Date());

export const addDays = (iso: string, days: number) => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
};

export const monthKey = (d: Date | string) => {
  if (typeof d === 'string') return d.slice(0, 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const monthLabel = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};

export const monthLabelShort = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS_SHORT[m - 1]}/${String(y).slice(2)}`;
};

export const shiftMonth = (key: string, delta: number) => {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
};

export const daysInMonth = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};

export const monthDays = (key: string) => {
  const n = daysInMonth(key);
  return Array.from({ length: n }, (_, i) => `${key}-${String(i + 1).padStart(2, '0')}`);
};

export const weekdayOf = (iso: string) => parseISO(iso).getDay();

export const formatDate = (iso: string, opts?: { weekday?: boolean; year?: boolean }) => {
  if (!iso) return '—';
  const d = parseISO(iso);
  const wd = opts?.weekday ? `${WEEKDAYS[d.getDay()]}, ` : '';
  const year = opts?.year === false ? '' : ` de ${d.getFullYear()}`;
  return `${wd}${d.getDate()} de ${MONTHS[d.getMonth()]}${year}`;
};

export const formatDateShort = (iso: string) => {
  if (!iso) return '—';
  const d = parseISO(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const formatDateLong = (iso: string) => {
  if (!iso) return '—';
  const d = parseISO(iso);
  return `${WEEKDAYS_SHORT[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${MONTHS_SHORT[d.getMonth()]}`;
};

export const formatTime = (t: string) => (t ? t.slice(0, 5) : '');
export const formatRange = (start: string, end: string) => `${formatTime(start)} – ${formatTime(end)}`;

export const timeToMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
};

export const minutesToTime = (min: number) => {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

export const relativeTime = (isoDateTime: string) => {
  const then = new Date(isoDateTime).getTime();
  const diff = Date.now() - then;
  const min = Math.round(diff / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `${min} min atrás`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h atrás`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} d atrás`;
  return formatDateShort(isoDateTime.slice(0, 10));
};

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

const AVATAR_COLORS = [
  '#0A4E50',
  '#349194',
  '#51181E',
  '#2F6E68',
  '#7A6634',
  '#1F5F4E',
  '#6C2027',
  '#4F8C88',
  '#183D33',
  '#6B4A3A',
  '#2A6F74',
  '#8A7550',
  '#3D5C5A',
  '#5A3040',
];

export const colorFor = (seed: string) => {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) % 99991;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
};

export const ageOf = (birthDate: string) => {
  const b = parseISO(birthDate);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const before =
    now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate());
  if (before) age--;
  return age;
};

export const daysUntilBirthday = (birthDate: string) => {
  const b = parseISO(birthDate);
  const now = new Date();
  const next = new Date(now.getFullYear(), b.getMonth(), b.getDate());
  if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
    next.setFullYear(now.getFullYear() + 1);
  }
  return Math.round((next.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
};

export const isBirthdayToday = (birthDate: string) => {
  if (!birthDate) return false;
  const b = parseISO(birthDate);
  const now = new Date();
  return b.getDate() === now.getDate() && b.getMonth() === now.getMonth();
};

export const periodOf = (time: string): 'morning' | 'afternoon' | 'evening' => {
  const h = Number(time.slice(0, 2));
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
};

export const PERIOD_LABEL: Record<string, string> = {
  morning: 'Manhã',
  afternoon: 'Tarde',
  evening: 'Noite',
};

export const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const downloadFile = (filename: string, content: string, type = 'text/csv;charset=utf-8;') => {
  // BOM só no CSV (Excel reconhece acentos); JSON precisa ficar limpo
  const bom = type.includes('csv') ? '\ufeff' : '';
  const blob = new Blob([bom + content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 500);
};

export const toCSV = (rows: (string | number)[][]) =>
  rows
    .map((row) =>
      row
        .map((cell) => {
          const v = String(cell ?? '');
          return /[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
        })
        .join(';'),
    )
    .join('\n');

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export const percent = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);

export const formatPhone = (raw: string) => {
  const digits = raw.replace(/\D/g, '').padEnd(11, ' ');
  if (digits.length < 11) return raw;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`.trim();
};
