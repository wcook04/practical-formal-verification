// Random inputs tried on a changed function, as fast as this browser can.
// The loop itself is pure and is what break-race-worker.js runs; `race`
// is the page's handle on that worker.

import { compileBody, compileRules } from './instrument-check.js';

/** Even 32-bit numbers, quick: xorshift128 (Marsaglia 2003). */
export function randomWords(seed = [...crypto.getRandomValues(new Uint32Array(4))]) {
  let [a, b, c, d] = seed;
  if (!(a | b | c | d)) a = 1;
  return () => { let t = a ^ (a << 11); t ^= t >>> 8; a = b; b = c; c = d; d = (d ^ (d >>> 19) ^ t) >>> 0; return d; };
}

/**
 * trier(contract, changed, next) -> (n, kept) => null or the wrong input found,
 * as values in input order. Where the changed function gives the proved
 * function's answer every rule holds, so the rules run only where they differ.
 * `kept`, if given, receives the last inputs tried, for the picture.
 */
export function trier(contract, changed, next) {
  const now = compileBody(changed), proved = compileBody(contract), rules = compileRules(contract);
  const flags = contract.inputs.map((x) => x.type === 'bool'), E = new Array(flags.length).fill(0);
  let tried = 0;
  const run = (n, kept = null, keep = 0) => {
    for (let i = 0; i < n; i += 1) {
      for (let k = 0; k < E.length; k += 1) { const v = next(); E[k] = flags[k] ? v > 2147483647 : v; }
      tried += 1;
      if (i < keep) kept.push(E.slice());
      const r = now(E);
      if (r === proved(E)) continue;
      if (r === undefined || rules(E, r) >= 0) return E.slice();
    }
    return null;
  };
  return Object.assign(run, { count: () => tried });
}

/** Start the race. `tell({ tried, ms, points, found })` hears about 12 times a second. */
export function race({ text, helpers, changed, tell, fail }) {
  let worker = null;
  try {
    worker = new Worker(new URL('./break-race-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { tell(data); if (data.found) stop(); };
    worker.onerror = () => { stop(); fail?.(); };
    worker.postMessage({ text, helpers, changed });
  } catch { fail?.(); }
  function stop() { worker?.terminate(); worker = null; }
  return { stop, get running() { return Boolean(worker); } };
}
