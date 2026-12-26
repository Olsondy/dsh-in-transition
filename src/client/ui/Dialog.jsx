import { useId, useLayoutEffect, useRef } from 'react';

/**
 * A decision that must be made before anything else on the page. Focus stays inside, Escape means `onClose`,
 * and it opens on its heading so that Enter never confirms by accident.
 */
export function Dialog({ title, onClose, children, actions }) {
  const box = useRef(null), heading = useRef(null), id = useId();
  // Closed while still in the page, so the browser gives focus back to where it was.
  useLayoutEffect(() => { const node = box.current; node.showModal(); heading.current.focus(); return () => node.close(); }, []);
  return <dialog ref={box} className="jw-dialog" aria-labelledby={id} onCancel={event => { event.preventDefault(); onClose(); }}>
    <h3 ref={heading} id={id} tabIndex={-1}>{title}</h3>
    {children}
    <div className="jw-dialog-actions">{actions}</div>
  </dialog>;
}
