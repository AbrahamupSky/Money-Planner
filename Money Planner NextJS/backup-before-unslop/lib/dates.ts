export const sod = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** A date in month m (may overflow), with the day clamped to that month's length. */
export const clampDate = (y: number, m: number, day: number) =>
  new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()));
export const addMonths = (d: Date, n: number) => clampDate(d.getFullYear(), d.getMonth() + n, d.getDate());
export const diffDays = (a: Date, b: Date) => Math.round((sod(b).getTime() - sod(a).getTime()) / 864e5);
export const today = () => sod(new Date());

export const sum = <T,>(arr: T[], f: (x: T) => number) => arr.reduce((a, x) => a + (f(x) || 0), 0);
export const r2 = (n: number) => Math.round(n * 100) / 100;
export const pct = (a: number, b: number) => (b > 0 ? Math.max(0, Math.min(100, (a / b) * 100)) : 0);
export const uid = () => Math.random().toString(36).slice(2, 10);
