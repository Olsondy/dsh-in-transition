import { useEffect, useReducer, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Shell } from './Shell.jsx';
import { mountWorkbench } from './workbench.js';
import workbenchCss from './styles/workbench.css';
import uiCss from './styles/ui.css';
import jobsCss from './styles/jobs.css';

/** Isolates the workbench styles from DSH in a shadow root and renders the shell into it. */
export function App({ ctx }) {
  const host = useRef(null);
  const [mounted, setMounted] = useState(null), [, refresh] = useReducer(count => count + 1, 0);
  useEffect(() => {
    const shadow = host.current.shadowRoot || host.current.attachShadow({ mode: 'open' });
    const style = document.createElement('style'), root = document.createElement('div');
    style.textContent = [workbenchCss, uiCss, jobsCss].join('\n');
    root.className = 'jw-v2-mount';
    shadow.replaceChildren(style, root);
    // String pages read the DOM right after render(), so an update must be committed on return.
    let ready = false;
    const workbench = mountWorkbench(root, ctx, () => { if (ready) flushSync(refresh); });
    setMounted({ root, workbench }); ready = true;
    return () => { ready = false; workbench.dispose(); setMounted(null); };
  }, [ctx]);
  return <div ref={host} className="jw-v2-host" style={{ height: '100%', minHeight: 0, minWidth: 0 }}>{mounted && createPortal(<Shell workbench={mounted.workbench} />, mounted.root)}</div>;
}
