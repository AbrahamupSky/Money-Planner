'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { State } from './types';
import { applyPaydays, emptyState } from './model';
import { moneyFormatter, type Money } from './format';

const KEY = 'money-planner:v1';

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && s.v === 1) {
      s.challenge ??= { picked: {} }; // planners saved before the extra savings page
      return s as State;
    }
  } catch { /* fall through to a fresh planner */ }
  return emptyState();
}
function persist(s: State) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or blocked: keep in memory */ }
}

interface Store {
  state: State;
  /** Change state through a recipe that mutates a copy. */
  update: (recipe: (draft: State) => void) => void;
  replace: (next: State) => void;
  money: Money;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null);

  useEffect(() => {
    const s = load();
    if (applyPaydays(s)) persist(s);
    setState(s);
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) setState(load()); };
    addEventListener('storage', onStorage);
    return () => removeEventListener('storage', onStorage);
  }, []);

  const update = useCallback((recipe: (d: State) => void) => {
    setState(prev => {
      if (!prev) return prev;
      const draft = structuredClone(prev);
      recipe(draft);
      persist(draft);
      return draft;
    });
  }, []);

  const replace = useCallback((next: State) => { persist(next); setState(next); }, []);
  const currency = state?.settings.currency ?? 'USD';
  const money = useMemo(() => moneyFormatter(currency), [currency]);

  // localStorage exists only in the browser, so the app renders after it has loaded.
  if (!state) return <div className="boot" aria-busy="true" />;
  return <Ctx.Provider value={{ state, update, replace, money }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
