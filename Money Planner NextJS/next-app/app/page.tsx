'use client';

import Frame from '@/components/Frame';
import { useStore } from '@/lib/store';
import { useUI } from '@/components/ui';
import { useForms } from '@/components/forms';
import { SettingsForm } from '@/components/Settings';
import { BillRow, Bar, CardHead, Empty } from '@/components/bits';
import { ProjectionChart } from '@/components/charts';
import { Icon } from '@/components/icons';
import { goalSaved, nextPayday, pct, projection, safeToSpend, simulateDebts, spendCompare } from '@/lib/model';
import { addMonths, diffDays, sum, today } from '@/lib/dates';
import { fDate, fDay, fMonth, plural } from '@/lib/format';

export default function Overview() {
  const { state: s, money } = useStore();
  const ui = useUI();
  const forms = useForms();
  const st = safeToSpend(s), pts = projection(s), c = spendCompare(s);
  const low = pts.reduce((a, p) => (p.bal < a.bal ? p : a), pts[0]);
  const totalDebt = sum(s.debts, d => d.balance), sim = simulateDebts(s);
  const np = nextPayday(s);
  const setup = s.settings.setup;

  const steps: { done: boolean; title: string; note: string; act: () => void; label: string; again?: string }[] = [
    { done: setup, title: 'Your pay and bank balance', note: 'So the planner knows what comes in, and when', act: () => ui.openCustom(<SettingsForm first={!setup} />), label: 'Start', again: 'Change' },
    { done: s.bills.length > 0, title: 'Bills you pay regularly', note: 'Rent, phone, subscriptions, a weekly cleaner', act: () => forms.bill(), label: 'Add a bill' },
    { done: s.budgets.length > 0, title: 'Spending budgets', note: 'Groceries, eating out, transport', act: () => forms.budget(), label: 'Add a budget' },
    { done: s.goals.length > 0, title: 'Something to save for', note: 'Optional', act: () => forms.goal(), label: 'Add a goal' },
    { done: s.debts.length > 0, title: 'Debts you are paying off', note: 'Optional', act: () => forms.debt(), label: 'Add a debt' },
    { done: s.tx.some(t => t.kind === 'spend'), title: 'Your first payment', note: 'Type it in the box at the top, like "coffee 4.50"', act: () => forms.payment(), label: 'Add a payment' },
  ];
  const remaining = steps.filter(x => !x.done).length;

  const hero = (
    <div className="hero-grid">
      <section className="panel">
        <p className="label">Safe to spend until payday</p>
        <p className={`figure ${st.safe < 0 ? 'neg' : ''}`}>{money(st.safe)}</p>
        <p className="hero-note">
          {!setup ? 'Set up your pay to see this.'
            : st.safe >= 0 ? <>That is <b>{money(st.perDay)}</b> a day for {plural(st.days, 'day')}</>
            : <>You are <b>{money(-st.safe)}</b> short before payday</>}
        </p>
        <ul className="math">
          <li><span>In the bank</span><b className="num">{money(st.bal)}</b></li>
          <li><span>Bills before payday</span><b className="num">−{money(st.bills)}</b></li>
          <li><span>Debt payments</span><b className="num">−{money(st.debts)}</b></li>
          <li><span>Set aside for goals</span><b className="num">−{money(st.goalsTotal)}</b></li>
          <li className={`total ${st.safe < 0 ? 'neg' : ''}`}><span>Safe to spend</span><b className="num">{money(st.safe)}</b></li>
        </ul>
      </section>
      <section className="panel">
        <div className="chart-head">
          <p className="label">Balance if you spend like usual, next 60 days</p>
          {setup && <p className={`chart-note ${low.bal < 0 ? 'warn' : ''}`}>Lowest <b>{money(low.bal)}</b> on {fDate(low.d)}</p>}
        </div>
        <ProjectionChart pts={pts} />
      </section>
    </div>
  );

  return (
    <Frame title="Overview" hero={hero}
      sub={setup ? `Payday is ${fDay(np)}, in ${plural(diffDays(today(), np), 'day')}` : 'Start with your pay and bank balance'}>
      {remaining > 0 && (
          <section className="card started">
            <div className="card-head"><h3>Getting started</h3><span className="muted">{plural(remaining, 'step')} to go</span></div>
            <ul className="steps">
              {steps.map(x => (
                <li key={x.title} className={x.done ? 'done' : ''}>
                  <span className="tick">{x.done && <Icon name="check" size={14} />}</span>
                  <span className="main"><b>{x.title}</b><small>{x.note}</small></span>
                  <button className={`btn small ${x.done ? '' : 'primary'}`} onClick={x.act}>{x.done ? x.again || 'Add more' : x.label}</button>
                </li>
              ))}
            </ul>
          </section>
        )}
      <div className="overview">
        <section className="card a-spend">
          <CardHead title="Spending this pay" href="/spending" link="All payments" />
          <p className="big">{money(c.spent)}</p>
          {c.diff === null
            ? <p className="muted">Your usual pace shows up after a pay period of payments.</p>
            : <p className={c.diff > 5 ? 'bad' : 'good'}>{Math.abs(c.diff) < 5 ? 'Right on your usual pace' : `${Math.round(Math.abs(c.diff))}% ${c.diff > 0 ? 'above' : 'below'} your usual`}</p>}
          <p className="muted">{money(c.avg)} a day{c.usual !== null && `, usually ${money(c.usual)}`}</p>
        </section>
        <section className="card a-due">
          <CardHead title="Due before payday" href="/bills" link="Bills" />
          {st.unpaid.length
            ? <div className="list">{st.unpaid.slice(0, 5).map(x => <BillRow key={x.id + x.date.getTime()} x={x} />)}</div>
            : <p className="muted">{s.bills.length || s.debts.length ? 'Everything is paid until payday.' : 'No bills yet.'}</p>}
        </section>
        <section className="card a-goals">
          <CardHead title="Goals" href="/goals" link="All goals" />
          {s.goals.length ? s.goals.slice(0, 3).map(g => {
            const sv = goalSaved(s, g);
            return (
              <div key={g.id} className="goal-line">
                <div className="meta"><b>{g.name}</b><span className="num">{money(sv)} of {money(g.target)}</span></div>
                <Bar p={pct(sv, g.target)} color={g.color} />
              </div>
            );
          }) : <p className="muted">No goals yet.</p>}
        </section>
        <section className="card a-debts">
          <CardHead title="Debts" href="/debts" link="Plan" />
          <p className="big">{money(totalDebt)}</p>
          <p className="muted">
            {totalDebt <= 0 ? (s.debts.length ? 'You are debt-free.' : 'No debts added.')
              : sim.stuck ? 'Payments do not cover the interest yet.'
              : <>Debt-free by <b style={{ color: 'var(--ink)' }}>{fMonth(addMonths(today(), sim.months))}</b>, with {money(sim.interest)} interest</>}
          </p>
        </section>
      </div>
      {!s.tx.length && s.settings.setup && <div style={{ marginTop: 16 }}><Empty>Tip: type a payment in the box at the top, like <b>lunch 12.50</b> or <b>+200 refund</b> for money in.</Empty></div>}
    </Frame>
  );
}
