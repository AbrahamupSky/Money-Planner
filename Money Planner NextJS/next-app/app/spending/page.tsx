'use client';

import { useState } from 'react';
import Frame from '@/components/Frame';
import { useStore } from '@/lib/store';
import { useUI } from '@/components/ui';
import { useForms } from '@/components/forms';
import { DailyChart } from '@/components/charts';
import { Empty } from '@/components/bits';
import { Icon } from '@/components/icons';
import { lastPayday, spendCompare, spentBetween } from '@/lib/model';
import { addDays, iso, parseISO, sum, today } from '@/lib/dates';
import { fDate, fDay, plural } from '@/lib/format';

const RANGES: [string, string][] = [['period', 'This pay period'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['all', 'Everything']];

export default function Spending() {
  const { state: s, update, money } = useStore();
  const ui = useUI();
  const forms = useForms();
  const [filter, setFilter] = useState('all');
  const [range, setRange] = useState('period');

  const t = today(), c = spendCompare(s), start = lastPayday(s);
  const from = range === 'period' ? start : range === 'all' ? new Date(1970, 0, 1) : addDays(t, -Number(range) + 1);
  const known = new Set(s.budgets.map(b => b.id));
  const matches = (x: (typeof s.tx)[number]) =>
    filter === 'all' || (filter === 'bills' ? x.kind === 'bill' : filter === 'none' ? x.kind === 'spend' && !known.has(x.budget || '') : x.budget === filter);
  const list = s.tx
    .filter(x => (x.kind === 'spend' || x.kind === 'bill') && x.date >= iso(from) && x.date <= iso(t) && matches(x))
    .sort((a, b) => b.date.localeCompare(a.date));
  const byDay: Record<string, typeof list> = {};
  for (const x of list) (byDay[x.date] ||= []).push(x);
  const days = Array.from({ length: 30 }, (_, i) => { const d = addDays(t, i - 29); return { d, v: spentBetween(s, d, d) }; });
  const hasUncat = s.tx.some(x => x.kind === 'spend' && !known.has(x.budget || ''));
  const chips: [string, string, string | null][] = [
    ['all', 'All', null], ...s.budgets.map(b => [b.id, b.name, b.color] as [string, string, string]),
    ...(hasUncat ? [['none', 'Uncategorised', '#aab4b0'] as [string, string, string]] : []), ['bills', 'Bills', '#7a8b86'],
  ];

  const remove = (id: string) => {
    const tx = s.tx.find(x => x.id === id);
    if (!tx) return;
    update(d => { d.tx = d.tx.filter(x => x.id !== id); });
    ui.toast(`Deleted ${tx.desc}`, () => update(d => { d.tx.push(tx); }));
  };
  const pace = c.diff === null ? 'Learning your usual' : Math.abs(c.diff) < 5 ? 'On your usual pace' : `${Math.round(Math.abs(c.diff))}% ${c.diff > 0 ? 'above' : 'below'} usual`;

  const hero = (
    <div className="hero-grid">
      <section className="panel">
        <p className="label">Spent since payday on {fDate(start)}</p>
        <p className="figure">{money(c.spent)}</p>
        <p className="pace">{pace}</p>
        <ul className="math">
          <li><span>Per day this pay</span><b className="num">{money(c.avg)}</b></li>
          <li><span>Your usual per day</span><b className="num">{c.usual === null ? '—' : money(c.usual)}</b></li>
          <li><span>Bills paid this pay</span><b className="num">{money(sum(s.tx.filter(x => x.kind === 'bill' && x.date >= iso(start)), x => x.amount))}</b></li>
        </ul>
      </section>
      <section className="panel">
        <div className="chart-head"><p className="label">Day by day, last 30 days</p>{c.usual !== null && <span className="key"><span><i className="dash" />Your usual per day</span></span>}</div>
        <DailyChart days={days} usual={c.usual} />
      </section>
    </div>
  );

  return (
    <Frame title="Spending" sub="Every payment, day by day, against your usual" hero={hero}>
      <div className="toolbar">
        <div className="chips" role="group" aria-label="Filter by budget">
          {chips.map(([id, name, col]) => (
            <button key={id} className="chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {col && <span className="dot" style={{ background: col }} />}{name}
            </button>
          ))}
        </div>
      </div>
      <div className="toolbar">
        <label className="sr" htmlFor="range">Period</label>
        <select id="range" value={range} onChange={e => setRange(e.target.value)}>
          {RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <span className="muted">{plural(list.length, 'payment')}, <span className="num">{money(sum(list, x => x.amount))}</span></span>
        <span className="spacer" />
        <button className="btn" onClick={forms.income}><Icon name="plus" />Money in</button>
        <button className="btn primary" onClick={() => forms.payment(known.has(filter) ? filter : undefined)}><Icon name="plus" />Add payment</button>
      </div>
      <section className="card">
        {list.length ? Object.entries(byDay).map(([d, xs]) => (
          <div key={d}>
            <div className="day-head"><span>{fDay(parseISO(d))}</span>{xs.length > 1 && <span className="num">{money(sum(xs, x => x.amount))}</span>}</div>
            {xs.map(x => {
              const b = s.budgets.find(y => y.id === x.budget);
              return (
                <div className="row" key={x.id}>
                  <span className="dot" style={{ background: x.kind === 'bill' ? '#7a8b86' : b?.color || '#aab4b0' }} />
                  <span className="main"><b><span className="name">{x.desc || 'Payment'}</span></b><small>{x.kind === 'bill' ? 'Bill' : b?.name || 'Uncategorised'}</small></span>
                  <span className="amt">{money(x.amount)}</span>
                  {x.kind === 'spend'
                    ? <button className="link-btn" onClick={() => remove(x.id)} aria-label={`Delete ${x.desc}`}><Icon name="trash" /></button>
                    : <span style={{ width: 36 }} />}
                </div>
              );
            })}
          </div>
        )) : <Empty>No payments here yet. Add one with quick add, like <b>coffee 4.50</b></Empty>}
      </section>
    </Frame>
  );
}
