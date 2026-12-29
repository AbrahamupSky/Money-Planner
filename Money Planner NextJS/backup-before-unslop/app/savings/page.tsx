'use client';

import { useState } from 'react';
import Frame from '@/components/Frame';
import { useStore } from '@/lib/store';
import { useUI } from '@/components/ui';
import { iso, parseISO, today } from '@/lib/dates';
import { fDate, plural } from '@/lib/format';

const ROWS = 20, COLS = 10;
const NUMBERS = Array.from({ length: ROWS * COLS }, (_, i) => i + 1);
const TOTAL = NUMBERS.reduce((a, n) => a + n, 0); // 20,100

/** A savings challenge: tick a number each time you put that much aside, on top of your other savings. */
export default function ExtraSavings() {
  const { state: s, update, money } = useStore();
  const ui = useUI();
  const [flash, setFlash] = useState<number | null>(null);
  const picked = s.challenge.picked;
  const nums = Object.keys(picked).map(Number);
  const saved = nums.reduce((a, n) => a + n, 0);
  const left = NUMBERS.filter(n => !picked[n]);
  const last = nums.sort((a, b) => picked[b].localeCompare(picked[a]) || b - a)[0];
  const thisMonth = nums.filter(n => picked[n].startsWith(iso(today()).slice(0, 7))).reduce((a, n) => a + n, 0);

  const toggle = (n: number) => {
    const was = !!picked[n];
    update(d => {
      if (d.challenge.picked[n]) delete d.challenge.picked[n];
      else d.challenge.picked[n] = iso(today());
    });
    setFlash(n);
    setTimeout(() => setFlash(f => (f === n ? null : f)), 180);
    if (was) {
      const date = picked[n];
      ui.toast(`Unticked ${n}. Extra savings: ${money(saved - n, true)}`, () => update(d => { d.challenge.picked[n] = date; }));
    } else {
      ui.toast(`Saved ${money(n, true)} more. Extra savings: ${money(saved + n, true)}`, () => update(d => { delete d.challenge.picked[n]; }));
    }
  };
  const pickForMe = () => {
    if (!left.length) return;
    const n = left[Math.floor(Math.random() * left.length)];
    ui.openForm({
      title: `Save ${money(n, true)} today?`,
      text: `Number ${n} is not ticked yet. Put ${money(n, true)} aside, then tick it.`,
      submit: `I saved ${money(n, true)}`,
      onSubmit: () => toggle(n),
    });
  };
  const reset = () => ui.openForm({
    title: 'Start the grid again?', text: `This clears all ${plural(nums.length, 'ticked number')}. It does not touch the rest of your planner.`, submit: 'Clear the grid',
    onSubmit: () => update(d => { d.challenge.picked = {}; }),
  });

  const hero = (
    <div className="hero-grid">
      <section className="glass">
        <p className="label">Extra savings so far</p>
        <p className="figure">{money(saved, true)}</p>
        <p className="hero-note">of <b>{money(TOTAL, true)}</b> if you tick all 200. {plural(nums.length, 'number')} ticked, {left.length} to go.</p>
        <div className="btns" style={{ marginTop: 18 }}>
          <button className="btn lime" onClick={pickForMe} disabled={!left.length}>Pick a number for me</button>
          {nums.length > 0 && <button className="btn ghost-band" onClick={reset}>Start again</button>}
        </div>
      </section>
      <section className="glass">
        <p className="label">Progress</p>
        <p className="figure mid">{(() => { const p = (saved / TOTAL) * 100; return p > 0 && p < 10 ? p.toFixed(1) : Math.round(p); })()}%</p>
        <div className="stack-bar"><i style={{ width: `${(saved / TOTAL) * 100}%`, background: '#e6f5c8' }} /></div>
        <ul className="math">
          <li><span>Saved this month</span><b className="num">{money(thisMonth, true)}</b></li>
          <li><span>Last ticked</span><b className="num">{last ? `${last}, on ${fDate(parseISO(picked[last]))}` : '—'}</b></li>
          <li><span>Still to save</span><b className="num">{money(TOTAL - saved, true)}</b></li>
        </ul>
      </section>
    </div>
  );

  return (
    <Frame title="Extra savings" sub="Each time you put money aside, tick that number. 1 to 200, on top of what you already save." hero={hero}>
      <section className="card">
        <div className="sgrid" role="group" aria-label="Savings numbers 1 to 200">
          {NUMBERS.map(n => (
            <button key={n} className={`cell ${flash === n ? 'flash' : ''}`} aria-pressed={!!picked[n]} onClick={() => toggle(n)}
              aria-label={`${n}${picked[n] ? `, saved on ${fDate(parseISO(picked[n]))}` : ''}`}
              title={picked[n] ? `Saved on ${fDate(parseISO(picked[n]))}` : `Tick when you save ${money(n, true)}`}>
              {n}
            </button>
          ))}
        </div>
        <p className="legend"><span>Dark green: saved</span><span>Click again to untick</span><span>Hover a number to see when you saved it</span></p>
      </section>
    </Frame>
  );
}
