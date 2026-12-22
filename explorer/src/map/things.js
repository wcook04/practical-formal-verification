// Everything that can be named on the map, by key, read from the model
// alone; and what a group key or a chosen thing covers. No DOM, no drawing.
//
// Keys: comp:, contract:, host:, kernel:, core:, family:, rule:
// Groups: all, marks (components), contracts, shared, dafny (computations),
//   dafny:components, dafny:shared, functions, kind:<kind>, check:<track>

import { membersOf } from '../evidence.js';

const ALIAS = { components: 'marks', computations: 'dafny', functions: 'marks' };

export function things(model) {
  const byKey = new Map();
  const add = (o) => { if (!byKey.has(o.key)) byKey.set(o.key, o); return o; };
  const families = new Map();
  for (const comp of model.components) {
    add({ key: `comp:${comp.id}`, type: 'component', id: comp.id, comp });
    if (!families.has(comp.family)) families.set(comp.family, []);
    families.get(comp.family).push(comp.id);
    (comp.rattle?.rules || []).forEach((r, index) => add({ key: `contract:${r.name}`, type: 'contract', id: r.name, contract: { ...r, index: r.index ?? index }, comp }));
  }
  for (const host of model.rattle?.shared || []) {
    add({ key: `host:${host.id}`, type: 'host', id: host.id, host });
    const kinds = Object.entries(host.byKind || {}).flatMap(([k, n]) => Array(n).fill(k));
    host.ruleNames.forEach((name, index) => add({ key: `contract:${name}`, type: 'contract', id: name, contract: { name, kind: kinds[index] || 'unknown', index }, host }));
  }
  for (const core of model.cores || []) add({ key: `core:${core.id}`, type: 'core', id: core.id, core });
  for (const kernel of model.kernels || []) add({ key: `kernel:${kernel.id}`, type: 'kernel', id: kernel.id, kernel, comp: model.byId.get(kernel.componentId) || null });
  for (const [family, members] of families) add({ key: `family:${family}`, type: 'family', id: family, family, members });
  for (const rule of model.rules || []) add({ key: `rule:${rule.id}`, type: 'rule', id: rule.id, rule });
  const list = [...byKey.values()];
  const kernelsOf = new Map();
  for (const k of model.kernels || []) if (k.componentId) kernelsOf.set(k.componentId, [...(kernelsOf.get(k.componentId) || []), `kernel:${k.id}`]);

  /** One spelling for each key: the names the walk and the page also use. */
  function proper(key) {
    const k = String(key || '');
    if (ALIAS[k]) return ALIAS[k];
    if (k.startsWith('component:')) return `comp:${k.slice(10)}`;
    if (k.startsWith('computation:')) return byKey.has(`kernel:${k.slice(12)}`) ? `kernel:${k.slice(12)}` : `core:${k.slice(12)}`;
    return k;
  }
  const whole = (id) => [`comp:${id}`, ...(model.byId.get(id)?.rattle?.rules || []).map((r) => `contract:${r.name}`), ...(kernelsOf.get(id) || [])];
  /** Every key that a key or group covers. */
  function covers(key) {
    const k = proper(key), o = byKey.get(k);
    const those = (ok) => list.filter(ok).map((x) => x.key);
    if (o) {
      if (o.type === 'component') return whole(o.id);
      if (o.type === 'family') return [k, ...o.members.flatMap(whole)];
      if (o.type === 'host') return [k, ...o.host.ruleNames.map((n) => `contract:${n}`)];
      if (o.type === 'rule') return [k, ...membersOf(o.rule).filter((id) => model.byId.has(id)).flatMap(whole)];
      return [k];
    }
    if (k === 'all') return list.map((x) => x.key);
    if (k === 'marks') return those((x) => x.type === 'component' || x.type === 'family');
    if (k === 'contracts') return those((x) => x.type === 'contract' && x.comp);
    if (k === 'shared') return those((x) => x.type === 'host' || (x.type === 'contract' && x.host));
    if (k === 'dafny') return those((x) => x.type === 'kernel' || x.type === 'core');
    if (k === 'dafny:components') return those((x) => x.type === 'kernel');
    if (k === 'dafny:shared') return those((x) => x.type === 'core');
    if (k.startsWith('kind:')) return those((x) => x.type === 'contract' && x.contract.kind === k.slice(5));
    if (k.startsWith('check:')) return those((x) => x.type === 'component' && x.comp.checks?.[k.slice(6)] === true).flatMap((c) => whole(c.slice(5)));
    return [];
  }
  const owner = (o) => (o?.type === 'component' ? o.id : o?.comp?.id || null);
  return { byKey, list, proper, covers, owner, get: (key) => byKey.get(proper(key)) || null };
}
