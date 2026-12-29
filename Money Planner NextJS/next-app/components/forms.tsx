'use client';

import { useStore } from '@/lib/store';
import { COLORS, goalSaved, nextDue } from '@/lib/model';
import { iso, r2, today, uid } from '@/lib/dates';
import type { Bill, Budget, Debt, Goal, State } from '@/lib/types';
import { useUI } from './ui';

const day = (n: number) => Math.min(31, Math.max(1, Math.round(n || 1)));

/** Dialogs to add, edit and delete everything the planner holds. */
export function useForms() {
  const { state, update, money } = useStore();
  const ui = useUI();

  const confirmDelete = (name: string, recipe: (d: State) => void) => ui.openForm({
    title: `Delete ${name}?`, text: 'This cannot be undone.', submit: 'Delete',
    onSubmit: () => update(recipe),
  });
  const budgetOptions = (): [string, string][] => [['', 'Uncategorised'], ...state.budgets.map(b => [b.id, b.name] as [string, string])];

  return {
    budget(b?: Budget) {
      ui.openForm({
        title: b ? `Edit ${b.name}` : 'New budget',
        fields: [
          { name: 'name', label: 'Name', value: b?.name, placeholder: 'Groceries' },
          { name: 'amount', label: 'Amount each pay', type: 'number', value: b?.amount ?? '', min: 0 },
          { name: 'keywords', label: 'Words that belong here', value: b?.keywords.join(', ') ?? '', optional: true, placeholder: 'supermarket, milk, bread', hint: 'Quick add uses these to pick the budget.' },
          { name: 'color', label: 'Colour', type: 'color', value: b?.color || COLORS[state.budgets.length % COLORS.length] },
        ],
        onSubmit: v => {
          if (!v.name) return 'Give the budget a name.';
          const val = {
            name: String(v.name), amount: r2(Number(v.amount) || 0), color: String(v.color),
            keywords: String(v.keywords).split(',').map(s => s.trim().toLowerCase()).filter(Boolean),
          };
          update(d => {
            const ex = b && d.budgets.find(x => x.id === b.id);
            if (ex) Object.assign(ex, val); else d.budgets.push({ id: uid(), ...val });
          });
        },
        onDelete: b && (() => confirmDelete(b.name, d => { d.budgets = d.budgets.filter(x => x.id !== b.id); })),
      });
    },

    bill(b?: Bill) {
      ui.openForm({
        title: b ? `Edit ${b.name}` : 'New bill',
        fields: [
          { name: 'name', label: 'Name', value: b?.name, placeholder: 'Rent' },
          { name: 'amount', label: 'Amount each time', type: 'number', value: b?.amount ?? '', min: 0 },
          { name: 'freq', label: 'How often', type: 'select', value: b?.freq ?? 'monthly', options: [['monthly', 'Every month'], ['days', 'Every X days']] },
          { name: 'dueDay', label: 'Due on day of the month', type: 'number', value: b?.dueDay ?? 1, min: 1, max: 31, step: 1, showIf: { field: 'freq', value: 'monthly' } },
          { name: 'every', label: 'Every how many days', type: 'number', value: b?.every ?? 7, min: 1, max: 365, step: 1, placeholder: '7', hint: '7 is weekly, 14 is every two weeks.', showIf: { field: 'freq', value: 'days' } },
          { name: 'anchor', label: 'Next due date', type: 'date', value: b?.freq === 'days' && b ? iso(nextDue(state, { ...b, kind: 'bill' }) ?? today()) : iso(today()), showIf: { field: 'freq', value: 'days' } },
        ],
        onSubmit: v => {
          if (!v.name) return 'Give the bill a name.';
          const days = v.freq === 'days';
          if (days && !(Number(v.every) >= 1)) return 'Enter how many days between payments.';
          const val: Omit<Bill, 'id'> = days
            ? { name: String(v.name), amount: r2(Number(v.amount)), freq: 'days', every: Math.min(365, Math.round(Number(v.every))), anchor: String(v.anchor) || iso(today()), dueDay: b?.dueDay ?? 1 }
            : { name: String(v.name), amount: r2(Number(v.amount)), freq: 'monthly', dueDay: day(Number(v.dueDay)) };
          update(d => {
            const ex = b && d.bills.find(x => x.id === b.id);
            if (ex) { delete ex.every; delete ex.anchor; Object.assign(ex, val); } else d.bills.push({ id: uid(), ...val });
          });
        },
        onDelete: b && (() => confirmDelete(b.name, d => { d.bills = d.bills.filter(x => x.id !== b.id); })),
      });
    },

    goal(g?: Goal) {
      ui.openForm({
        title: g ? `Edit ${g.name}` : 'New goal',
        fields: [
          { name: 'name', label: 'Name', value: g?.name, placeholder: 'Emergency fund' },
          { name: 'target', label: 'Target', type: 'number', value: g?.target ?? '', min: 1 },
          { name: 'saved', label: 'Saved so far', type: 'number', value: g ? goalSaved(state, g) : 0, min: 0 },
          { name: 'perPay', label: 'Set aside each pay', type: 'number', value: g?.perPay ?? '', min: 0 },
          { name: 'color', label: 'Colour', type: 'color', value: g?.color || COLORS[(state.goals.length + 2) % COLORS.length] },
        ],
        onSubmit: v => {
          if (!v.name) return 'Give the goal a name.';
          if (!(Number(v.target) > 0)) return 'Enter a target.';
          const val = { name: String(v.name), target: r2(Number(v.target)), perPay: r2(Number(v.perPay) || 0), color: String(v.color) };
          update(d => {
            const ex = g && d.goals.find(x => x.id === g.id);
            if (ex) { ex.start = r2(ex.start + Number(v.saved) - goalSaved(d, ex)); Object.assign(ex, val); }
            else d.goals.push({ id: uid(), start: r2(Number(v.saved) || 0), ...val });
          });
        },
        onDelete: g && (() => confirmDelete(g.name, d => {
          d.goals = d.goals.filter(x => x.id !== g.id);
          d.tx = d.tx.filter(t => !(t.kind === 'save' && t.ref === g.id));
        })),
      });
    },

    debt(dt?: Debt) {
      ui.openForm({
        title: dt ? `Edit ${dt.name}` : 'New debt',
        fields: [
          { name: 'name', label: 'Name', value: dt?.name, placeholder: 'Credit card' },
          { name: 'balance', label: 'Owed now', type: 'number', value: dt?.balance ?? '', min: 0 },
          { name: 'apr', label: 'Interest rate (APR %)', type: 'number', value: dt?.apr ?? '', min: 0 },
          { name: 'payment', label: 'Monthly payment', type: 'number', value: dt?.payment ?? '', min: 0 },
          { name: 'dueDay', label: 'Paid on day of the month', type: 'number', value: dt?.dueDay ?? 1, min: 1, max: 31, step: 1 },
        ],
        onSubmit: v => {
          if (!v.name) return 'Give the debt a name.';
          const val = { name: String(v.name), balance: r2(Number(v.balance)), apr: Number(v.apr) || 0, payment: r2(Number(v.payment)), dueDay: day(Number(v.dueDay)) };
          update(d => {
            const ex = dt && d.debts.find(x => x.id === dt.id);
            if (ex) Object.assign(ex, val); else d.debts.push({ id: uid(), ...val });
          });
        },
        onDelete: dt && (() => confirmDelete(dt.name, d => { d.debts = d.debts.filter(x => x.id !== dt.id); })),
      });
    },

    payment(defaultBudget?: string) {
      ui.openForm({
        title: 'Add a payment', submit: 'Add',
        fields: [
          { name: 'desc', label: 'What for', placeholder: 'Coffee' },
          { name: 'amount', label: 'Amount', type: 'number', min: 0.01 },
          { name: 'budget', label: 'Budget', type: 'select', options: budgetOptions(), value: defaultBudget ?? state.budgets[0]?.id ?? '' },
          { name: 'date', label: 'Date', type: 'date', value: iso(today()) },
        ],
        onSubmit: v => {
          if (!(Number(v.amount) > 0)) return 'Enter an amount.';
          update(d => {
            d.tx.push({ id: uid(), kind: 'spend', desc: String(v.desc), amount: r2(Number(v.amount)), budget: String(v.budget) || undefined, date: String(v.date) || iso(today()) });
          });
        },
      });
    },

    income() {
      ui.openForm({
        title: 'Add money in', submit: 'Add',
        text: 'Your regular pay is added on each payday. Use this for anything extra.',
        fields: [
          { name: 'desc', label: 'From', placeholder: 'Refund' },
          { name: 'amount', label: 'Amount', type: 'number', min: 0.01 },
          { name: 'date', label: 'Date', type: 'date', value: iso(today()) },
        ],
        onSubmit: v => {
          if (!(Number(v.amount) > 0)) return 'Enter an amount.';
          update(d => { d.tx.push({ id: uid(), kind: 'income', desc: String(v.desc), amount: r2(Number(v.amount)), date: String(v.date) || iso(today()) }); });
        },
      });
    },

    move() {
      if (!state.budgets.length) { ui.toast('Create a budget first.'); return; }
      const to: [string, string][] = state.budgets.map(b => [b.id, b.name]);
      ui.openForm({
        title: 'Move money', submit: 'Move',
        fields: [
          { name: 'from', label: 'From', type: 'select', options: [['free', 'Not given a job yet'], ...to], value: 'free' },
          { name: 'to', label: 'To', type: 'select', options: to, value: to[0][0] },
          { name: 'amount', label: 'Amount each pay', type: 'number', min: 0.01 },
        ],
        onSubmit: v => {
          const amt = Number(v.amount);
          if (v.from === v.to) return 'Pick two different places.';
          if (!(amt > 0)) return 'Enter an amount.';
          const from = state.budgets.find(b => b.id === v.from);
          if (from && from.amount < amt) return `${from.name} only has ${money(from.amount)}.`;
          update(d => {
            const f = d.budgets.find(b => b.id === v.from), t = d.budgets.find(b => b.id === v.to)!;
            if (f) f.amount = r2(f.amount - amt);
            t.amount = r2(t.amount + amt);
          });
          ui.toast(`Moved ${money(amt)}`);
        },
      });
    },

    addToGoal(g: Goal) {
      ui.openForm({
        title: `Add to ${g.name}`, submit: 'Add',
        fields: [{ name: 'amount', label: 'Amount', type: 'number', hint: 'Use a negative number to take money out.' }],
        onSubmit: v => {
          const amt = Number(v.amount);
          if (!amt) return 'Enter an amount.';
          update(d => { d.tx.push({ id: uid(), kind: 'save', ref: g.id, date: iso(today()), desc: g.name, amount: r2(amt) }); });
        },
      });
    },
  };
}
