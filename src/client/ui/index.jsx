/*! Button, Input, Checkbox, Tag, SegmentedFilter and the Select list are adapted from deepseek-ai/deepseek-harness
packages/client/ui-primitives (dsh-v0.2.1-rc.5).

MIT License

Copyright (c) 2026 DeepSeek

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE. */
import { forwardRef, useEffect, useReducer, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';

export { Icon };
export { Dialog } from './Dialog.jsx';
export { GlideList } from './GlideList.jsx';
export { Hint } from './Hint.jsx';
export { Select } from './Select.jsx';

const cx = (...names) => names.filter(Boolean).join(' ');

/** variant: primary | outline | ghost | link; size: md 32px | sm 28px. */
export const Button = forwardRef(function Button({ variant = 'outline', size = 'md', icon, className, children, ...rest }, ref) {
  return <button ref={ref} type="button" className={cx('jw-button', variant, size, className)} {...rest}>{icon && <Icon name={icon} />}{children}</button>;
});

/** A link to an outside page that sits among buttons. */
export function ButtonLink({ href, children }) {
  return <a className="jw-button outline md" href={href} target="_blank" rel="noreferrer">{children}</a>;
}

/** tone: neutral | success | info | warning | danger. */
export function Tag({ tone = 'neutral', className, children, ...rest }) {
  return <span className={cx('jw-tag', className)} data-tone={tone} {...rest}>{children}</span>;
}

export const Input = forwardRef(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx('jw-control', className)} {...rest} />;
});

export const TextArea = forwardRef(function TextArea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cx('jw-control jw-textarea', className)} {...rest} />;
});

export function Field({ label, className, children }) {
  return <label className={cx('jw-field', className)}><span>{label}</span>{children}</label>;
}

/** Icon-only button; the label is its accessible name and tooltip. */
export function IconButton({ label, className, ...rest }) {
  return <Button variant="ghost" className={cx('icon', className)} aria-label={label} title={label} {...rest} />;
}

/** Title row shared by all sections. `meta` sits beside the title, children are the page actions. */
export function PageHead({ title, meta, children }) {
  return <div className="page-head"><div className="page-title"><h2>{title}</h2>{meta}</div>{children && <div className="row-wrap page-actions">{children}</div>}</div>;
}

/** A titled block of one page. `aside` holds its actions. */
export function Panel({ title, hint, aside, className, children, ...rest }) {
  return <section className={cx('surface', className)} {...rest}>
    <header className="panel-head"><div className="row-wrap"><h3>{title}</h3>{hint}</div>{aside && <div className="row-wrap">{aside}</div>}</header>
    {children}
  </section>;
}

/** What an empty list means and, when there is one, the next step. */
export function Empty({ title, children }) {
  return <div className="empty"><p>{title}</p>{children}</div>;
}

/** Hidden file input; open it with `ref.current.click()`. */
export const FilePicker = forwardRef(function FilePicker({ onPick, ...rest }, ref) {
  return <input ref={ref} type="file" hidden {...rest} onChange={event => { const [file] = event.target.files; event.target.value = ''; if (file) onPick(file); }} />;
});

/** Text kept outside React state, so typing re-renders only the component that shows it. */
export function useDraftText(read, write) {
  const [, refresh] = useReducer(count => count + 1, 0);
  return { value: read(), onChange: event => { write(event.target.value); refresh(); } };
}

export function Checkbox({ checked, onChange, disabled, label, children }) {
  return <label className="jw-checkbox"><input type="checkbox" checked={checked} disabled={disabled} aria-label={label} onChange={event => onChange(event.target.checked)} />{children && <span>{children}</span>}</label>;
}

/** Any of a few short values, such as weekdays. @param items - [value, label]. */
export function ToggleChips({ label, items, value, onChange }) {
  return <div className="jw-chips" role="group" aria-label={label}>
    {items.map(([item, text]) => { const on = value.includes(item); return <button key={item} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter(other => other !== item) : [...value, item])}>{text}</button>; })}
  </div>;
}

/** One-of-many filter with counts. Buttons, not tabs: it narrows one list and owns no panels. */
export function SegmentedFilter({ label, items, value, onChange }) {
  return <div className="jw-segmented" role="group" aria-label={label}>
    {items.map(item => <button key={item.value} type="button" aria-pressed={item.value === value} onClick={() => onChange(item.value)}>{item.label}{item.count !== undefined && <span className="num">{item.count}</span>}</button>)}
  </div>;
}

export function Banner({ tone = 'warn', role = 'status', action, children, onClose }) {
  return <div className={cx('banner', tone)} role={role}>
    <span className="banner-main"><span className="dot banner-dot" /><span>{children}</span></span>
    {action}{onClose && <IconButton icon="close" size="sm" label="关闭提示" onClick={onClose} />}
  </div>;
}

/** A finished action, with at most one way back. Floats, so it never moves what the owner is reading. */
export function Toast({ label, onAction, children }) {
  return <div className="jw-toast" role="status"><span>{children}</span>{label && <button type="button" onClick={onAction}>{label}</button>}</div>;
}

/** Search text commits on every edit except while an IME is composing. */
export function SearchInput({ value, onChange, ...rest }) {
  const [text, setText] = useState(value), composing = useRef(false);
  useEffect(() => { if (!composing.current) setText(value); }, [value]);
  return <Input type="search" value={text} {...rest}
    onChange={event => { setText(event.target.value); if (!composing.current) onChange(event.target.value); }}
    onCompositionStart={() => { composing.current = true; }}
    onCompositionEnd={event => { composing.current = false; onChange(event.target.value); }} />;
}

/** Uncontrolled disclosure; `reveal` opens it once content needs attention and never closes it. */
export function Disclosure({ summary, reveal = false, className, children }) {
  const ref = useRef(null);
  useEffect(() => { if (reveal) ref.current.open = true; }, [reveal]);
  return <details ref={ref} className={className}><summary><Icon name="chevron" size={14} />{summary}</summary>{children}</details>;
}
