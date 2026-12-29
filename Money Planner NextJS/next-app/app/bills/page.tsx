'use client';

import Frame from '@/components/Frame';
import { useStore } from '@/lib/store';
import { useForms } from '@/components/forms';
import { BillRow, Empty } from '@/components/bits';
import { Icon } from '@/components/icons';
import { lastPayday, monthlyAmount, nextDue, safeToSpend, scheduleLabel, scheduled } from '@/lib/model';
import { addDays, sum } from '@/lib/dates';
import { fDate, fDay, plural } from '@/lib/format';

export default function Bills() {
  const { state: s, money } = useStore();
  const forms = useForms();
  const st = safeToSpend(s), left = st.bal - st.bills - st.debts;
  const all = scheduled(s).map(x => ({ ...x, nd: nextDue(s, x) }))
    .sort((a, b) => (a.nd?.getTime() ?? Infinity) - (b.nd?.getTime() ?? Infinity));

  const hero = (
    <div className="hero-grid even">
      <section className="panel"><p className="label">Due before payday</p><p className="figure mid">{money(st.bills + st.debts)}</p><p className="hero-note">{plural(st.unpaid.length, 'payment')} still to go out</p></section>
      <section className="panel"><p className="label">In the bank now</p><p className="figure mid">{money(st.bal)}</p><p className="hero-note">Pay arrives {fDay(st.np)}</p></section>
      <section className="panel"><p className="label">Left after bills</p><p className={`figure mid ${left < 0 ? 'neg' : ''}`}>{money(left)}</p><p className="hero-note">Before goals and spending</p></section>
    </div>
  );

  return (
    <Frame title="Bills" sub="What is due before payday, and what will be left" hero={hero}>
      <div className="cols">
        <section className="card">
          <div className="card-head"><h3>This pay period</h3><span className="muted">{fDate(lastPayday(s))} to {fDate(addDays(st.np, -1))}</span></div>
          {st.items.length
            ? <div className="list">{st.items.map(x => <BillRow key={x.id + x.date.getTime()} x={x} />)}</div>
            : <Empty>Nothing is due this pay period.</Empty>}
          <p className="muted" style={{ marginTop: 10 }}>Tick a bill to mark it paid. It comes off your balance.</p>
        </section>
        <section className="card">
          <div className="card-head"><h3>Recurring</h3><button className="btn small primary" onClick={() => forms.bill()}><Icon name="plus" />Bill</button></div>
          {all.length ? <>
            <div className="list">
              {all.map(x => {
                const nd = x.nd;
                const edit = () => x.kind === 'debt' ? forms.debt(s.debts.find(d => d.id === x.id)) : forms.bill(s.bills.find(b => b.id === x.id));
                return (
                  <div className="row" key={x.id}>
                    <span className="main"><b><span className="name">{x.name}</span>{x.kind === 'debt' && <span className="tag">Debt</span>}</b><small>{scheduleLabel(x)}{nd && `, next ${fDate(nd)}`}</small></span>
                    <span className="amt">{money(x.amount)}</span>
                    <button className="link-btn" onClick={edit} aria-label={`Edit ${x.name}`}><Icon name="edit" /></button>
                  </div>
                );
              })}
            </div>
            <div className="meta" style={{ marginTop: 10 }}><span>About this much a month</span><b className="num" style={{ color: 'var(--ink)' }}>{money(sum(all, monthlyAmount))}</b></div>
          </> : <Empty>Add the bills you pay regularly: rent, phone, subscriptions, a weekly cleaner. Debt payments from the Debts page show here too.</Empty>}
        </section>
      </div>
    </Frame>
  );
}
