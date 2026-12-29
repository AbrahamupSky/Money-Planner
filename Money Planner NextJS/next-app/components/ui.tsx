'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Icon } from './icons';

export interface Field {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'select' | 'color';
  value?: string | number;
  options?: [string, string][];
  min?: number;
  max?: number;
  step?: number | 'any';
  optional?: boolean;
  placeholder?: string;
  hint?: string;
  /** Show the field only while another (select) field has this value. */
  showIf?: { field: string; value: string };
}
export type Values = Record<string, string | number>;
export interface FormOpts {
  title: string;
  text?: string;
  fields?: Field[];
  submit?: string;
  /** Return a message to keep the dialog open and show it. */
  onSubmit: (v: Values) => string | void;
  onDelete?: () => void;
}

interface UI {
  openForm: (o: FormOpts) => void;
  openCustom: (node: ReactNode) => void;
  close: () => void;
  toast: (msg: string, undo?: () => void) => void;
}
const Ctx = createContext<UI | null>(null);
export const useUI = () => {
  const ui = useContext(Ctx);
  if (!ui) throw new Error('useUI outside UIProvider');
  return ui;
};

type Open = { seq: number; form?: FormOpts; custom?: ReactNode } | null;

export function UIProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open>(null);
  const [toastState, setToast] = useState<{ msg: string; undo?: () => void; n: number } | null>(null);
  const seq = useRef(0);
  const dlg = useRef<HTMLDialogElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const openForm = useCallback((form: FormOpts) => setOpen({ seq: ++seq.current, form }), []);
  const openCustom = useCallback((custom: ReactNode) => setOpen({ seq: ++seq.current, custom }), []);
  const close = useCallback(() => setOpen(null), []);
  const toast = useCallback((msg: string, undo?: () => void) => {
    setToast({ msg, undo, n: Date.now() });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const submit = (e: FormEvent<HTMLFormElement>, f: FormOpts, mySeq: number) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget), v: Values = {};
    for (const x of f.fields || []) {
      const raw = String(fd.get(x.name) ?? '').trim();
      v[x.name] = x.type === 'number' ? Number(raw) : raw;
    }
    const err = f.onSubmit(v);
    if (err) { toast(err); return; }
    if (seq.current === mySeq) close(); // a follow-up dialog may have opened
  };

  return (
    <Ctx.Provider value={{ openForm, openCustom, close, toast }}>
      {children}
      <dialog ref={dlg} onClose={() => setOpen(null)}>
        {open?.custom}
        {open?.form && (
          <form key={open.seq} className="form" onSubmit={e => submit(e, open.form!, open.seq)}>
            <h2>{open.form.title}</h2>
            {open.form.text && <p className="muted">{open.form.text}</p>}
            <FormFields fields={open.form.fields || []} />
            <div className="form-actions">
              {open.form.onDelete && (
                <button type="button" className="btn danger" onClick={open.form.onDelete}><Icon name="trash" />Delete</button>
              )}
              <span className="spacer" />
              <button type="button" className="btn" onClick={close}>Cancel</button>
              <button className="btn primary">{open.form.submit || 'Save'}</button>
            </div>
          </form>
        )}
      </dialog>
      <div id="toast" className={toastState ? 'on' : ''} role="status" aria-live="polite">
        {toastState && <span>{toastState.msg}</span>}
        {toastState?.undo && (
          <button type="button" onClick={() => { toastState.undo!(); setToast(null); }}>Undo</button>
        )}
      </div>
    </Ctx.Provider>
  );
}

function FormFields({ fields }: { fields: Field[] }) {
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(
    fields.filter(f => f.type === 'select').map(f => [f.name, String(f.value ?? f.options?.[0]?.[0] ?? '')]),
  ));
  return <>{fields.filter(f => !f.showIf || vals[f.showIf.field] === f.showIf.value).map(f => (
    <FieldView key={f.name} f={f} onSelect={v => setVals(x => ({ ...x, [f.name]: v }))} />
  ))}</>;
}

export function FieldView({ f, onSelect }: { f: Field; onSelect?: (v: string) => void }) {
  const id = 'f-' + f.name;
  return (
    <label className="field" htmlFor={id}>
      <span>{f.label}</span>
      {f.type === 'select' ? (
        <select id={id} name={f.name} defaultValue={f.value === undefined ? undefined : String(f.value)} onChange={e => onSelect?.(e.target.value)}>
          {f.options!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      ) : (
        <input
          id={id}
          name={f.name}
          type={f.type || 'text'}
          defaultValue={f.value === undefined ? '' : String(f.value)}
          step={f.type === 'number' ? (f.step ?? 'any') : undefined}
          min={f.min}
          max={f.max}
          required={!f.optional}
          placeholder={f.placeholder}
          className={f.type === 'color' ? 'color' : undefined}
        />
      )}
      {f.hint && <small className="muted">{f.hint}</small>}
    </label>
  );
}
