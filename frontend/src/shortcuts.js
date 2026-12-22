// The keys that work on every page: / or Ctrl+K (⌘K on a Mac) for the search,
// and ? for the list of controls. The two buttons in the page's head do the
// same. Both panels are read when first asked for.
//
// Keys of one character can be turned off in the list of controls (WCAG
// 2.1.4), for a reader who speaks to the computer and whose words arrive as
// keys. Ctrl+K works either way.

const OFF = 'pfv-single-keys';
export const singleKeys = {
  get on() { try { return localStorage.getItem(OFF) !== 'off'; } catch { return true; } },
  set on(yes) { try { if (yes) localStorage.removeItem(OFF); else localStorage.setItem(OFF, 'off'); } catch { /* it then lasts for this page only */ } },
};
/** Is the reader writing in a field? */
export const isTyping = (el) => Boolean(el?.matches?.('input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"]), textarea, select, [contenteditable=""], [contenteditable="true"]'));
/** Which panel a key asks for: 'find', 'controls' or null. */
export function wantedBy(e, { typing = false, single = true } = {}) {
  if (e.altKey) return null;
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'k') return 'find';
  if (e.metaKey || e.ctrlKey || typing || !single) return null;
  return e.key === '/' ? 'find' : e.key === '?' ? 'controls' : null;
}

export function startShortcuts({ navigate }) {
  // A page with a search of its own takes the request by preventDefault().
  function find() {
    if (!window.dispatchEvent(new CustomEvent('plectis:find', { cancelable: true }))) return;
    import('./views/finder.js').then((m) => m.openFinder({ navigate })).catch(() => navigate('/contracts'));
  }
  const controls = () => import('./views/controls-list.js').then((m) => m.openControls()).catch(() => {});
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || document.querySelector('dialog[open]') || document.documentElement.classList.contains('is-touring')) return;
    const what = wantedBy(e, { typing: isTyping(e.target), single: singleKeys.on });
    if (!what) return;
    e.preventDefault();
    if (what === 'find') find(); else controls();
  });
  // Fetched while the page is idle, so that words typed straight after opening the search are not lost.
  (window.requestIdleCallback ?? ((f) => setTimeout(f, 1200)))(() => { import('./views/finder.js').catch(() => {}); });
  document.querySelector('[data-open-find]')?.addEventListener('click', find);
  document.querySelector('[data-open-controls]')?.addEventListener('click', controls);
}
