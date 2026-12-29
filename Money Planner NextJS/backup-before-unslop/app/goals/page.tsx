'use client';

import { useState } from 'react';
import Frame from '@/components/Frame';
import { useStore } from '@/lib/store';
import { useUI } from '@/components/ui';
import { useForms } from '@/components/forms';
import { Empty, Ring } from '@/components/bits';
import { Icon } from '@/components/icons';
import { goalForecast, goalSaved, goalsPending, pct, setAside, setAsideNow } from '@/lib/model';
import { diffDays, sum } from '@/lib/dates';
import { fDate, plural } from '@/lib/format';
import type { Goal } from '@/lib/types';

export default function Goals() {
  const { state: s, update, money } = useStore();
  const ui = useUI();
  const forms = useForms();
  const [extra, setExtra] = useState<Record<string, number>>({});

  const saved = sum(s.goals, g => goalSaved(s, g)), target = sum(s.goals, g => g.target);
  const next = s.goals.map(g => ({ g, f: goalForecast(s, g) })).filter(x => x.f.date)
    .sort((a, b) => a.f.date!.getTime() - b.f.date!.getTime())[0];
  const pending = goalsPending(s);

  const forecast = (g: Goal) => {
    const e = extra[g.id] || 0, f = goalForecast(s, g), fx = goalForecast(s, g, e);
    if (f.done) return <><b>Reached.</b> Well done.</>;
    if (f.never && !e) return <>Set an amount each pay to get a date.</>;
    const sooner = f.date && fx.date ? diffDays(fx.date, f.date) : 0;
    return <>
      {f.date && <>At {money(g.perPay, true)} each pay you get there <b>{fDate(f.date)}</b>.</>}
      {e > 0 && fx.date && <> With {money(e, true)} more: <b>{fDate(fx.date)}</b>
        {sooner > 0 && `, ${sooner >= 60 ? plural(Math.round(sooner / 30.44), 'month') : plural(sooner, 'day')} sooner`}.</>}
    </>;
  };

  const hero = (
    <div className="hero-grid">
      <section className="glass">
        <p className="label">Saved across all goals</p>
        <p className="figure">{money(saved, true)}</p>
        <p className="hero-note">of <b>{money(target, true)}</b>{next ? <>. Next to finish: <b>{next.g.name}</b>, {fDate(next.f.date!)}.</> : '.'}</p>
        {pending.length > 0 ? (
          <div className="btns" style={{ marginTop: 18 }}>
            <button className="btn lime" onClick={() => { update(d => { for (const x of goalsPending(d)) setAside(d, x.g.id); }); ui.toast('Set aside for every goal'); }}>
              Set aside {money(sum(pending, x => x.amt), true)} now
            </button>
          </div>
        ) : s.goals.length > 0 && <p className="hero-note" style={{ marginTop: 14 }}>Every goal has had its share of this pay.</p>}
      </section>
      <section className="glass">
        <p className="label">Progress</p>
        <div className="alloc" style={{ marginTop: 14 }}>
          {s.goals.length ? s.goals.map(g => (
            <div className="alloc-row" key={g.id}>
              <span>{g.name}</span>
              <span className="track"><i style={{ width: `${pct(goalSaved(s, g), g.target)}%`, background: g.color }} /></span>
              <b className="num">{Math.round(pct(goalSaved(s, g), g.target))}%</b>
            </div>
          )) : <p className="hero-note">No goals yet.</p>}
        </div>
      </section>
    </div>
  );

  return (
    <Frame title="Goals" sub="When you will get there, and how to get there sooner." hero={hero}>
      <div className="toolbar"><h2>Your goals</h2><span className="spacer" /><button className="btn primary" onClick={() => forms.goal()}><Icon name="plus" />New goal</button></div>
      {s.goals.length ? (
        <div className="grid">
          {s.goals.map(g => {
            const sv = goalSaved(s, g), done = sv >= g.target, now = setAsideNow(s, g), max = Math.max(100, Math.ceil((g.perPay * 2) / 10) * 10);
            return (
              <section className="card goal" key={g.id}>
                <div className="goal-top">
                  <Ring p={pct(sv, g.target)} color={g.color} />
                  <div style={{ flex: 1 }}><h3>{g.name}</h3><p className="muted num">{money(sv, true)} of {money(g.target, true)}</p></div>
                  <button className="link-btn" onClick={() => forms.goal(g)} aria-label={`Edit ${g.name}`}><Icon name="edit" /></button>
                </div>
                {!done && <>
                  <label className="muted" htmlFor={`gx-${g.id}`} style={{ fontSize: 14 }}>A little extra each pay: <b style={{ color: 'var(--ink)' }}>{money(extra[g.id] || 0, true)}</b></label>
                  <input type="range" id={`gx-${g.id}`} min={0} max={max} step={5} value={extra[g.id] || 0}
                    onChange={e => setExtra(x => ({ ...x, [g.id]: Number(e.target.value) }))} />
                </>}
                <p className="forecast">{forecast(g)}</p>
                <div className="btns">
                  {!done && !now && g.perPay > 0 && (
                    <button className="btn small primary" onClick={() => { update(d => setAside(d, g.id)); ui.toast(`Set aside for ${g.name}`); }}>
                      Set aside {money(Math.min(g.perPay, g.target - sv), true)}
                    </button>
                  )}
                  <button className="btn small" onClick={() => forms.addToGoal(g)}>Add money</button>
                  {now && !done && <span className="muted" style={{ alignSelf: 'center', fontSize: 14 }}>Set aside this pay</span>}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <Empty action={<button className="btn primary" onClick={() => forms.goal()}><Icon name="plus" />New goal</button>}>
          A goal is something you save towards, a little each pay: a holiday, a new laptop, a safety net.
        </Empty>
      )}
    </Frame>
  );
}
