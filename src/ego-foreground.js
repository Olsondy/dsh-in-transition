/** Bring a page forward. `Page.bringToFront` alone leaves a minimized Ego window minimized and without focus. */
export async function bringForward(page) {
  const window = await page.cdp('Browser.getWindowForTarget').catch(() => null);
  if (window?.bounds?.windowState === 'minimized') await page.cdp('Browser.setWindowBounds', { windowId: window.windowId, bounds: { windowState: 'normal' } });
  await page.cdp('Page.bringToFront');
}

/** The same helper for scripts that are sent to Ego as text. */
export const importBringForward = `const {bringForward}=await import(${JSON.stringify(import.meta.url)});`;
