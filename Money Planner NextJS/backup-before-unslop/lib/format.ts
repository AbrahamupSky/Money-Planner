import { diffDays, today } from './dates';

export type Money = (n: number, whole?: boolean) => string;

export function moneyFormatter(currency: string): Money {
  const make = (whole: boolean) => {
    try {
      return new Intl.NumberFormat(undefined, whole
        ? { style: 'currency', currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }
        : { style: 'currency', currency });
    } catch {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' });
    }
  };
  const exact = make(false), round = make(true);
  return (n, whole) => (whole ? round : exact).format(Math.abs(n) < 0.005 ? 0 : n);
}

const near = (d: Date) => Math.abs(diffDays(today(), d)) < 300;
export const fDate = (d: Date) =>
  d.toLocaleDateString(undefined, near(d) ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
export const fDay = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
export const fMonth = (d: Date) => d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
export const fMon = (d: Date) => d.toLocaleDateString(undefined, { month: 'short' });
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export function span(months: number) {
  if (months < 12) return plural(months, 'month');
  const y = Math.floor(months / 12), m = months % 12;
  return plural(y, 'year') + (m ? ' ' + plural(m, 'month') : '');
}
