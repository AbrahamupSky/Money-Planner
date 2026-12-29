'use client';

import { useState, type FormEvent } from 'react';
import { useStore } from '@/lib/store';
import { CURRENCIES, balance, emptyState, nextPayday } from '@/lib/model';
import { addDays, iso, r2, today } from '@/lib/dates';
import { useUI } from './ui';

/** Pay, balance and currency. With `first`, it is the welcome step of a new planner. */
export function SettingsForm({ first }: { first?: boolean }) {
  const { state, update, replace } = useStore();
  const ui = useUI();
  const s = state.settings;
  const [freq, setFreq] = useState(s.payFreq);
  const nextPay = s.setup && s.payFreq === 'days' ? iso(nextPayday(state)) : iso(addDays(today(), 14));

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const n = (k: string) => Number(fd.get(k));
    const payAmount = n('payAmount'), newBalance = n('balance');
    if (!(payAmount >= 0) || Number.isNaN(newBalance)) { ui.toast('Check the amounts.'); return; }
    update(d => {
      const st = d.settings, before = balance(d);
      const payDay = Math.min(31, Math.max(1, Math.round(n('payDay') || st.payDay)));
      const payEvery = Math.min(60, Math.max(1, Math.round(n('payEvery') || st.payEvery)));
      const anchor = String(fd.get('payAnchor') || '');
      const changed = !st.setup || freq !== st.payFreq || payDay !== st.payDay || payEvery !== st.payEvery
        || (freq === 'days' && anchor !== nextPay);
      Object.assign(st, { payAmount, payFreq: freq, payDay, payEvery, currency: String(fd.get('currency')) });
      if (freq === 'days' && anchor) st.payAnchor = anchor;
      if (changed) st.lastPay = iso(today());
      st.opening = r2(st.opening + (newBalance - before));
      st.setup = true;
    });
    ui.close();
    ui.toast(first ? 'All set. Next, add your bills and budgets.' : 'Settings saved');
  };

  const erase = () => ui.openForm({
    title: 'Erase everything?',
    text: 'All payments, bills, budgets, goals and debts are removed from this browser. This cannot be undone.',
    submit: 'Erase',
    onSubmit: () => {
      replace(emptyState());
      ui.openCustom(<SettingsForm first />);
    },
  });

  return (
    <form className="form" onSubmit={submit}>
      <h2>{first ? 'Set up your planner' : 'Settings'}</h2>
      {first && <p className="muted">Three things to start: what you are paid, when, and what is in your bank today. You can change them any time.</p>}
      <label className="field" htmlFor="s-pay"><span>Take-home pay each payday</span>
        <input id="s-pay" name="payAmount" type="number" step="any" min={0} required defaultValue={s.setup ? s.payAmount : ''} placeholder="2500" />
      </label>
      <label className="field" htmlFor="s-freq"><span>How often you are paid</span>
        <select id="s-freq" name="payFreq" value={freq} onChange={e => setFreq(e.target.value as typeof freq)}>
          <option value="monthly">Once a month</option>
          <option value="days">Every few days (weekly, fortnightly…)</option>
        </select>
      </label>
      {freq === 'monthly' ? (
        <label className="field" htmlFor="s-day"><span>Payday, as day of the month</span>
          <input id="s-day" name="payDay" type="number" min={1} max={31} step={1} required defaultValue={s.payDay} />
          <small className="muted">For the 31st, shorter months use their last day.</small>
        </label>
      ) : (
        <>
          <label className="field" htmlFor="s-every"><span>Paid every how many days</span>
            <input id="s-every" name="payEvery" type="number" min={1} max={60} step={1} required defaultValue={s.payEvery} />
          </label>
          <label className="field" htmlFor="s-anchor"><span>Next payday</span>
            <input id="s-anchor" name="payAnchor" type="date" required defaultValue={nextPay} />
          </label>
        </>
      )}
      <label className="field" htmlFor="s-bal"><span>Bank balance right now</span>
        <input id="s-bal" name="balance" type="number" step="any" required defaultValue={s.setup ? balance(state) : ''} placeholder="1200" />
        {!first && <small className="muted">Changing it records an adjustment, so the planner matches your bank.</small>}
      </label>
      <label className="field" htmlFor="s-cur"><span>Currency</span>
        <select id="s-cur" name="currency" defaultValue={s.currency}>
          {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <div className="form-actions">
        {!first && <button type="button" className="btn danger small" onClick={erase}>Erase everything</button>}
        <span className="spacer" />
        <button type="button" className="btn" onClick={ui.close}>{first ? 'Later' : 'Cancel'}</button>
        <button className="btn primary">{first ? 'Start planning' : 'Save'}</button>
      </div>
    </form>
  );
}
