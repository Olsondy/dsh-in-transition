import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';

const GAP = 4, MARGIN = 12;

/**
 * Single choice from a short list, drawn like the DSH menu. The list opens in the
 * browser's top layer, so scrolling panes never clip it; focus stays on the trigger.
 * @param props.options - [value, label, group?][]; a heading is drawn where the group changes
 * @param props.text - trigger text, when it should be shorter than the chosen option
 * @param props.placeholder - trigger text while no option matches the value.
 */
export function Select({ options, value, onChange, placeholder, text, disabled, className, 'aria-label': label }) {
  const id = useId(), trigger = useRef(null), list = useRef(null);
  const [open, setOpen] = useState(false), [active, setActive] = useState(-1);
  const selected = options.findIndex(option => option[0] === value);

  const toggled = useRef(null);
  toggled.current = onToggle;
  useEffect(() => {
    const box = list.current;
    // The browser pairs the two: a click toggles, Escape and outside presses dismiss.
    trigger.current.popoverTargetElement = box;
    // React 18 delivers onToggle only for <details>. The list stays unseen until it is placed.
    const before = event => { box.style.visibility = event.newState === 'open' ? 'hidden' : ''; }, after = event => toggled.current(event);
    box.addEventListener('beforetoggle', before); box.addEventListener('toggle', after);
    return () => { box.removeEventListener('beforetoggle', before); box.removeEventListener('toggle', after); };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = event => { if (!list.current?.contains(event.target)) list.current?.hidePopover(); };
    const root = trigger.current.getRootNode();
    root.addEventListener('scroll', close, true); window.addEventListener('resize', close);
    return () => { root.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [open]);

  useEffect(() => { if (open) list.current.querySelectorAll('[role="option"]')[active]?.scrollIntoView({ block: 'nearest' }); }, [open, active]);

  // A control disabled by a running operation must not keep an open list.
  useEffect(() => { if (disabled && list.current.matches(':popover-open')) list.current.hidePopover(); }, [disabled]);

  function onToggle(event) {
    const opening = event.newState === 'open';
    setOpen(opening);
    if (!opening) return;
    setActive(Math.max(0, selected));
    const anchor = trigger.current.getBoundingClientRect(), box = list.current;
    box.style.minWidth = anchor.width + 'px'; box.style.maxHeight = '';
    const below = innerHeight - anchor.bottom - GAP - MARGIN, above = anchor.top - GAP - MARGIN, up = box.offsetHeight > below && above > below;
    box.style.maxHeight = Math.min(320, up ? above : below) + 'px';
    box.style.left = Math.max(MARGIN, Math.min(anchor.left, innerWidth - box.offsetWidth - MARGIN)) + 'px';
    box.style.top = (up ? anchor.top - GAP - box.offsetHeight : anchor.bottom + GAP) + 'px';
    box.style.visibility = '';
  }

  function choose(index) {
    list.current.hidePopover();
    if (options[index] && options[index][0] !== value) onChange(options[index][0]);
  }

  function onKeyDown(event) {
    const last = options.length - 1, { key } = event;
    if (!open) {
      if (key === 'ArrowDown' || key === 'ArrowUp') { event.preventDefault(); list.current.showPopover(); }
      return;
    }
    const next = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last }[key];
    if (next !== undefined) { event.preventDefault(); setActive(next); }
    else if (key === 'Enter' || key === ' ') { event.preventDefault(); choose(active); }
    else if (key === 'Tab') list.current.hidePopover();
  }

  return <>
    <button ref={trigger} type="button" role="combobox" className={['jw-control jw-select', className].filter(Boolean).join(' ')} disabled={disabled}
      aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={id} aria-activedescendant={open ? id + active : undefined} onKeyDown={onKeyDown}>
      <span>{text ?? options[selected]?.[1] ?? placeholder}</span><Icon name="chevron" size={14} />
    </button>
    {/* preventDefault keeps an enclosing <label> from passing the click on to the trigger. */}
    <div ref={list} id={id} className="jw-menu" role="listbox" aria-label={label} popover="auto" onClick={event => event.preventDefault()}>
      {options.map(([key, name, group], index) => <Fragment key={key}>{group && group !== options[index - 1]?.[2] && <div className="jw-menu-group" role="presentation">{group}</div>}<div id={id + index} role="option" aria-selected={index === selected} className={index === active ? 'active' : undefined}
        onPointerMove={() => setActive(index)} onPointerDown={event => event.preventDefault()} onClick={() => choose(index)}>
        <span>{name}</span>{index === selected && <Icon name="check" size={14} />}
      </div></Fragment>)}
    </div>
  </>;
}
