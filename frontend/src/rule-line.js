// The rules of a contract as text: what stands after each `ensures`, on one
// line, and the same text in the form a search compares. No DOM here.

/** [{ name, text }] for every `ensures` of a contract's text, in order. */
export function ensuresOf(source) {
  const s = String(source || ''), out = [], start = /\bensures\b\s*([A-Za-z_]\w*)?\s*\{/g;
  for (let m = start.exec(s); m; m = start.exec(s)) {
    let depth = 1, i = start.lastIndex;
    for (; i < s.length && depth; i += 1) depth += s[i] === '{' ? 1 : s[i] === '}' ? -1 : 0;
    out.push({ name: m[1] || '', text: s.slice(start.lastIndex, i - 1).replace(/\s+/g, ' ').trim() });
    start.lastIndex = i;
  }
  return out;
}

/** The first line of a contract, its name, inputs and result, as written. */
export const signatureOf = (source) => (/\bfn\s+[^{]*?->\s*\w+/.exec(String(source || ''))?.[0] || '').replace(/\s+/g, ' ');

/** One rule as it is written: `ensures bounded { ... }`. */
export const ruleText = (rule) => `ensures ${rule.name ? `${rule.name} ` : ''}{ ${rule.text} }`;

/** What a reader types for a sign that is not on the keyboard: == for ≡ and <= for ≤. */
export const typed = (q) => String(q || '').replace(/={2,3}/g, '≡').replace(/<=/g, '≤').replace(/>=/g, '≥');
