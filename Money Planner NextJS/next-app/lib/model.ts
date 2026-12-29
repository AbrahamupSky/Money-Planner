import type { Debt, Goal, State, Tx } from './types';
import { addDays, clampDate, diffDays, iso, parseISO, pct, r2, sum, today, uid } from './dates';

export const COLORS = ['#2f9e7e', '#9cc94a', '#f2b134', '#ff6f59', '#3d8f9e', '#b08a4a', '#c9785b', '#7a8b86'];
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'JPY', 'INR', 'SGD', 'HKD', 'MXN', 'BRL', 'ARS', 'CLP', 'COP', 'PEN', 'ZAR', 'NGN', 'KES', 'SEK', 'NOK', 'DKK', 'PLN', 'AED', 'PHP'];

export function emptyState(): State {
  const t = today();
  return {
    v: 1,
    settings: { currency: 'USD', payFreq: 'monthly', payDay: t.getDate(), payEvery: 14, payAnchor: iso(t), payAmount: 0, opening: 0, lastPay: iso(t), setup: false },
    budgets: [], bills: [], debts: [], goals: [], tx: [],
    challenge: { picked: {} },
  };
}

/* ---------- pay schedule ---------- */
export function lastPayday(s: State, t = today()) {
  const st = s.settings;
  if (st.payFreq === 'monthly') {
    let d = clampDate(t.getFullYear(), t.getMonth(), st.payDay);
    if (d > t) d = clampDate(t.getFullYear(), t.getMonth() - 1, st.payDay);
    return d;
  }
  const a = parseISO(st.payAnchor), n = Math.max(1, st.payEvery);
  return addDays(a, Math.floor(diffDays(a, t) / n) * n);
}
export function nextPayday(s: State, t = today()) {
  const st = s.settings;
  if (st.payFreq === 'monthly') {
    let d = clampDate(t.getFullYear(), t.getMonth(), st.payDay);
    if (d <= t) d = clampDate(t.getFullYear(), t.getMonth() + 1, st.payDay);
    return d;
  }
  return addDays(lastPayday(s, t), Math.max(1, st.payEvery));
}
export const isPayday = (s: State, d: Date) => lastPayday(s, d).getTime() === d.getTime();
/** Paydays in (from, to]. */
export function paydaysBetween(s: State, from: Date, to: Date) {
  const out: Date[] = [];
  let d = nextPayday(s, from);
  while (d <= to && out.length < 500) { out.push(d); d = nextPayday(s, d); }
  return out;
}
export const perMonth = (s: State) => (s.settings.payFreq === 'monthly' ? 1 : 30.44 / Math.max(1, s.settings.payEvery));
export const payWord = (s: State) => (s.settings.payFreq === 'monthly' ? 'month' : `${s.settings.payEvery} days`);

/* ---------- balances ---------- */
export const effect = (t: Tx) => (t.kind === 'income' ? t.amount : -t.amount);
export const balance = (s: State) => r2(s.settings.opening + sum(s.tx, effect));

/* ---------- bills and debt payments ---------- */
export interface Schedule { dueDay: number; freq?: 'monthly' | 'days'; every?: number; anchor?: string }
export interface Item extends Schedule { id: string; kind: 'bill' | 'debt'; name: string; amount: number }
export interface Due extends Item { date: Date; paid: boolean }

export const debtDue = (d: Debt) => r2(Math.min(d.payment, d.balance * (1 + d.apr / 1200)));
export function scheduled(s: State): Item[] {
  return [
    ...s.bills.map(b => ({ id: b.id, kind: 'bill' as const, name: b.name, amount: b.amount, dueDay: b.dueDay, freq: b.freq, every: b.every, anchor: b.anchor })),
    ...s.debts.filter(d => d.balance > 0 && d.payment > 0).map(d => ({ id: d.id, kind: 'debt' as const, name: d.name, amount: debtDue(d), dueDay: d.dueDay })),
  ];
}
/** Due dates in [from, to]. */
export function occurrences(item: Schedule, from: Date, to: Date) {
  const out: Date[] = [];
  if (item.freq === 'days' && item.every && item.anchor) {
    // The anchor is the first due date the person gave: nothing is due before it.
    const a = parseISO(item.anchor), n = Math.max(1, item.every);
    const first = from > a ? addDays(a, Math.ceil(diffDays(a, from) / n) * n) : a;
    for (let d = first; d <= to && out.length < 500; d = addDays(d, n)) out.push(d);
    return out;
  }
  for (let i = 0; i < 60; i++) {
    const d = clampDate(from.getFullYear(), from.getMonth() + i, item.dueDay);
    if (d > to) break;
    if (d >= from) out.push(d);
  }
  return out;
}
export const paidTx = (s: State, id: string, due: string) => s.tx.find(t => t.kind === 'bill' && t.ref === id && t.due === due);
export function dueThisPeriod(s: State): Due[] {
  const from = lastPayday(s), to = addDays(nextPayday(s), -1), list: Due[] = [];
  for (const it of scheduled(s)) for (const d of occurrences(it, from, to)) list.push({ ...it, date: d, paid: !!paidTx(s, it.id, iso(d)) });
  return list.sort((a, b) => a.date.getTime() - b.date.getTime() || a.name.localeCompare(b.name));
}
/** What a schedule costs in an average month. */
export const monthlyAmount = (x: Schedule & { amount: number }) =>
  x.freq === 'days' && x.every ? (x.amount * 30.44) / Math.max(1, x.every) : x.amount;
export const scheduleLabel = (x: Schedule) =>
  x.freq === 'days' && x.every ? `Every ${x.every === 1 ? 'day' : `${x.every} days`}` : `Day ${x.dueDay} of the month`;
export const nextDue = (s: State, item: Item) => occurrences(item, today(), addDays(today(), 400)).find(d => !paidTx(s, item.id, iso(d)));

/** Ticks or unticks a bill/debt payment on a draft state. Returns the item name when it was marked paid. */
export function togglePaid(d: State, id: string, due: string): string | null {
  const ex = paidTx(d, id, due);
  if (ex) {
    d.tx = d.tx.filter(t => t !== ex);
    const debt = d.debts.find(x => x.id === id);
    if (debt) debt.balance = r2(debt.balance + (ex.principal || 0));
    return null;
  }
  const it = scheduled(d).find(x => x.id === id);
  if (!it) return null;
  let principal = 0;
  const debt = d.debts.find(x => x.id === id);
  if (debt) {
    principal = Math.max(0, Math.min(debt.balance, r2(it.amount - (debt.balance * debt.apr) / 1200)));
    debt.balance = r2(debt.balance - principal);
  }
  d.tx.push({ id: uid(), kind: 'bill', ref: id, due, date: iso(today()), desc: it.name, amount: it.amount, principal });
  return it.name;
}

/* ---------- goals ---------- */
export const goalSaved = (s: State, g: Goal) => r2(g.start + sum(s.tx.filter(t => t.kind === 'save' && t.ref === g.id), t => t.amount));
export const setAsideNow = (s: State, g: Goal) => s.tx.some(t => t.kind === 'save' && t.ref === g.id && t.period === iso(lastPayday(s)));
export const goalsPending = (s: State) => s.goals
  .filter(g => goalSaved(s, g) < g.target && !setAsideNow(s, g) && g.perPay > 0)
  .map(g => ({ g, amt: r2(Math.min(g.perPay, g.target - goalSaved(s, g))) }));
export function setAside(d: State, goalId: string) {
  const g = d.goals.find(x => x.id === goalId);
  if (!g) return;
  const amt = r2(Math.min(g.perPay, g.target - goalSaved(d, g)));
  if (amt > 0) d.tx.push({ id: uid(), kind: 'save', ref: g.id, period: iso(lastPayday(d)), date: iso(today()), desc: g.name, amount: amt });
}
export function goalForecast(s: State, g: Goal, extra = 0): { done?: true; never?: true; date?: Date } {
  const remaining = g.target - goalSaved(s, g);
  if (remaining <= 0) return { done: true };
  const per = g.perPay + extra;
  if (per <= 0) return { never: true };
  const n = Math.ceil(remaining / per);
  if (n > 600) return { never: true };
  let d = setAsideNow(s, g) ? nextPayday(s) : today();
  for (let i = 1; i < n; i++) d = nextPayday(s, d);
  return { date: d };
}

/* ---------- spending ---------- */
export function spentBetween(s: State, from: Date, to: Date, budget?: string) {
  const a = iso(from), b = iso(to);
  return sum(s.tx.filter(t => t.kind === 'spend' && t.date >= a && t.date <= b && (budget === undefined || t.budget === budget)), t => t.amount);
}
/** Average daily spending over up to 60 days before this pay period; null until there is a week of history. */
export function usualDaily(s: State): number | null {
  const start = lastPayday(s);
  const first = s.tx.reduce((m, t) => (t.kind === 'spend' && t.date < m ? t.date : m), '9999-99-99');
  if (first === '9999-99-99') return null;
  const from = new Date(Math.max(addDays(start, -60).getTime(), parseISO(first).getTime()));
  const days = diffDays(from, start);
  if (days < 7) return null;
  return spentBetween(s, from, addDays(start, -1)) / days;
}
export function spendCompare(s: State) {
  const t = today(), start = lastPayday(s), days = diffDays(start, t) + 1;
  const spent = spentBetween(s, start, t), avg = spent / days, usual = usualDaily(s);
  return { spent, days, avg, usual, diff: usual ? ((avg - usual) / usual) * 100 : null };
}

/* ---------- safe to spend + projection ---------- */
export function safeToSpend(s: State) {
  const t = today(), np = nextPayday(s), bal = balance(s), items = dueThisPeriod(s), unpaid = items.filter(x => !x.paid);
  const bills = sum(unpaid.filter(x => x.kind === 'bill'), x => x.amount);
  const debts = sum(unpaid.filter(x => x.kind === 'debt'), x => x.amount);
  const goals = goalsPending(s), goalsTotal = sum(goals, x => x.amt);
  const safe = r2(bal - bills - debts - goalsTotal), days = Math.max(1, diffDays(t, np));
  return { np, bal, items, unpaid, bills, debts, goals, goalsTotal, safe, days, perDay: safe / days };
}

export interface Point { d: Date; bal: number; pay: boolean }
export function projection(s: State, days = 60): Point[] {
  const t = today(), st = safeToSpend(s), c = spendCompare(s);
  const daily = c.usual ?? (c.spent ? c.avg : 0), pay = s.settings.payAmount;
  const left: Record<string, number> = {};
  for (const g of s.goals) left[g.id] = Math.max(0, g.target - goalSaved(s, g));
  for (const x of st.goals) left[x.g.id] -= x.amt;
  let bal = st.bal - sum(st.unpaid.filter(x => x.date <= t), x => x.amount) - st.goalsTotal;
  const due: Record<string, number> = {};
  for (const it of scheduled(s)) for (const d of occurrences(it, addDays(t, 1), addDays(t, days))) {
    if (!paidTx(s, it.id, iso(d))) due[iso(d)] = (due[iso(d)] || 0) + it.amount;
  }
  const pts: Point[] = [{ d: t, bal, pay: false }];
  for (let i = 1; i <= days; i++) {
    const d = addDays(t, i), p = s.settings.setup && isPayday(s, d);
    if (p) {
      bal += pay;
      for (const g of s.goals) { const a = Math.min(g.perPay, left[g.id]); bal -= a; left[g.id] -= a; }
    }
    bal -= due[iso(d)] || 0;
    bal -= daily;
    pts.push({ d, bal, pay: p });
  }
  return pts;
}

/* ---------- debts ---------- */
export type Strategy = 'avalanche' | 'snowball';
export function simulateDebts(s: State, extra = 0, strategy: Strategy = 'avalanche') {
  const ds = s.debts.filter(d => d.balance > 0).map(d => ({ id: d.id, bal: d.balance, apr: d.apr, min: d.payment, off: null as number | null }));
  let month = 0, interest = 0;
  while (ds.some(d => d.bal > 0.005) && month < 600) {
    month++;
    let pool = extra + sum(ds.filter(d => d.off !== null), d => d.min);
    for (const d of ds) if (d.bal > 0) { const i = (d.bal * d.apr) / 1200; d.bal += i; interest += i; }
    for (const d of ds) if (d.bal > 0) d.bal -= Math.min(d.min, d.bal);
    const order = ds.filter(d => d.bal > 0.005).sort(strategy === 'avalanche' ? (a, b) => b.apr - a.apr : (a, b) => a.bal - b.bal);
    for (const d of order) { const p = Math.min(pool, d.bal); d.bal -= p; pool -= p; }
    for (const d of ds) if (d.bal <= 0.005 && d.off === null) { d.bal = 0; d.off = month; }
  }
  return {
    months: month, interest,
    stuck: ds.some(d => d.bal > 0.005),
    payoff: Object.fromEntries(ds.map(d => [d.id, d.off])) as Record<string, number | null>,
  };
}

/* ---------- budgets ---------- */
export function allocation(s: State) {
  const pm = perMonth(s);
  const rows: [string, number, string][] = [
    ['Bills', sum(s.bills, monthlyAmount) / pm, '#e6f5c8'],
    ['Debt payments', sum(s.debts.filter(d => d.balance > 0), d => d.payment) / pm, '#ff6f59'],
    ['Goals', sum(s.goals.filter(g => goalSaved(s, g) < g.target), g => g.perPay), '#3d8f9e'],
    ...s.budgets.map(b => [b.name, b.amount, b.color] as [string, number, string]),
  ];
  const used = sum(rows, r => r[1]);
  return { rows: rows.filter(r => r[1] > 0), used, free: s.settings.payAmount - used };
}

/* ---------- reports ---------- */
export function monthTotals(s: State, n = 6) {
  const t = today(), out = [];
  for (let i = n - 1; i >= 0; i--) {
    const m = new Date(t.getFullYear(), t.getMonth() - i, 1), k = iso(m).slice(0, 7), tx = s.tx.filter(x => x.date.startsWith(k));
    out.push({
      m,
      income: sum(tx.filter(x => x.kind === 'income'), x => x.amount),
      spent: sum(tx.filter(x => x.kind === 'spend' || x.kind === 'bill'), x => x.amount),
      saved: sum(tx.filter(x => x.kind === 'save'), x => x.amount),
    });
  }
  return out;
}
export function toCSV(s: State) {
  const cell = (v: unknown) => {
    let x = String(v ?? '');
    if (/^[=+@\t\r]/.test(x) || (/^-/.test(x) && isNaN(Number(x)))) x = "'" + x;
    return /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
  };
  const cat = (t: Tx) => t.kind === 'spend'
    ? s.budgets.find(b => b.id === t.budget)?.name || 'Uncategorised'
    : ({ bill: 'Bills and debts', save: 'Goals', income: 'Income' } as const)[t.kind];
  const rows = [...s.tx].sort((a, b) => a.date.localeCompare(b.date)).map(t => [t.date, t.desc, t.kind, cat(t), r2(effect(t)).toFixed(2)]);
  return [['Date', 'Description', 'Type', 'Category', 'Amount'], ...rows].map(r => r.map(cell).join(',')).join('\n');
}

/** Adds pay for every payday since the last visit. Mutates a draft. */
export function applyPaydays(d: State) {
  const st = d.settings, t = today(), from = parseISO(st.lastPay);
  if (!st.setup || t <= from) return false;
  for (const p of paydaysBetween(d, from, t)) {
    if (st.payAmount > 0) d.tx.push({ id: uid(), kind: 'income', date: iso(p), desc: 'Pay', amount: st.payAmount });
  }
  st.lastPay = iso(t);
  return true;
}

export { pct };
