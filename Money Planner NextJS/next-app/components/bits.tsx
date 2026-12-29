'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useStore } from '@/lib/store';
import { togglePaid, type Due } from '@/lib/model';
import { iso, today } from '@/lib/dates';
import { fDay } from '@/lib/format';
import { useUI } from './ui';

export const Bar = ({ p, color }: { p: number; color: string }) => (
  <div className="bar"><i style={{ width: `${p}%`, background: color }} /></div>
);

export function Ring({ p, color, size = 64 }: { p: number; color: string; size?: number }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r, m = size / 2;
  return (
    <svg className="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={m} cy={m} r={r} fill="none" stroke="var(--soft)" strokeWidth="8" />
      <circle cx={m} cy={m} r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
        strokeDasharray={`${(c * p) / 100} ${c}`} transform={`rotate(-90 ${m} ${m})`} />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize="14" fontWeight="500" fill="currentColor">{Math.round(p)}%</text>
    </svg>
  );
}

/** A bill or debt payment with a tick box that marks it paid. */
export function BillRow({ x }: { x: Due }) {
  const { update, money } = useStore();
  const ui = useUI();
  const due = iso(x.date), late = !x.paid && x.date < today();
  const toggle = () => {
    update(d => { togglePaid(d, x.id, due); });
    if (!x.paid) ui.toast(`${x.name} marked paid`);
  };
  return (
    <label className={`row ${x.paid ? 'paid' : ''}`}>
      <input type="checkbox" className="check" checked={x.paid} onChange={toggle} aria-label={`Mark ${x.name} paid`} />
      <span className="main">
        <b><span className="name">{x.name}</span>{x.kind === 'debt' && <span className="tag">Debt</span>}{late && <span className="tag late">Overdue</span>}</b>
        <small>{x.paid ? 'Paid' : 'Due'} {fDay(x.date)}</small>
      </span>
      <span className="amt">{money(x.amount)}</span>
    </label>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="empty"><p>{children}</p>{action && <div className="btns center">{action}</div>}</div>;
}

export function CardHead({ title, href, link }: { title: string; href?: string; link?: string }) {
  return <div className="card-head"><h3>{title}</h3>{href && <Link href={href}>{link}</Link>}</div>;
}
