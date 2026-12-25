import { useEffect, useId, useRef } from 'react';
import { Icon } from './Icon.jsx';

const GAP = 6, MARGIN = 12;

/**
 * Secondary explanation behind an information icon. Opens on hover, click, touch or Enter,
 * in the browser's top layer, so it neither reflows the page nor gets clipped.
 * @param props.label - what the explanation is about; also the button's accessible name.
 */
export function Hint({ label, children }) {
  const id = useId(), trigger = useRef(null), box = useRef(null);

  function show() {
    const tip = box.current;
    if (tip.matches(':popover-open')) return;
    tip.showPopover();
    const anchor = trigger.current.getBoundingClientRect(), below = anchor.bottom + GAP;
    tip.style.left = Math.max(MARGIN, Math.min(anchor.left + anchor.width / 2 - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - MARGIN)) + 'px';
    tip.style.top = (below + tip.offsetHeight + MARGIN > innerHeight ? Math.max(MARGIN, anchor.top - GAP - tip.offsetHeight) : below) + 'px';
  }
  const hide = () => { if (box.current?.matches(':popover-open')) box.current.hidePopover(); };

  useEffect(() => {
    const root = trigger.current.getRootNode();
    root.addEventListener('scroll', hide, true); window.addEventListener('resize', hide);
    return () => { root.removeEventListener('scroll', hide, true); window.removeEventListener('resize', hide); };
  }, []);

  return <>
    <button ref={trigger} type="button" className="jw-hint" aria-label={label} aria-describedby={id} onClick={show} onBlur={hide}
      onPointerEnter={event => { if (event.pointerType === 'mouse') show(); }} onPointerLeave={event => { if (event.pointerType === 'mouse') hide(); }}><Icon name="info" size={14} /></button>
    <span ref={box} id={id} className="jw-hint-box" popover="auto">{children}</span>
  </>;
}
