'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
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
  const [menu, setMenu] = useState(false);

  // On phones the page links sit behind one Menu button; it closes on navigation and on Escape.
  useEffect(() => { setMenu(false); }, [path]);
  useEffect(() => {
    if (!menu) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [menu]);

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
      tx.kind === 'income' ? `Added ${money(tx.amount)} income` : `${tx.desc}, ${money(tx.amount)}, added to ${b?.name || 'Uncategorised'}`,
      () => update(d => { d.tx = d.tx.filter(t => t.id !== tx.id); }),
    );
  };

  return (
    <>
      <header className="band">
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
            <button className="icon-btn menu-btn" aria-expanded={menu} aria-controls="nav" onClick={() => setMenu(m => !m)}>
              <Icon name="menu" />Menu
            </button>
            <nav id="nav" aria-label="Pages" className={menu ? 'open' : undefined}>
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
