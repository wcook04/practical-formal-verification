// A place on the map as plain data, and as the end of an address. No DOM.
//
//   { level, family, comp, contract, line, owner }
//
// `owner` is the key of the code in view when no single program owns it:
// 'host:<id>' for code many programs share, 'core:<id>' for the rest.
//
// The address names the one thing and, where that is not enough, how close:
//   #o=comp%3Aagent_x                       the program
//   #o=comp%3Aagent_x&at=whole              the whole map, with that program chosen
//   #o=comp%3Aagent_x&at=lines&line=1573    its source at a line
//   #o=contract%3Aname                      one contract
//   #o=contract%3Aname&at=program           the program, with that contract chosen

// Where the phone's drawing stands: a phone upright, by the stylesheet's own
// width, or on its side, too low for a program's source beside its cards.
export const PHONE = '(max-width: 699px), (max-width: 959px) and (max-height: 520px)';

export const LEVELS = ['whole', 'family', 'program', 'lines', 'contract'];

/** The key of the thing a place is at, or ''. */
export function keyOf(place) {
  if (!place) return '';
  if (place.level === 'family') return place.family ? `family:${place.family}` : '';
  if (place.level === 'contract' && place.contract) return `contract:${place.contract}`;
  return place.level === 'whole' ? '' : place.comp ? `comp:${place.comp}` : place.owner || '';
}
const levelOf = (key) => ({ family: 'family', contract: 'contract' })[String(key).split(':')[0]] || (key ? 'program' : 'whole');

/** The address for a place with `chosen` picked out there. */
export function hashOf(place, chosen = '') {
  const key = chosen || keyOf(place);
  if (!key) return '';
  const lines = place?.level === 'lines' && (place.line || 0) > 0;
  const at = lines ? 'lines' : place && place.level !== levelOf(key) ? place.level : '';
  return `#o=${encodeURIComponent(key)}${at ? `&at=${at}` : ''}${lines ? `&line=${Math.round(place.line)}` : ''}`;
}
/** What an address asks for: { key, level, line }, or null. Anything it does not understand is ignored. */
export function placeOf(hash) {
  const text = String(hash || '').replace(/^#/, '');
  if (!text) return null;
  const params = new Map(text.split('&').map((part) => { const i = part.indexOf('='); return i < 0 ? [part, ''] : [part.slice(0, i), part.slice(i + 1)]; }));
  let key = '';
  try { key = decodeURIComponent(params.get('o') || ''); } catch { return null; }
  if (!key.includes(':')) return null;
  const level = LEVELS.includes(params.get('at')) ? params.get('at') : null;
  const line = /^\d{1,7}$/.test(params.get('line') || '') ? Number(params.get('line')) : null;
  return { key, level: level || (line ? 'lines' : null), line };
}

/** Two places a reader would call the same: the line may differ. */
export const samePlace = (a, b) => Boolean(a && b) && ['level', 'family', 'comp', 'contract', 'owner'].every((k) => (a[k] || null) === (b[k] || null));

/**
 * The way here, for breadcrumbs: [{ key, level }], the last one is here and
 * the whole map, which comes before them all, is left to the reader of this
 * list. A contract of the shared code stands under its caller, `owner`.
 */
export function trailOf(place) {
  const out = [];
  if (!place || place.level === 'whole') return out;
  if (place.family) out.push({ key: `family:${place.family}`, level: 'family' });
  if (place.level === 'family') return out;
  if (place.comp) out.push({ key: `comp:${place.comp}`, level: 'program' });
  else if (place.owner) out.push({ key: place.owner, level: 'program' });
  if (place.level === 'contract' && place.contract) out.push({ key: `contract:${place.contract}`, level: 'contract' });
  return out;
}
