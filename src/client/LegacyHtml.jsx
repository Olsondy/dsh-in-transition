import { useLayoutEffect, useRef } from 'react';

const KEYS = ['data-input', 'data-action', 'data-change'];

/**
 * Hosts markup from pages not yet migrated to React. Each render replaces the markup,
 * then restores focus, caret, inner scroll offsets and opened sections. Its controls are
 * handled by the delegated listeners in workbench.js. Remove with the last string page.
 */
export function LegacyHtml({ html, afterWrite }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const box = ref.current, active = box.getRootNode().activeElement, focused = box.contains(active) ? active : null;
    const key = focused && KEYS.find(name => focused.hasAttribute(name)), value = key && focused.getAttribute(key);
    const caret = key === 'data-input' && typeof focused.selectionStart === 'number' ? [focused.selectionStart, focused.selectionEnd] : null;
    const scroller = box.closest('#main-scroll'), top = scroller?.scrollTop;
    const offsets = new Map([...box.querySelectorAll('[data-scroll-keep]')].map(el => [el.dataset.scrollKeep, el.scrollTop]));
    const opened = new Set([...box.querySelectorAll('details[data-keep][open]')].map(el => el.dataset.keep));
    box.innerHTML = html;
    for (const el of box.querySelectorAll('details[data-keep]')) if (opened.has(el.dataset.keep)) el.open = true;
    afterWrite?.(box);
    if (key) {
      const next = [...box.querySelectorAll('[' + key + ']')].find(el => el.getAttribute(key) === value);
      next?.focus({ preventScroll: true });
      if (caret) next?.setSelectionRange(...caret);
    }
    if (scroller) scroller.scrollTop = top;
    for (const el of box.querySelectorAll('[data-scroll-keep]')) el.scrollTop = offsets.get(el.dataset.scrollKeep) || 0;
  });
  return <div ref={ref} />;
}
