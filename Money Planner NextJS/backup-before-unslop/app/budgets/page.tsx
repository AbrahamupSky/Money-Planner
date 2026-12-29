'use client';

import Frame from '@/components/Frame';
import { useStore } from '@/lib/store';
import { useUI } from '@/components/ui';
import { useForms } from '@/components/forms';
import { SettingsForm } from '@/components/Settings';
import { Bar, Empty } from '@/components/bits';
import { Icon } from '@/components/icons';
import { allocation, lastPayday, payWord, pct, spentBetween } from '@/lib/model';
import { today } from '@/lib/dates';

export default function Budgets() {
  const { state: s, money } = useStore();
  const ui = useUI();
  const forms = useForms();
  const a = allocation(s), pay = s.settings.payAmount, from = lastPayday(s), t = today();
  const scaleTo = Math.max(pay, a.used);

  const hero = (
    <div className="hero-grid">
      <section className="glass">
        <p className="label">Not given a job yet</p>
        <p className={`figure ${a.free < 0 ? 'neg' : ''}`}>{money(a.free, true)}</p>
        <p className="hero-note">
          {a.free < 0
            ? <>You have planned <b>{money(-a.free, true)}</b> more than you earn each {payWord(s)}.</>
            : <>Of <b>{money(pay, true)}</b> each {payWord(s)}. Give it to a budget or a goal.</>}
        </p>
        <div className="btns" style={{ marginTop: 18 }}>
          <button className="btn lime" onClick={forms.move}>Move money</button>
          <button className="btn ghost-band" onClick={() => ui.openCustom(<SettingsForm />)}>Change pay</button>
        </div>
      </section>
      <section className="glass">
        <p className="label">Where each pay goes</p>
        {a.rows.length ? <>
          <div className="stack-bar">
            {a.rows.map(([n, v, col]) => <i key={n} style={{ width: `${pct(v, scaleTo)}%`, background: col }} title={n} />)}
          </div>
          <div className="alloc">
            {a.rows.map(([n, v, col]) => (
              <div className="alloc-row" key={n}>
                <span>{n}</span>
                <span className="track"><i style={{ width: `${pct(v, pay)}%`, background: col }} /></span>
                <b className="num">{money(v, true)}</b>
              </div>
            ))}
          </div>
        </> : <p className="hero-note" style={{ marginTop: 14 }}>Add bills, budgets and goals and they show up here.</p>}
      </section>
    </div>
  );

  return (
    <Frame title="Budgets" sub={`Where each pay of ${money(pay, true)} goes.`} hero={hero}>
      <div className="toolbar">
        <h2>Spending budgets</h2>
        <span className="spacer" />
        <button className="btn" onClick={forms.move}>Move money</button>
        <button className="btn primary" onClick={() => forms.budget()}><Icon name="plus" />New budget</button>
      </div>
      {s.budgets.length ? (
        <div className="grid">
          {s.budgets.map(b => {
            const spent = spentBetween(s, from, t, b.id), left = b.amount - spent;
            return (
              <section className="card" key={b.id}>
                <div className="card-head">
                  <h3><span className="dot" style={{ background: b.color }} /> {b.name}</h3>
                  <button className="link-btn" onClick={() => forms.budget(b)} aria-label={`Edit ${b.name}`}><Icon name="edit" /></button>
                </div>
                <p className={`big ${left < 0 ? 'bad' : ''}`}>{money(left, true)}</p>
                <p className="muted">{left < 0 ? 'over budget' : 'left this pay'}</p>
                <Bar p={pct(spent, b.amount)} color={left < 0 ? 'var(--coral)' : b.color} />
                <div className="meta"><span>{money(spent)} spent</span><span>of {money(b.amount, true)}</span></div>
              </section>
            );
          })}
        </div>
      ) : (
        <Empty action={<button className="btn primary" onClick={() => forms.budget()}><Icon name="plus" />New budget</button>}>
          A budget is an amount for one kind of spending each pay, like groceries or eating out.
        </Empty>
      )}
    </Frame>
  );
}
