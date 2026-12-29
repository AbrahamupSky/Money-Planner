'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { fDate, fDay, fMon, fMonth } from '@/lib/format';
import type { Point } from '@/lib/model';

const H = 230;
const AXIS = 'rgba(255,255,255,.7)';
const GRID = 'rgba(255,255,255,.12)';

/** Charts draw at the width they actually have. */
function useWidth() {
  const ref = useRef<SVGSVGElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
const scale = (min: number, max: number, top: number, bottom: number) =>
  (v: number) => top + (H - top - bottom) * (1 - (v - min) / (max - min || 1));
function ticks(min: number, max: number, n = 4) {
  const step0 = (max - min) / n, mag = 10 ** Math.floor(Math.log10(step0 || 1));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0) || step0 || 1;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9 && out.length < 12; v += step) out.push(v);
  return out;
}
function YAxis({ vals, y, L, w, money }: { vals: number[]; y: (v: number) => number; L: number; w: number; money: (n: number, whole?: boolean) => string }) {
  return <>{vals.map(v => (
    <g key={v}>
      <line x1={L} x2={w - 8} y1={y(v)} y2={y(v)} stroke={v === 0 ? 'rgba(255,255,255,.45)' : GRID} />
      <text x={L - 8} y={y(v) + 4} textAnchor="end" fill={AXIS}>{money(v, true)}</text>
    </g>
  ))}</>;
}

export function ProjectionChart({ pts }: { pts: Point[] }) {
  const { money } = useStore();
  const [ref, w] = useWidth();
  const gid = useId();
  const L = 58, R = 10, T = 14, B = 26;
  let body = null;
  if (w > 0 && pts.length > 1) {
    const vals = pts.map(p => p.bal);
    let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
    const pad = (hi - lo) * .08 || 100;
    if (lo < 0) lo -= pad;
    hi += pad;
    const x = (i: number) => L + ((w - L - R) * i) / (pts.length - 1), y = scale(lo, hi, T, B);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.bal).toFixed(1)}`).join('');
    const lowI = vals.indexOf(Math.min(...vals)), every = w < 500 ? 20 : 10, slot = (w - L - R) / pts.length;
    body = <>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6f5c8" stopOpacity=".35" />
          <stop offset="1" stopColor="#e6f5c8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <YAxis vals={ticks(lo, hi)} y={y} L={L} w={w} money={money} />
      {pts.map((p, i) => p.pay && (
        <g key={'p' + i}>
          <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="rgba(230,245,200,.5)" strokeDasharray="3 4" />
          <text x={x(i) + 4} y={T + 10} fill="#e6f5c8">Payday</text>
        </g>
      ))}
      {pts.map((p, i) => i % every === 0 && i < pts.length - 4 && (
        <text key={'x' + i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : 'middle'} fill={AXIS}>{i === 0 ? 'Today' : fDate(p.d)}</text>
      ))}
      <path d={`${line}L${x(pts.length - 1)},${H - B}L${L},${H - B}Z`} fill={`url(#${gid})`} />
      <path d={line} fill="none" stroke="#e6f5c8" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx={x(lowI)} cy={y(vals[lowI])} r="6" fill={vals[lowI] < 0 ? '#ff6f59' : '#fff'} stroke="#00463c" strokeWidth="2" />
      {pts.map((p, i) => (
        <rect key={'h' + i} x={x(i) - slot / 2} y={T} width={slot} height={H - T - B} fill="transparent">
          <title>{`${fDay(p.d)}: ${money(p.bal, true)}`}</title>
        </rect>
      ))}
    </>;
  }
  return <svg ref={ref} className="chart" viewBox={`0 0 ${w || 1} ${H}`} role="img" aria-label="Projected bank balance for the next 60 days">{body}</svg>;
}

export function DailyChart({ days, usual }: { days: { d: Date; v: number }[]; usual: number | null }) {
  const { money } = useStore();
  const [ref, w] = useWidth();
  const L = 48, R = 6, T = 12, B = 24, n = days.length;
  let body = null;
  if (w > 0 && n) {
    const hi = Math.max((usual ?? 0) * 1.3, ...days.map(x => x.v)) || 10, y = scale(0, hi, T, B), bw = (w - L - R) / n;
    body = <>
      <YAxis vals={ticks(0, hi, 3)} y={y} L={L} w={w} money={money} />
      {days.map((x, i) => {
        const top = y(x.v), isToday = i === n - 1;
        return (
          <g key={i}>
            <rect x={L + i * bw + bw * .15} y={top} width={bw * .7} height={Math.max(0, H - B - top)} rx="2" fill="#e6f5c8" opacity={isToday ? 1 : .55}>
              <title>{`${fDay(x.d)}: ${money(x.v)}${usual !== null && x.v > usual ? ', above your usual' : ''}`}</title>
            </rect>
            {(i % (w < 500 ? 10 : 5) === 0 || i === n - 1) && (
              <text x={L + i * bw + bw / 2} y={H - 6} textAnchor="middle" fill={AXIS}>{i === n - 1 ? 'Today' : fDate(x.d)}</text>
            )}
          </g>
        );
      })}
      {usual !== null && <line x1={L} x2={w - R} y1={y(usual)} y2={y(usual)} stroke="#fff" strokeWidth="1.5" strokeDasharray="6 5" />}
    </>;
  }
  return <svg ref={ref} className="chart" viewBox={`0 0 ${w || 1} ${H}`} role="img" aria-label="Spending per day for the last 30 days">{body}</svg>;
}

export function MonthsChart({ months }: { months: { m: Date; income: number; spent: number }[] }) {
  const { money } = useStore();
  const [ref, w] = useWidth();
  const L = 58, R = 6, T = 12, B = 24;
  let body = null;
  if (w > 0 && months.length) {
    const hi = (Math.max(...months.map(m => Math.max(m.income, m.spent))) || 10) * 1.08, y = scale(0, hi, T, B), gw = (w - L - R) / months.length;
    body = <>
      <YAxis vals={ticks(0, hi, 4)} y={y} L={L} w={w} money={money} />
      {months.map((m, i) => {
        const bw = Math.min(28, gw * .32), cx = L + gw * i + gw / 2;
        return (
          <g key={i}>
            <rect x={cx - bw - 2} y={y(m.income)} width={bw} height={H - B - y(m.income)} rx="4" fill="#e6f5c8">
              <title>{`${fMonth(m.m)} in: ${money(m.income, true)}`}</title>
            </rect>
            <rect x={cx + 2} y={y(m.spent)} width={bw} height={H - B - y(m.spent)} rx="4" fill="#fff" opacity=".6">
              <title>{`${fMonth(m.m)} out: ${money(m.spent, true)}`}</title>
            </rect>
            <text x={cx} y={H - 6} textAnchor="middle" fill={AXIS}>{fMon(m.m) + (i === months.length - 1 ? ' so far' : '')}</text>
          </g>
        );
      })}
    </>;
  }
  return <svg ref={ref} className="chart" viewBox={`0 0 ${w || 1} ${H}`} role="img" aria-label="Income and spending for each of the last six months">{body}</svg>;
}
