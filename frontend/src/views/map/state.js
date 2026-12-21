// What the map page is showing, as plain data, and what one press of Escape
// undoes. No DOM here: tests/map-page.test.mjs runs it in Node.

/** The chosen thing's key in an address ("#o=comp%3Aid"), or ''. */
export function keyInHash(hash) {
  const m = /^#o=([^&]+)/.exec(String(hash || ''));
  if (!m) return '';
  try { return decodeURIComponent(m[1]); } catch { return ''; }
}
export const hashFor = (key) => (key ? `#o=${encodeURIComponent(key)}` : '');
/** The way back to the map with this choice: the ?from= value pages read. */
export const mapBack = (key) => `/${hashFor(key)}`;

/** The page's own address for a state: search words in the query, the place in the hash. */
export function addressFor(url, { query = '', hash = '' }) {
  const next = new URL(url);
  if (query.trim()) next.searchParams.set('q', query.trim()); else next.searchParams.delete('q');
  next.searchParams.delete('family');
  next.hash = hash;
  return next;
}

/**
 * The one thing Escape undoes, newest first: the words in the search box,
 * the card at the side, a lit kind, then the drawing itself, one level up.
 * Null when there is nothing left to undo.
 */
export function stepBack(s) {
  if (s.query) return 'query';
  if (s.side?.length) return 'side';
  if (s.kind) return 'kind';
  if (s.place && s.place.level !== 'whole') return 'up';
  if (s.fitted === false) return 'camera';
  return null;
}

/** Things explained in the card at the side, because the drawing has no level for them. */
export const SIDE_TYPES = new Set(['rule', 'core', 'kernel']);
/**
 * The cards behind the one shown. A thing opened from a card goes on top; a
 * thing picked on the drawing starts again; one already open is returned to.
 */
export function nextSide(stack, entry, from) {
  if (from === 'map') return [entry];
  const at = stack.indexOf(entry);
  return at >= 0 ? stack.slice(0, at + 1) : [...stack, entry].slice(-12);
}

/** Where a key stands on the drawing, for an engine that does not say: { level, family, comp, contract, trail }. */
export function placeFor(o) {
  const whole = { level: 'whole', family: null, comp: null, contract: null, line: null, trail: [] };
  if (!o) return whole;
  const comp = o.comp || null;
  const family = o.type === 'family' ? o.id : comp?.family || null;
  if (o.type === 'family') return { ...whole, level: 'family', family, trail: [{ key: o.key, level: 'family' }] };
  if (o.type === 'component') return { ...whole, level: 'program', family, comp: comp.id, trail: [{ key: `family:${family}`, level: 'family' }, { key: o.key, level: 'program' }] };
  if (o.type === 'contract') return { ...whole, level: 'contract', family, comp: comp?.id || null, contract: o.id,
    trail: [...(comp ? [{ key: `family:${family}`, level: 'family' }, { key: `comp:${comp.id}`, level: 'program' }] : [{ key: `host:${o.host.id}`, level: 'program' }]), { key: o.key, level: 'contract' }] };
  return whole;
}

/**
 * The thing a key names, read from the model alone, or null. The same shape
 * the drawing hands back (src/map/host.js objectFor), so a card can open
 * from an address or a link before the drawing is ready.
 */
export function lookup(model, key) {
  const at = String(key || '').indexOf(':');
  if (at < 1) return null;
  const kind = key.slice(0, at), id = key.slice(at + 1);
  if (kind === 'comp') { const comp = model.byId.get(id); return comp ? { key, type: 'component', id, comp } : null; }
  if (kind === 'kernel') { const kernel = model.kernelById.get(id); return kernel ? { key, type: 'kernel', id, kernel } : null; }
  if (kind === 'core') { const core = model.cores.find((c) => c.id === id); return core ? { key, type: 'core', id, core } : null; }
  if (kind === 'rule') { const rule = model.ruleById.get(id); return rule ? { key, type: 'rule', id, rule } : null; }
  if (kind === 'host') { const host = model.rattle?.shared.find((x) => x.id === id); return host ? { key, type: 'host', id, host } : null; }
  if (kind === 'family') {
    const members = model.components.filter((c) => c.family === id).map((c) => c.id);
    return members.length ? { key, type: 'family', id, family: id, members } : null;
  }
  if (kind === 'contract') {
    for (const comp of model.components) {
      const r = comp.rattle?.rules.find((x) => x.name === id);
      if (r) return { key, type: 'contract', id, contract: { ...r }, comp };
    }
    const host = model.rattle?.shared.find((x) => x.ruleNames.includes(id));
    if (!host) return null;
    // The host's names stand in the order of its kinds.
    const kinds = Object.entries(host.byKind).flatMap(([k, n]) => Array(n).fill(k));
    const index = host.ruleNames.indexOf(id);
    return { key, type: 'contract', id, contract: { name: id, kind: kinds[index] || 'unknown', index }, host };
  }
  return null;
}
