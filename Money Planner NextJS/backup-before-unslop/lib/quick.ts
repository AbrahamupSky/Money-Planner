import type { State, Tx } from './types';
import { addDays, iso, r2, today } from './dates';

const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Turns a plain sentence into a payment: "coffee 4.50", "lunch $12 yesterday",
 * "+250 refund" (income). Picks the budget whose name or keywords appear in the text.
 */
export function parseQuick(s: State, text: string): Omit<Tx, 'id'> | null {
  let t = ` ${text.trim()} `, kind: 'spend' | 'income' = 'spend', date = today();
  if (/^\s*\+/.test(t)) { kind = 'income'; t = t.replace('+', ' '); }
  if (/\byesterday\b/i.test(t)) { date = addDays(date, -1); t = t.replace(/\byesterday\b/i, ' '); }
  t = t.replace(/\btoday\b/i, ' ');

  const all = [...t.matchAll(/[$€£¥₹]?\s?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s?[$€£¥₹]?/g)];
  if (!all.length) return null;
  const m = all.find(x => /[$€£¥₹]/.test(x[0])) || all[all.length - 1];
  const raw = m[1];
  const amount = parseFloat(
    raw.includes('.') ? raw.replace(/,/g, '') : /,\d{1,2}$/.test(raw) ? raw.replace(',', '.') : raw.replace(/,/g, ''),
  );
  if (!(amount > 0)) return null;

  let desc = (t.slice(0, m.index) + ' ' + t.slice((m.index ?? 0) + m[0].length))
    .replace(/\s+/g, ' ').trim()
    .replace(/^(spent|paid|bought|got)\s+/i, '')
    .replace(/^(for|on|at)\s+/i, '')
    .replace(/\s+(on|for|at)$/i, '')
    .trim();
  desc = desc ? desc[0].toUpperCase() + desc.slice(1) : kind === 'income' ? 'Income' : 'Payment';

  const low = desc.toLowerCase();
  const has = (w: string) => new RegExp(`\\b${escRe(w.toLowerCase())}`).test(low);
  const budget = s.budgets.find(b => has(b.name))
    || s.budgets.find(b => b.keywords.some(k => k && has(k)))
    || s.budgets.find(b => /else|other|misc/i.test(b.name));

  return { kind, amount: r2(amount), date: iso(date), desc, budget: kind === 'spend' ? budget?.id : undefined };
}
