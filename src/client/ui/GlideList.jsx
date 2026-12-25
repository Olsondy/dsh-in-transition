import { useLayoutEffect, useRef } from 'react';

/** A scrolling list whose single hover surface slides from row to row. Rows are the `.glide-row` elements inside. */
export function GlideList({ className = '', children }) {
  const box = useRef(null), glide = useRef(null), mouse = useRef(null);
  function follow(target) {
    const surface = glide.current, row = target?.closest?.('.glide-row');
    // Between two rows the surface stays; outside the list it fades.
    if (!row) { if (!target?.closest?.('ul')) surface.classList.remove('on', 'moving'); return; }
    // The first row it appears on is not slid to from an older place.
    surface.classList.toggle('moving', surface.classList.contains('on'));
    surface.style.transform = `translateY(${row.offsetTop}px)`; surface.style.height = row.offsetHeight + 'px';
    surface.classList.add('on');
  }
  // Rows may move under a resting pointer.
  useLayoutEffect(() => { if (mouse.current) follow(box.current.getRootNode().elementFromPoint?.(...mouse.current)); });
  const track = event => { if (event.pointerType === 'mouse') { mouse.current = [event.clientX, event.clientY]; follow(event.target); } };
  return <div ref={box} className={'glide-list ' + className} onPointerOver={track} onPointerMove={event => { if (event.pointerType === 'mouse') mouse.current = [event.clientX, event.clientY]; }} onPointerLeave={() => { mouse.current = null; follow(null); }}>
    <div ref={glide} className="glide" /><ul>{children}</ul>
  </div>;
}
