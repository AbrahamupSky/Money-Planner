'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useStore } from '@/lib/store';
import { parseQuick } from '@/lib/quick';
import { uid } from '@/lib/dates';
import { useUI } from './ui';
import { Icon, type IconName } from './icons';
import { SettingsForm } from './Settings';

const NAV: [string, string, IconName][] = [
  ['/', 'Overview', 'overview'],
  ['/spending', 'Spending', 'spending'],
  ['/budgets', 'Budgets', 'budgets'],
  ['/bills', 'Bills', 'bills'],
  ['/goals', 'Goals', 'goals'],
  ['/debts', 'Debts', 'debts'],
  ['/savings', 'Extra savings', 'savings'],
  ['/reports', 'Reports', 'reports'],
];

let setupOffered = false;

export default function Frame({ title, sub, hero, children }: { title: string; sub?: ReactNode; hero: ReactNode; children: ReactNode }) {
  const path = usePathname();
  const { state, update, money } = useStore();
  const ui = useUI();
  const [q, setQ] = useState('');

  useEffect(() => {
    document.title = title === 'Overview' ? 'Money Planner' : `${title} · Money Planner`;
  }, [title]);

  useEffect(() => {
    if (!state.settings.setup && !setupOffered) {
      setupOffered = true;
      ui.openCustom(<SettingsForm first />);
    }
  }, [state.settings.setup, ui]);

  const quickAdd = (e: FormEvent) => {
    e.preventDefault();
    const p = parseQuick(state, q);
    if (!p) { ui.toast('Add an amount, like "lunch 12.50"'); return; }
    const tx = { id: uid(), ...p };
    update(d => { d.tx.push(tx); });
    setQ('');
    const b = state.budgets.find(x => x.id === tx.budget);
    ui.toast(
      tx.kind === 'income' ? `Added ${money(tx.amount)} income` : `${tx.desc}, ${money(tx.amount)} → ${b?.name || 'Uncategorised'}`,
      () => update(d => { d.tx = d.tx.filter(t => t.id !== tx.id); }),
    );
  };

  return (
    <>
      <header className="band">
        <Background />
        <div className="wrap">
          <div className="topnav">
            <Link className="brand" href="/" aria-label="Money Planner home">
              <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                <circle cx="12" cy="12" r="10" fill="#e6f5c8" />
                <path d="M12 2a10 10 0 0 1 0 20z" fill="#9cc94a" />
                <circle cx="12" cy="12" r="4" fill="#00463c" />
              </svg>
              <span>Money Planner</span>
            </Link>
            <nav id="nav" aria-label="Pages">
              {NAV.map(([href, label, icon]) => (
                <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>
                  <Icon name={icon} />{label}
                </Link>
              ))}
            </nav>
            <button className="icon-btn" id="settings-btn" aria-label="Settings" title="Settings" onClick={() => ui.openCustom(<SettingsForm />)}>
              <Icon name="settings" size={20} />
            </button>
          </div>
          <div className="head">
            <div>
              <h1>{title}</h1>
              {sub && <p className="band-sub">{sub}</p>}
            </div>
            <form className="quick" autoComplete="off" onSubmit={quickAdd}>
              <label className="sr" htmlFor="quick-input">Quick add a payment</label>
              <input id="quick-input" value={q} onChange={e => setQ(e.target.value)} placeholder="Quick add: coffee 4.50" />
              <button className="btn lime" type="submit">Add</button>
            </form>
          </div>
          {hero}
        </div>
      </header>
      <main className="wrap">{children}</main>
      <footer className="wrap foot">Everything you enter stays in this browser. Nothing connects to a bank.</footer>
    </>
  );
}

/** Slow-moving colour behind the header, drawn small and blurred. Still under reduced motion. */
function Background() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, ctx = c.getContext('2d')!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const blobs: [string, number, number, number][] = [
      ['#2f9e7e', .9, .7, .35], ['#9cc94a', .55, 1.1, .22], ['#0b6b57', .35, .5, .4], ['#e6f5c8', .8, .9, .12], ['#00332c', .2, 1.3, .45],
    ];
    let raf = 0, base = '#00463c';
    const frame = (ms: number) => {
      const t = ms / 1000, w = c.width, h = c.height;
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      blobs.forEach(([col, sx, sy, a], i) => {
        const x = w * (.5 + .42 * Math.sin(t * .05 * sx + i * 1.7)), y = h * (.5 + .45 * Math.cos(t * .04 * sy + i * 2.3));
        const r = Math.max(w, h) * (.32 + .06 * Math.sin(t * .07 + i));
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, col + Math.round(a * 255).toString(16).padStart(2, '0'));
        g.addColorStop(1, col + '00');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      });
      if (!reduce.matches) raf = requestAnimationFrame(frame);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      c.width = Math.max(40, Math.round(c.clientWidth / 8));
      c.height = Math.max(30, Math.round(c.clientHeight / 8));
      base = getComputedStyle(c.parentElement!).backgroundColor;
      frame(performance.now());
    };
    const ro = new ResizeObserver(start);
    ro.observe(c);
    reduce.addEventListener('change', start);
    const dark = matchMedia('(prefers-color-scheme: dark)');
    dark.addEventListener('change', start);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); reduce.removeEventListener('change', start); dark.removeEventListener('change', start); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" />;
}
