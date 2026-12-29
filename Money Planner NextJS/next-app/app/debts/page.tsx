'use client';

import { useState } from 'react';
import Frame from '@/components/Frame';
import { useStore } from '@/lib/store';
import { useForms } from '@/components/forms';
import { Empty } from '@/components/bits';
import { Icon } from '@/components/icons';
import { COLORS, simulateDebts, type Strategy } from '@/lib/model';
import { addMonths, sum, today } from '@/lib/dates';
import { fMonth, span } from '@/lib/format';

export default function Debts() {
  const { state: s, money } = useStore();
  const forms = useForms();
  const [extra, setExtra] = useState(0);
  const [strategy, setStrategy] = useState<Strategy>('avalanche');

  const sim = simulateDebts(s, extra, strategy), base = simulateDebts(s, 0, strategy);
  const total = sum(s.debts, d => d.balance), active = s.debts.filter(d => d.balance > 0);
  const date = total <= 0 ? (s.debts.length ? 'Now' : '—') : sim.stuck ? 'Never' : fMonth(addMonths(today(), sim.months));

  let note;
  if (!active.length) note = s.debts.length ? 'Every debt is paid off.' : 'Add a debt to see when you will be free of it.';
  else if (sim.stuck) note = 'At these payments the interest outgrows the payments. Raise a payment or add extra.';
  else if (extra > 0 && !base.stuck) note = <>{money(extra)} extra a month makes you debt-free <b>{span(base.months - sim.months)}</b> sooner and saves <b>{money(base.interest - sim.interest)}</b> interest.</>;
  else note = 'Slide to see what a little extra each month does';

  const order = [...s.debts].sort((a, b) => (sim.payoff[a.id] ?? 999) - (sim.payoff[b.id] ?? 999));

  const hero = (
    <div className="hero-grid">
      <section className="panel">
        <p className="label">Debt-free by</p>
        <p className="figure">{date}</p>
        <ul className="math">
          <li><span>Owed now</span><b className="num">{money(total)}</b></li>
          <li><span>Interest still to pay</span><b className="num">{sim.stuck ? '—' : money(sim.interest)}</b></li>
          <li><span>Monthly payments</span><b className="num">{money(sum(active, d => d.payment) + (active.length ? extra : 0))}</b></li>
        </ul>
      </section>
      <section className="panel">
        <p className="label">Payoff plan</p>
        <div className="seg" role="group" aria-label="Strategy" style={{ margin: '12px 0 6px' }}>
          <button aria-pressed={strategy === 'avalanche'} onClick={() => setStrategy('avalanche')}>Highest interest first</button>
          <button aria-pressed={strategy === 'snowball'} onClick={() => setStrategy('snowball')}>Smallest balance first</button>
        </div>
        <label htmlFor="debt-extra" className="label" style={{ display: 'block', marginTop: 14 }}>
          Extra each month: <b style={{ color: '#fff' }}>{money(extra)}</b>
        </label>
        <input type="range" id="debt-extra" min={0} max={1000} step={10} value={extra} onChange={e => setExtra(Number(e.target.value))} />
        <p className="hero-note">{note}</p>
      </section>
    </div>
  );

  return (
    <Frame title="Debts" sub="Your debt-free date and what the interest costs" hero={hero}>
      <div className="toolbar"><h2>Your debts</h2><span className="spacer" /><button className="btn primary" onClick={() => forms.debt()}><Icon name="plus" />New debt</button></div>
      <section className="card">
        {order.length ? (
          <div className="list">
            {order.map((d, i) => (
              <div className="row" key={d.id}>
                <span className="avatar" style={{ background: COLORS[(i + 3) % COLORS.length] }}>{d.name.trim()[0]?.toUpperCase() || '?'}</span>
                <span className="main">
                  <b><span className="name">{d.name}</span></b>
                  <small>{d.apr}% APR, {money(d.payment)} a month on day {d.dueDay}, {d.balance <= 0 ? 'paid off' : sim.payoff[d.id] ? `paid off ${fMonth(addMonths(today(), sim.payoff[d.id]!))}` : 'not paid off at this rate'}</small>
                </span>
                <span className="amt">{money(d.balance)}</span>
                <button className="link-btn" onClick={() => forms.debt(d)} aria-label={`Edit ${d.name}`}><Icon name="edit" /></button>
              </div>
            ))}
          </div>
        ) : (
          <Empty action={<button className="btn primary" onClick={() => forms.debt()}><Icon name="plus" />New debt</button>}>
            Add credit cards and loans with their interest rate and monthly payment. Payments also show on the Bills page.
          </Empty>
        )}
      </section>
    </Frame>
  );
}
