// Routes, theme and navigation for the component explorer.
//
//   /                         the map of 88 programs
//   /guide                    how it works: one contract from Python to proof
//   /break?of=<name>&change=  change one symbol of a proved function and run its worked examples
//   /catalogue?q=&family=...  search and filters, paged from the API
//   /components/<organ_id>    one component: claim and limit first
//   /proofs/<proof_id>        one retained proof view
//   /contracts?q=&kind=...    every proved Rattle contract, searchable
//   /contracts/<name>         one Rattle contract (?from= the way back)
//   /coverage                 each measure with its denominator
//   /graph?type=&id=          one-hop related records, drawn and listed

import { at, routePath } from './base.js';
import { announce, clear, h } from './dom.js';
import { startShortcuts } from './shortcuts.js';
// Each route owns its data and labels. A catalogue visit does not download
// the map engine or wait for unrelated overview metadata.
const pages = {
  map: () => import('./views/explorer.js').then((m) => m.mountExplorer),
  catalogue: () => import('./views/catalogue.js').then((m) => m.mountCatalogue),
  component: () => import('./views/component.js').then((m) => m.mountComponent),
  proof: () => import('./views/proof.js').then((m) => m.mountProof),
  contracts: () => import('./views/contracts.js').then((m) => m.mountContracts),
  contract: () => import('./views/contract.js').then((m) => m.mountContract),
  coverage: () => import('./views/coverage.js').then((m) => m.mountCoverage),
  graph: () => import('./views/graph.js').then((m) => m.mountGraph),
  guide: () => import('./views/guide.js').then((m) => m.mountGuide),
  break: () => import('./views/break.js').then((m) => m.mountBreak),
};
// The title until a page names its own record.
const SITE = 'Practical formal verification';
const TITLES = {
  map: `${SITE} · Plectis`, guide: `How it works · ${SITE}`, break: `Break a proved function · ${SITE}`, catalogue: `Components · ${SITE}`, contracts: `Contracts · ${SITE}`,
  coverage: `Coverage · ${SITE}`, graph: `Linked records · ${SITE}`, missing: `No page here · ${SITE}`,
};

const main = document.getElementById('main');
let unmount = null;
let activeMount = null;
let renderRun = 0;

function route(url) {
  const path = routePath(url.pathname);
  const parts = path.split('/').filter(Boolean).map((s) => decodeURIComponent(s));
  if (path === '/') return { name: 'map', load: pages.map };
  if (parts[0] === 'guide' && parts.length === 1) return { name: 'guide', load: pages.guide };
  if (parts[0] === 'break' && parts.length === 1) return { name: 'break', load: pages.break };
  if (parts[0] === 'catalogue' && parts.length === 1) return { name: 'catalogue', load: pages.catalogue };
  if (parts[0] === 'components' && parts.length === 2) return { name: 'component', load: pages.component, id: parts[1] };
  if (parts[0] === 'proofs' && parts.length === 2) return { name: 'proof', load: pages.proof, id: parts[1] };
  if (parts[0] === 'contracts' && parts.length === 1) return { name: 'contracts', load: pages.contracts };
  if (parts[0] === 'contracts' && parts.length === 2) return { name: 'contract', load: pages.contract, id: parts[1] };
  if (parts[0] === 'coverage' && parts.length === 1) return { name: 'coverage', load: pages.coverage };
  if (parts[0] === 'graph' && parts.length === 1) return { name: 'graph', load: pages.graph };
  return { name: 'missing', load: async () => mountMissing };
}

function mountMissing(root) {
  root.append(h('div', { class: 'page' },
    h('h1', { class: 'page-title' }, 'No page here'),
    h('p', { class: 'page-lede' }, 'This address is not one of the explorer\'s pages. ', h('a', { href: '/', 'data-route': '' }, 'Open the map'), '.')));
  return () => {};
}

// Where the reader was on each page of the visit: how far down, and whatever
// a page keeps in ctx.memory (rows shown, rows open). Back restores both.
// The browser's own restoration runs before a page has drawn, so it is off.
const VISITS = 'plectis-visits';
try { history.scrollRestoration = 'manual'; } catch { /* the page then opens at the top */ }
let visits = {};
try { visits = JSON.parse(sessionStorage.getItem(VISITS) || '{}') || {}; } catch { visits = {}; }
const newKey = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
if (!history.state?.key) history.replaceState({ ...history.state, key: newKey() }, '');
let currentKey = history.state.key;
let shown = '';
const visit = (key) => (visits[key] ??= { y: 0, memory: {} });
function keepVisit() {
  visit(currentKey).y = Math.round(window.scrollY);
  const keys = Object.keys(visits);
  for (const old of keys.slice(0, Math.max(0, keys.length - 40))) delete visits[old];
  try { sessionStorage.setItem(VISITS, JSON.stringify(visits)); } catch { /* storage is optional */ }
}
window.addEventListener('pagehide', keepVisit);

async function render({ restore = false, moved = false } = {}) {
  const mine = ++renderRun;
  activeMount?.abort();
  const controller = new AbortController();
  activeMount = controller;
  if (unmount) { try { unmount(); } catch { /* a view that failed to mount has nothing to release */ } }
  unmount = null;
  const url = new URL(window.location.href);
  const r = route(url);
  shown = url.pathname + url.search;
  if (TITLES[r.name]) document.title = TITLES[r.name];
  // The old page's height stays until the new one has drawn, so nothing jumps.
  main.style.minHeight = moved && r.name !== 'map' ? `${Math.min(main.offsetHeight, 4 * window.innerHeight)}px` : '';
  document.documentElement.classList.toggle('is-explorer', r.name === 'map');
  const section = { component: 'catalogue', contract: 'contracts' }[r.name] || r.name;
  for (const link of document.querySelectorAll('[data-nav]')) {
    const current = link.getAttribute('data-nav') === section;
    if (current) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  }
  clear(main).append(h('div', { class: 'page route-loading', role: 'status' }, 'Loading the page…'));
  try {
    const mount = await r.load();
    // Dynamic imports cannot be aborted. Check ownership before the imported
    // page can append DOM, start a request or install event listeners.
    if (mine !== renderRun || controller.signal.aborted) return;
    clear(main);
    const dispose = (await mount(main, { id: r.id, url, navigate, signal: controller.signal, memory: visit(currentKey).memory, pushPlace })) || null;
    if (mine !== renderRun) { dispose?.(); return; }
    unmount = dispose;
    try { sessionStorage.removeItem('plectis-module-refresh'); } catch { /* storage is optional */ }
    main.style.minHeight = '';
    if (r.name === 'map') { /* the map reads its own address */ } else if (restore) window.scrollTo(0, visit(currentKey).y);
    else if (url.hash) revealHash(url.hash);
    if (moved) {
      // A new page is announced, and the next Tab starts at its top.
      announce(document.title.split(' · ')[0]);
      if (!main.contains(document.activeElement)) main.focus({ preventScroll: true });
    }
  } catch (error) {
    if (mine !== renderRun || controller.signal.aborted) return;
    main.style.minHeight = '';
    // The reader gets a plain message; the console keeps the real error.
    console.error('The page could not be drawn:', error);
    controller.abort();
    if (await refreshStaleModules(error)) return;
    clear(main).append(h('div', { class: 'page', role: 'alert' },
      h('h1', { class: 'page-title' }, 'This page could not be drawn'),
      h('p', { class: 'page-lede' }, 'Something went wrong while drawing it. Reload to try again.'),
      h('button', { type: 'button', class: 'btn', onclick: () => window.location.reload() }, 'Reload')));
  }
}

// Just after a new version is published, a browser can hold some script
// files from the old version and some from the new, and the two do not fit:
// an import names something the old file lacks. Fetch every script this
// page has loaded afresh, past the browser's cache, and reload. At most
// three times a visit, so a real fault still reaches the message above.
const STALE = /does not provide an export|dynamically imported module|error loading dynamically|Importing a module script failed/i;
async function refreshStaleModules(error) {
  if (!STALE.test(String(error?.message || error))) return false;
  let tries = 0;
  try { tries = Number(sessionStorage.getItem('plectis-module-refresh') || 0); } catch { return false; }
  if (tries >= 3) return false;
  try { sessionStorage.setItem('plectis-module-refresh', String(tries + 1)); } catch { return false; }
  const scripts = [...new Set(performance.getEntriesByType('resource').map((e) => e.name.split('?')[0])
    .filter((name) => name.startsWith(window.location.origin) && /\/src\/.*\.js$/.test(name)))];
  await Promise.all(scripts.map((name) => fetch(name, { cache: 'reload' }).catch(() => null)));
  window.location.reload();
  return true;
}

// A page that was opened at an anchor (a contract's row, a shared host)
// scrolls to it once the page has drawn, and opens it if it folds.
function revealHash(hash) {
  if (!hash || hash.length < 2) return;
  let target = null;
  try { target = document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return; }
  if (!target) return;
  for (let el = target; el; el = el.parentElement) if (el.tagName === 'DETAILS') el.open = true;
  target.scrollIntoView({ block: 'start' });
  const focusable = target.tagName === 'DETAILS' ? target.querySelector('summary') : target;
  focusable.focus?.({ preventScroll: true });
}

/**
 * A new address for a place inside the page now shown (a level of the map),
 * with its own step in the history. Back to it, or from it, arrives as a
 * cancelable `plectis:place` event on window: a page that calls
 * preventDefault() has moved there itself; otherwise it is drawn again.
 */
function pushPlace(href) {
  const url = new URL(at(href), window.location.href);
  if (url.href === window.location.href) return;
  keepVisit();
  currentKey = newKey();
  history.pushState({ key: currentKey }, '', url.href);
  shown = url.pathname + url.search;
}

export function navigate(href, { replace = false } = {}) {
  const url = new URL(at(href), window.location.href);
  if (url.origin !== window.location.origin) { window.location.href = url.href; return; }
  // A link to a place on this page moves there and leaves the page as it is.
  if (!replace && url.hash && url.pathname + url.search === shown && !document.documentElement.classList.contains('is-explorer')) {
    if (url.href !== window.location.href) { keepVisit(); currentKey = newKey(); history.pushState({ key: currentKey }, '', url.href); }
    revealHash(url.hash);
    return Promise.resolve();
  }
  if (replace) history.replaceState(history.state, '', url.href);
  else { keepVisit(); currentKey = newKey(); history.pushState({ key: currentKey }, '', url.href); }
  const pending = render({ moved: true });
  if (!url.hash) window.scrollTo(0, 0);
  return pending;
}

document.addEventListener('click', (event) => {
  const a = event.target instanceof Element ? event.target.closest('a[data-route]') : null;
  if (!a || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const url = new URL(a.getAttribute('href'), window.location.href);
  if (url.origin !== window.location.origin) return;
  event.preventDefault();
  navigate(url.href);
});
// Back and Forward between two places on one page only move; between two
// pages they draw the other page and put the reader back where they were.
window.addEventListener('popstate', () => {
  if (!history.state?.key) history.replaceState({ ...history.state, key: newKey() }, '');
  const next = history.state.key;
  if (next !== currentKey) { keepVisit(); currentKey = next; }
  const url = new URL(window.location.href);
  if (url.pathname + url.search === shown && !document.documentElement.classList.contains('is-explorer')) {
    if (visits[next]) window.scrollTo(0, visits[next].y); else revealHash(url.hash);
    return;
  }
  if (url.pathname + url.search === shown && !window.dispatchEvent(new CustomEvent('plectis:place', { cancelable: true }))) return;
  render({ restore: Boolean(visits[next]), moved: true });
});
document.querySelector('.skip-link')?.addEventListener('click', (event) => {
  event.preventDefault();
  main.focus({ preventScroll: true });
  main.scrollIntoView({ block: 'start' });
});

// The theme switch remembers only a real choice (public-web-design skill):
// picking the system's own scheme clears the stored preference.
const toggle = document.querySelector('[data-theme-toggle]');
function syncToggle() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  toggle.setAttribute('aria-checked', dark ? 'true' : 'false');
}
toggle.addEventListener('click', () => {
  const dark = document.documentElement.getAttribute('data-theme') !== 'dark';
  const root = document.documentElement;
  root.classList.add('theme-switching');
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  try {
    if (dark === systemDark) localStorage.removeItem('plectis-theme'); else localStorage.setItem('plectis-theme', dark ? 'dark' : 'light');
  } catch { /* storage may be unavailable; the choice still applies to this page */ }
  syncToggle();
  document.dispatchEvent(new CustomEvent('plectis:theme'));
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
});
syncToggle();
startShortcuts({ navigate });

// The selected view loads its own snapshot or catalogue metadata. A reload
// puts the reader back where they were.
render({ restore: Boolean(visits[currentKey]?.y) });
