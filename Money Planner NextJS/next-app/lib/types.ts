export type Kind = 'spend' | 'income' | 'bill' | 'save';

export interface Tx {
  id: string;
  kind: Kind;
  date: string; // YYYY-MM-DD, local
  desc: string;
  amount: number;
  budget?: string; // spend
  ref?: string; // bill/debt id (bill), goal id (save)
  due?: string; // bill: the due date this payment covers
  principal?: number; // bill paid against a debt
  period?: string; // save: pay period it was set aside for
}

export interface Budget { id: string; name: string; amount: number; keywords: string[]; color: string }
export interface Bill {
  id: string; name: string; amount: number;
  dueDay: number; // monthly bills: day of the month
  freq?: 'monthly' | 'days'; // missing = monthly (bills saved before this option)
  every?: number; // 'days': repeats every this many days
  anchor?: string; // 'days': one known due date, YYYY-MM-DD
}
export interface Debt { id: string; name: string; balance: number; apr: number; payment: number; dueDay: number }
export interface Goal { id: string; name: string; target: number; start: number; perPay: number; color: string }

export interface Settings {
  currency: string;
  payFreq: 'monthly' | 'days';
  payDay: number; // monthly: day of month
  payEvery: number; // days: interval
  payAnchor: string; // days: any known payday
  payAmount: number;
  opening: number; // balance before any recorded transaction
  lastPay: string; // last date pay was added automatically
  setup: boolean;
}

export interface State {
  v: 1;
  settings: Settings;
  budgets: Budget[];
  bills: Bill[];
  debts: Debt[];
  goals: Goal[];
  tx: Tx[];
  /** Extra savings grid: number picked → date it was saved (YYYY-MM-DD). */
  challenge: { picked: Record<string, string> };
}
