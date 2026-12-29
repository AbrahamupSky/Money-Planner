'use client';

import Frame from '@/components/Frame';
import { useStore } from '@/lib/store';
import { useUI } from '@/components/ui';
import { MonthsChart } from '@/components/charts';
import { monthTotals, spentBetween, toCSV } from '@/lib/model';
import { clampDate, iso, sum, today } from '@/lib/dates';
import { fMon, fMonth, plural } from '@/lib/format';

export default function Reports() {
  const { state: s, money } = useStore();
  const ui = useUI();
  const t = today(), ms = monthTotals(s), cur = ms[ms.length - 1], prev = ms[ms.length - 2];
  const thisFrom = new Date(t.getFullYear(), t.getMonth(), 1), prevFrom = new Date(t.getFullYear(), t.getMonth() - 1, 1);
  const prevSame = clampDate(t.getFullYear(), t.getMonth() - 1, t.getDate());
  const billsIn = (a: Date, b: Date) => sum(s.tx.filter(x => x.kind === 'bill' && x.date >= iso(a) && x.date <= iso(b)), x => x.amount);
  const known = new Set(s.budgets.map(b => b.id));
  const uncatIn = (a: Date, b: Date) => sum(s.tx.filter(x => x.kind === 'spend' && !known.has(x.budget || '') && x.date >= iso(a) && x.date <= iso(b)), x => x.amount);

  const cats = [
    ...s.budgets.map(b => ({ name: b.name, color: b.color, now: spentBetween(s, thisFrom, t, b.id), same: spentBetween(s, prevFrom, prevSame, b.id) })),
    { name: 'Uncategorised', color: '#aab4b0', now: uncatIn(thisFrom, t), same: uncatIn(prevFrom, prevSame) },
    { name: 'Bills and debts', color: '#7a8b86', now: billsIn(thisFrom, t), same: billsIn(prevFrom, prevSame) },
  ].filter(c => c.now || c.same || c.name !== 'Uncategorised');
  const tot = { now: sum(cats, c => c.now), same: sum(cats, c => c.same) };
  const change = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : null);
  const ch = change(tot.now, tot.same);
  const fmtChange = (x: number | null) => (x === null ? '—' : `${x > 0 ? '+' : ''}${x}%`);

  const download = () => {
    const url = URL.createObjectURL(new Blob([toCSV(s)], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `money-planner-${iso(t)}.csv`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(toCSV(s)); ui.toast('CSV copied. Paste it into a spreadsheet.'); }
    catch { ui.toast('Your browser blocked copying.'); }
  };

  const hero = (
    <div className="hero-grid">
      <section className="panel">
        <p className="label">Spent in {fMonth(t)} so far</p>
        <p className="figure">{money(cur.spent)}</p>
        <p className="hero-note">{ch === null ? 'Comparisons appear once you have a month of history.' : <><b>{Math.abs(ch)}% {ch > 0 ? 'more' : 'less'}</b> than by this day in {fMon(prevFrom)}.</>}</p>
        <ul className="math">
          <li><span>Income this month</span><b className="num">{money(cur.income)}</b></li>
          <li><span>Saved for goals</span><b className="num">{money(cur.saved)}</b></li>
          <li><span>All of {fMon(prevFrom)}</span><b className="num">{money(prev.spent)}</b></li>
        </ul>
      </section>
      <section className="panel">
        <div className="chart-head"><p className="label">Money in and out, last 6 months</p><span className="key"><span><i style={{ background: '#e6f5c8' }} />Money in</span><span><i style={{ background: 'rgba(255,255,255,.6)' }} />Spent</span></span></div>
        <MonthsChart months={ms} />
      </section>
    </div>
  );

  return (
    <Frame title="Reports" sub="Month against month, and your data as CSV" hero={hero}>
      <div className="cols">
        <section className="card">
          <div className="card-head"><h3>By budget</h3><span className="muted">{fMon(t)} so far against the same days of {fMon(prevFrom)}</span></div>
          <table className="tbl">
            <thead><tr><th>Budget</th><th>{fMon(t)}</th><th>{fMon(prevFrom)} to day {t.getDate()}</th><th>Change</th></tr></thead>
            <tbody>
              {cats.map(c => {
                const x = change(c.now, c.same);
                return (
                  <tr key={c.name}>
                    <td><span className="dot" style={{ background: c.color }} /> {c.name}</td>
                    <td>{money(c.now)}</td><td>{money(c.same)}</td>
                    <td className={x === null || x === 0 ? 'muted' : x > 0 ? 'bad' : 'good'}>{fmtChange(x)}</td>
                  </tr>
                );
              })}
              <tr><td>Total</td><td>{money(tot.now)}</td><td>{money(tot.same)}</td><td>{fmtChange(ch)}</td></tr>
            </tbody>
          </table>
        </section>
        <section className="card">
          <div className="card-head"><h3>Export</h3></div>
          <p className="muted" style={{ marginBottom: 14 }}>Every payment, bill, pay and saving as a CSV file for Excel, Numbers or Google Sheets. {plural(s.tx.length, 'row')}.</p>
          <div className="btns">
            <button className="btn primary" onClick={download} disabled={!s.tx.length}>Download CSV</button>
            <button className="btn" onClick={copy} disabled={!s.tx.length}>Copy CSV</button>
          </div>
        </section>
      </div>
    </Frame>
  );
}
