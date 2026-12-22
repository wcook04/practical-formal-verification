// The map's engine with a controlled display clock and a small stand-in
// scene: what it promises whatever the drawing is.
import test from 'node:test';
import assert from 'node:assert/strict';

const media = { still: { matches: false, on: new Set() }, dark: { matches: false, on: new Set() }, phone: { matches: false, on: new Set() } };
const { PHONE, hashOf, placeOf, trailOf } = await import('../src/map/place.js');
const query = (m) => ({ get matches() { return m.matches; }, addEventListener: (_, f) => m.on.add(f), removeEventListener: (_, f) => m.on.delete(f) });
globalThis.matchMedia = (q) => query(q.includes('reduced-motion') ? media.still : q === PHONE ? media.phone : media.dark);
const { createMap } = await import('../src/map/host.js');
const { build } = await import('../src/data.js');


const component = (id, family, rules, wires = []) => ({
  organ_id: id, title: `Component ${id}`, summary: '', claim_id: `claim::${id}`, classification: { family, evidence_class: 'semantic_validator' },
  formal_subclaim_ids: [], proof_ids: [], receipt_refs: [], wires_to: wires, doctrine_ref_ids: [], route_ids: [],
  rattle: { contracts: rules.length, by_kind: {}, rule_names: rules.map((r) => r[0]), rule_kinds: rules.map((r) => r[1]), function_bodies: 4, bodies_with_contract: 2 },
});
const DATA = {
  components: [
    component('a', 'formal_math_and_proof', [['a_one', 'decisions'], ['a_two', 'values']]),
    component('b', 'formal_math_and_proof', [['b_one', 'decisions']]),
    component('c', 'entry_and_reveal', [['c_one', 'outcomes']]),
  ],
  rattle: { status: 'pass', totals: { contracts: 4 }, kinds: [], shared_kinds: [], shared: [] },
  kernels: [], cores: [], coverage: { component_presence: {} }, explorer: { doctrine: { nodes: [], edges: [] } },
};

const f0 = [];
/** A drawing of the smallest kind: a camera is a zoom, a place and a shift. */
function standIn(log) {
  return (host) => {
    const ids = host.model.components.map((c) => c.id), ruleNames = (id) => host.model.byId.get(id).rattle.rules.map((r) => r.name);
    const at = (z, over = {}) => ({ z, x: 0, family: null, comp: null, contract: null, line: null, ...over });
    log.host = host;
    return {
      resize: () => log.push('resize'), palette: () => log.push('palette'), destroy: () => log.push('destroy'),
      home: () => at(1), isHome: (c) => c.z === 1 && !c.x,
      give(name, inputs) { log.given = [name, inputs]; },
      cameraFor(key, { level, line, inputs }) {
        log.asked = { key, level, line, inputs };
        if (Array.isArray(key)) return at(1.5);
        const [kind, id] = key.split(':');
        if (kind === 'family') return at(2, { family: id });
        if (kind === 'comp') return at(level === 'lines' ? 4 : 3, { comp: id, family: host.model.byId.get(id).family, line: line || null });
        if (kind === 'contract') { const comp = ids.find((i) => ruleNames(i).includes(id)); return at(level === 'program' ? 3 : 5, { comp, family: host.model.byId.get(comp).family, contract: level === 'program' ? null : id }); }
        return null;
      },
      between: (a, b) => ({ ms: 400, at: (t) => (t === 1 ? { ...b } : { ...a, z: a.z + (b.z - a.z) * t }) }),
      zoomed: (c, f) => ({ ...c, z: c.z * f }), panned: (c, dx) => ({ ...c, x: c.x + dx }),
      scrolled: (c, dx, dy) => (c.z >= 4 ? { ...c, line: (c.line || 0) + dy } : null),
      placeOf: (c) => ({ level: c.contract ? 'contract' : c.z >= 4 ? 'lines' : c.comp ? 'program' : c.family ? 'family' : 'whole', family: c.family, comp: c.comp, contract: c.contract, line: c.line }),
      draw: () => { log.draws = (log.draws || 0) + 1; log.lit = Object.fromEntries(['comp:a', 'contract:a_one', 'contract:a_two', 'comp:b', 'comp:c'].map((k) => [k, Math.round(host.lit(k) * 100) / 100])); },
      pick: (c, x) => (x < 100 ? { key: 'comp:a', line: c.comp === 'a' ? 7 : null } : x < 200 ? { key: 'contract:a_two', part: 'cell' } : x < 300 ? { key: 'comp:b' } : null),
      boxOf: (c, key) => (key === 'comp:a' ? { x: 0, y: 0, w: 100, h: 50 } : key === 'comp:b' ? { x: 200, y: 10, w: 100, h: 90 } : null),
      next: (c, key, dx) => { const i = ids.indexOf(String(key).replace('comp:', '')); const to = ids[i + dx]; return to ? `comp:${to}` : null; },
    };
  };
}

function fixture(t, { still = false, hooks = {}, data = DATA } = {}) {
  const saved = new Map();
  let map;
  const install = (key, value) => { saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key)); Object.defineProperty(globalThis, key, { value, writable: true, configurable: true }); };
  t.after(() => { map?.destroy(); for (let i = 0; i < 4; i += 1) tick(1e6 + i); media.still.matches = false; media.phone.matches = false; for (const [key, d] of saved) if (d) Object.defineProperty(globalThis, key, d); else delete globalThis[key]; });
  const events = () => {
    const on = new Map();
    return { count: () => [...on.values()].reduce((n, s) => n + s.size, 0),
      addEventListener(name, f) { if (!on.has(name)) on.set(name, new Set()); on.get(name).add(f); },
      removeEventListener(name, f) { on.get(name)?.delete(f); },
      emit(name, e = {}) { for (const f of [...on.get(name) || []]) f(e); } };
  };
  media.still.matches = still;
  let paints = 0, reads = 0, width = 900, height = 700, inFonts;
  const ctx = new Proxy({ clearRect() { paints += 1; } }, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  const canvas = { ...events(), style: {}, width: 0, height: 0, after() {}, getContext: () => ctx,
    get clientWidth() { reads += 1; return width; }, get clientHeight() { reads += 1; return height; },
    getBoundingClientRect() { reads += 1; return { left: 10, top: 20, right: 10 + width, bottom: 20 + height }; } };
  const observers = [];
  class Observer { constructor(f) { this.f = f; this.off = false; observers.push(this); } observe() {} disconnect() { this.off = true; } }
  const fonts = { ...events(), ready: new Promise((ok) => { inFonts = ok; }) };
  const document = { ...events(), hidden: false, documentElement: {}, fonts, querySelector: () => null, createElement: () => ({ ...events(), style: {}, remove() {}, after() {} }) };
  const window = { ...events(), devicePixelRatio: 1, ResizeObserver: Observer, matchMedia: globalThis.matchMedia };
  const frames = new Map();
  let id = 1;
  install('window', window); install('document', document);
  install('getComputedStyle', () => ({ getPropertyValue: () => '' }));
  install('requestAnimationFrame', (f) => { frames.set(id, f); return id++; });
  install('cancelAnimationFrame', (n) => frames.delete(n));
  const tick = (now) => { const batch = [...frames]; frames.clear(); for (const [, f] of batch) f(now); };
  const log = [];
  let clock = 0;
  map = createMap(canvas, build(data, 'r'), { skipReveal: true, scene: standIn(log), makerFor: () => Promise.resolve(hooks.scene), ...hooks });
  const settle = () => { let n = 0; while (frames.size && n < 400) { clock += 16; const before = paints; tick(clock); assert.ok(paints - before <= 1, 'one paint per display frame'); n += 1; } assert.equal(frames.size, 0, 'nothing keeps running once the map is still'); return n; };
  return { map, canvas, document, window, fonts, inFonts, observers, log, settle, tick: () => tick(clock += 16),
    pending: () => frames.size, paints: () => paints, reads: () => reads, size(w, h) { width = w; height = h; },
    press(x, y = 50) { const e = { pointerId: 1, button: 0, clientX: x + 10, clientY: y + 20, timeStamp: clock += 1000 }; canvas.emit('pointerdown', e); canvas.emit('pointerup', e); },
    point(x, y = 50) { canvas.emit('pointermove', { pointerId: 9, pointerType: 'mouse', clientX: x + 10, clientY: y + 20 }); },
    key(key) { let used = false; canvas.emit('keydown', { key, preventDefault() { used = true; } }); return used; } };
}

test('an opening, a flight, a fade and a layer together paint once per display frame, then stop', async (t) => {
  const f = fixture(t, { hooks: { skipReveal: false } });
  assert.ok(f.pending() > 0);
  f.map.setLayer('connections', true);
  f.map.light(['comp:b']);
  const there = f.map.flyTo('comp:a');
  assert.ok(f.settle() > 20);
  assert.equal(await there, true);
  assert.equal(f.map.place().comp, 'a');
  assert.equal(f.map.layer('connections'), true);
});

test('drawing never reads the page; a new size, theme or font does, and the reader stays where they are', async (t) => {
  const f = fixture(t);
  f.map.flyTo('comp:a');
  const before = f.reads();
  f.settle();
  assert.equal(f.reads(), before, 'a flight reads no layout');
  f.size(1200, 600); f.observers[0].f(); f.settle();
  assert.deepEqual([f.canvas.width, f.canvas.height], [1200, 600]);
  assert.equal(f.map.place().comp, 'a', 'a resize keeps the program in view');
  f.document.emit('plectis:theme'); f.settle();
  assert.ok(f.log.includes('palette'));
  const resizes = f.log.filter((x) => x === 'resize').length;
  f.fonts.emit('loadingdone'); f.settle();
  assert.equal(f.log.filter((x) => x === 'resize').length, resizes + 1);
});

test('a size change during a flight lands at the place it was going to', (t) => {
  const f = fixture(t);
  f.map.flyTo('comp:b'); f.tick(); f.tick();
  f.size(500, 800); f.observers[0].f(); f.settle();
  assert.equal(f.map.place().comp, 'b');
});

test('a flight home begun in the frame after a size change ends at home', async (t) => {
  const f = fixture(t);
  f.map.flyTo('comp:b'); f.settle();
  f.size(500, 800); f.window.emit('resize');
  const landed = f.map.fit(); f.tick();
  const paints = f.paints();
  f.observers[0].f();
  assert.equal(f.paints(), paints);
  f.settle();
  assert.equal(await landed, true, 'the size told a second time does not stop it');
  assert.deepEqual([f.map.place().level, f.map.isFitted()], ['whole', true]);
  // A size that did change: the flight arrives, in the new size, and says so.
  const there = f.map.flyTo('comp:a'); f.tick(); f.tick();
  f.size(480, 800); f.observers[0].f(); f.settle();
  assert.equal(await there, true);
  assert.equal(f.map.place().comp, 'a');
});

test('spreading two fingers into a contract chooses it, so the address names it', async (t) => {
  let into = null;
  const f = fixture(t, { hooks: { scene: (host) => { const s = standIn([])(host); return { ...s, rested: () => { const to = into && s.cameraFor(into, { level: 'contract' }); into = null; return to; } }; } } });
  f.map.select('comp:a'); f.settle();
  into = 'contract:a_two';
  f.canvas.emit('wheel', { deltaY: -40, clientX: 50, clientY: 60, preventDefault() {} });
  await new Promise((ok) => { setTimeout(ok, 220); }); f.settle();
  assert.equal(f.map.place().contract, 'a_two');
  assert.equal(f.map.selectedKey(), 'contract:a_two');
  assert.equal(f.map.address(), '#o=contract%3Aa_two');
});

test('back up from a level, a map that scrolls returns to where the reader left it', (t) => {
  const f = fixture(t, { hooks: { scene: (host) => { const s = standIn([])(host); return { ...s, above: () => ({ ...s.home(), y: 70 }), isHome: (cam) => s.isHome(cam) && !cam.y }; } } });
  f.map.select('comp:a'); f.settle();
  while (f.map.place().level !== 'whole') { assert.equal(f.map.up(), true); f.settle(); }
  assert.deepEqual([f.map.view().cam.y, f.map.isFitted()], [70, false]);
  assert.equal(f.map.up(), true); f.settle();
  assert.equal(f.map.isFitted(), true, 'and once more goes to the top');
});

test('reduced motion jumps: one paint, no loop, the same end', async (t) => {
  const f = fixture(t, { still: true, hooks: { skipReveal: false } });
  const there = f.map.flyTo('contract:a_two');
  f.tick();
  assert.equal(f.paints(), 1);
  assert.equal(f.pending(), 0);
  assert.equal(await there, true);
  assert.equal(f.map.place().contract, 'a_two');
});

test('a destroyed map cannot be woken', async (t) => {
  const f = fixture(t);
  f.map.flyTo('comp:a'); f.tick();
  f.map.destroy();
  for (let i = 0; i < 3; i += 1) f.tick();
  const before = f.paints();
  assert.equal(f.pending(), 0);
  assert.ok(f.observers.every((o) => o.off));
  assert.equal(f.canvas.count() + f.window.count() + f.document.count() + f.fonts.count(), 0, 'every listener is taken off');
  f.inFonts(); await Promise.resolve();
  f.map.resize(); f.map.refreshPalette(); f.map.fit(); f.map.light(['comp:a']); f.tick();
  assert.equal(f.paints(), before);
  assert.ok(f.log.includes('destroy'));
});

test('a new flight takes over from the one before, which says so', async (t) => {
  const f = fixture(t);
  const first = f.map.flyTo('comp:a'); f.tick(); f.tick();
  const second = f.map.flyTo('comp:b'); f.settle();
  assert.equal(await first, false);
  assert.equal(await second, true);
});

test('presses go closer one level at a time, and up() comes back the same way', (t) => {
  const chosen = [], places = [];
  const f = fixture(t, { hooks: { onSelect: (o, how) => chosen.push([o?.key || null, how.source]), onPlace: (p, { step }) => places.push([p.level, step]) } });
  f.press(150); f.settle();
  assert.deepEqual(chosen.at(-1), ['contract:a_two', 'pointer']);
  assert.equal(f.map.place().level, 'program', 'from afar a contract opens its program first');
  f.press(150); f.settle();
  assert.equal(f.map.place().level, 'contract');
  assert.deepEqual(f.map.place().trail.map((s) => s.key), ['family:formal_math_and_proof', 'comp:a', 'contract:a_two']);
  assert.equal(f.map.up(), true); f.settle();
  assert.equal(f.map.place().level, 'program');
  f.press(50); f.settle();
  assert.deepEqual([f.map.place().level, f.map.place().line], ['lines', 7], 'a press on the source opens it at that line');
  const levels = [];
  while (f.map.up()) { f.settle(); levels.push(f.map.place().level); assert.ok(levels.length < 6); }
  assert.deepEqual(levels, ['program', 'whole'], 'a family the reader never opened is not on the way out');
  assert.equal(f.map.selectedKey(), null);
  assert.ok(f.map.isFitted());
  assert.ok(places.every(([, step]) => step), 'each was a step the page can put in the history');
});

test('empty ground beside a program goes back out, and on the whole map lets go of the choice', (t) => {
  const f = fixture(t);
  f.map.select('comp:a'); f.settle();
  f.press(500); f.settle();
  assert.equal(f.map.place().level, 'whole');
  assert.equal(f.map.selectedKey(), null);
  f.map.select('comp:a', { camera: false }); f.settle();
  const before = JSON.stringify(f.map.view());
  f.press(500); f.settle();
  assert.equal(f.map.selectedKey(), null);
  assert.equal(JSON.stringify(f.map.view()), before);
});

test('hover says what is there, once for each change, and never moves the view', (t) => {
  const told = [];
  const f = fixture(t, { hooks: { onHover: (o, info) => told.push([o?.key || null, info]) } });
  f.settle();
  const before = JSON.stringify(f.map.view());
  f.point(150); f.point(151); f.point(160);
  assert.equal(told.length, 1);
  assert.deepEqual(told[0][1].cell, { index: 1, name: 'a_two', kind: 'values', componentId: 'a' });
  assert.deepEqual([told[0][1].x, told[0][1].y], [160, 70], 'in window pixels');
  f.canvas.emit('pointerleave', {});
  assert.equal(told.at(-1)[0], null);
  f.map.hoverKey('comp:b');
  assert.equal(told.at(-1)[1].source, 'panel');
  assert.deepEqual(told.at(-1)[1].box, { left: 210, top: 30, width: 100, height: 90 });
  f.settle();
  assert.equal(JSON.stringify(f.map.view()), before);
});

test('light, search, kind and choice set how bright each thing is', (t) => {
  const f = fixture(t);
  const lit = () => { f.settle(); return f.log.lit; };
  assert.ok(Object.values(lit()).every((v) => v === 1), 'at rest everything is at full strength');
  f.map.light(['kind:decisions'], { rest: 0.2 });
  assert.deepEqual(lit(), { 'comp:a': 0.2, 'contract:a_one': 1, 'contract:a_two': 0.2, 'comp:b': 0.2, 'comp:c': 0.2 });
  f.map.clear();
  f.map.setMatches(new Set(['a']));
  assert.deepEqual([lit()['comp:a'], f.log.lit['contract:a_two'], f.log.lit['comp:b']], [1, 1, 0.14]);
  f.map.setMatches(null);
  f.map.select('family:formal_math_and_proof', { camera: false });
  assert.deepEqual([lit()['comp:b'], f.log.lit['comp:c']], [1, 0.16]);
  f.map.select(null);
  assert.ok(Object.values(lit()).every((v) => v === 1));
});

test('from afar the thing under the pointer lights its whole program, and the rest steps back', async (t) => {
  const f = fixture(t);
  const lit = () => { f.settle(); return f.log.lit; };
  f.point(150);
  assert.deepEqual(lit(), { 'comp:a': 1, 'contract:a_one': 1, 'contract:a_two': 1, 'comp:b': 0.3, 'comp:c': 0.3 });
  assert.equal(f.log.host.spot, 'comp:a');
  f.point(250);
  assert.deepEqual([lit()['comp:a'], f.log.lit['comp:b']], [0.3, 1], 'from one to the next at once');
  f.point(500);
  await new Promise((ok) => { setTimeout(ok, 130); });
  assert.ok(Object.values(lit()).every((v) => v === 1), 'and all of it comes back');
  f.map.light(['kind:decisions']);
  f.point(250);
  assert.equal(lit()['comp:b'], 0.14, 'a kind or the walk is not overridden');
  f.map.clear(); f.map.flyTo('comp:a'); f.settle();
  f.point(150);
  assert.equal(lit()['comp:b'], 1, 'closer in, hover dims nothing');
});

test('by keyboard: arrows to the neighbour, Enter closer and then to its page, Escape left to the page', (t) => {
  const opened = [];
  const f = fixture(t, { hooks: { onOpen: (o) => opened.push(o.key) } });
  assert.ok(f.key('ArrowRight')); f.settle();
  const first = f.map.selectedKey();
  assert.ok(first.startsWith('comp:'));
  assert.equal(f.map.place().level, 'whole', 'on the whole map an arrow lights the next program where it stands');
  f.key('Enter'); f.settle();
  assert.equal(f.map.place().level, 'program', 'Enter goes to it');
  assert.equal(f.map.step(1), true); f.settle();
  assert.notEqual(f.map.selectedKey(), first);
  f.map.select('comp:c'); f.settle();
  while (f.map.step(1)) f.settle();
  assert.equal(f.map.step(1), false, 'there is an end');
  f.key('Enter');
  assert.equal(opened.length, 1);
  assert.equal(f.key('Escape'), false);
  assert.ok(f.key('+')); f.settle();
  assert.ok(f.key('0')); f.settle();
  assert.ok(f.map.isFitted());
});

test('the wheel zooms, scrolls once the source can be read, and a drag is not a press', (t) => {
  const f = fixture(t);
  const wheel = (deltaY, over = {}) => f.canvas.emit('wheel', { deltaY, deltaX: 0, clientX: 50, clientY: 50, preventDefault() {}, ...over });
  wheel(-100); f.settle();
  assert.equal(f.map.isFitted(), false);
  f.map.flyTo('comp:a', { level: 'lines', line: 40 }); f.settle();
  wheel(5); f.settle();
  assert.deepEqual([f.map.place().level, f.map.place().line], ['lines', 45]);
  f.map.fit(); f.settle();
  f.canvas.emit('pointerdown', { pointerId: 1, button: 0, clientX: 60, clientY: 60 });
  f.canvas.emit('pointermove', { pointerId: 1, clientX: 90, clientY: 60 });
  f.canvas.emit('pointerup', { pointerId: 1, clientX: 90, clientY: 60 });
  f.settle();
  assert.equal(f.map.selectedKey(), null);
});

test('a finger that lets go while moving leaves the drawing running on; a touch stops it and presses nothing', (t) => {
  let at = 0;
  const f = fixture(t, { hooks: { scene: (host) => { const s = standIn([])(host); return { ...s, panned: (cam, dx) => { at = Math.max(-2000, Math.min(0, at + dx)); return { ...cam, x: at }; } }; } } });
  f.settle();
  const touch = (type, x, ms) => f.canvas.emit(type, { pointerId: 3, pointerType: 'touch', button: 0, clientX: x, clientY: 60, timeStamp: ms });
  const flick = (t0) => { touch('pointerdown', 400, t0); for (let i = 1; i <= 5; i += 1) touch('pointermove', 400 - 16 * i, t0 + 16 * i); touch('pointerup', 320, t0 + 82); };
  flick(1000);
  assert.equal(at, -64);
  for (let i = 0; i < 12; i += 1) f.tick();
  const mid = at;
  assert.ok(mid < -120, 'it runs on');
  const before = f.map.selectedKey();
  touch('pointerdown', 150, 2000); touch('pointerup', 150, 2040);
  f.settle();
  assert.equal(at, mid, 'and stops under a finger');
  assert.equal(f.map.selectedKey(), before);
  flick(3000); f.settle();
  assert.ok(at < mid - 360 && at > mid - 400, `one push of 1 px a millisecond ends about 325 px on: ${mid - at}`);
  touch('pointerdown', 400, 5000); touch('pointermove', 300, 5016); touch('pointerup', 300, 5200);
  const rest = at; f.settle();
  assert.equal(at, rest, 'a finger that waits before it lifts does not throw');
});

test('part of the way along the whole map, a new size or a late typeface leaves the view where it was', (t) => {
  const f = fixture(t, { hooks: { scene: (host) => { const s = standIn([])(host); return { ...s, isHome: (cam) => !cam.y, panned: (cam, dx, dy) => ({ ...cam, y: Math.min(300, (cam.y || 0) - dy) }) }; } } });
  f.settle();
  const mouse = (type, y) => f.canvas.emit(type, { pointerId: 1, button: 0, clientX: 600, clientY: y, timeStamp: 1 });
  mouse('pointerdown', 500); mouse('pointermove', 480); mouse('pointermove', 280); mouse('pointerup', 280); f.settle();
  assert.equal(f.map.view().cam.y, 200);
  f.size(880, 700); f.window.emit('resize'); f.settle();
  assert.equal(f.map.view().cam.y, 200);
  f.fonts.emit('loadingdone'); f.map.setInsets({ left: 40 }); f.settle();
  assert.equal(f.map.view().cam.y, 200);
  assert.equal(f.map.isFitted(), false);
  assert.equal(f.map.insets().left, 40);
});

/** Two drawings that say which they are, how often each was made and what they were asked. */
function two(t, { asPhone = false, picked = asPhone } = {}) {
  media.phone.matches = asPhone;
  const log = { made: [], gone: 0, given: null, widths: [], homes: [] };
  const maker = (name) => (host) => {
    log.made.push(name);
    log.widths.push(host.size.w);
    const s = standIn([])(host);
    return { ...s, placeOf: (cam) => { const p = s.placeOf(cam); return p.level === 'contract' ? { ...p, line: 7 } : p; }, cameraFor: (key, how) => { log.asked = how; return s.cameraFor(key, how); }, ready: Promise.resolve(), resize() { log.widths.push(host.size.w); }, home: (how) => { log.homes.push(how?.insets?.left || 0); return s.home(how); }, give: (...a) => { log.given = [name, ...a]; }, destroy() { log.gone += 1; } };
  };
  const wide = maker('wide'), phone = maker('phone');
  const f = fixture(t, { hooks: { scene: picked ? phone : wide, makerFor: (small) => Promise.resolve(small ? phone : wide) } });
  const settle = async () => { for (let i = 0; i < 8; i += 1) await Promise.resolve(); f.settle(); };
  const to = async (w, h, small) => { media.phone.matches = small; f.size(w, h); f.window.emit('resize'); await settle(); };
  return { ...f, settle, to, two: log };
}

test('a window made narrow gets the phone\'s drawing and a phone made wide the other, at the same program or contract', async (t) => {
  const f = two(t);
  await f.settle();
  assert.deepEqual(f.two.made, ['wide']);
  f.map.select('comp:a'); await f.settle();
  await f.to(600, 700, true);
  assert.deepEqual([f.two.made.join(), f.two.gone, f.map.view().phone], ['wide,phone', 1, true]);
  assert.deepEqual([f.map.place().level, f.map.place().comp, f.map.selectedKey()], ['program', 'a', 'comp:a']);
  await f.to(500, 700, true);
  assert.equal(f.two.made.length, 2, 'a narrower phone keeps its drawing');
  f.map.select('contract:a_two', { level: 'contract' }); await f.settle();
  await f.to(1200, 800, false);
  assert.equal(f.two.made.join(), 'wide,phone,wide');
  assert.deepEqual([f.map.place().level, f.map.place().contract, f.map.selectedKey()], ['contract', 'a_two', 'contract:a_two']);
  assert.equal(f.two.asked.line, undefined, 'a contract is asked for as itself, not by the line that calls it');
  // There and back before the other drawing has been read: the first one stays.
  f.size(600, 700); media.phone.matches = true; f.window.emit('resize');
  await f.to(1200, 800, false);
  assert.equal(f.two.made.length, 3);
  assert.equal(f.map.place().contract, 'a_two');
});

test('the drawing changes under an open walk too, and keeps its card\'s room and its inputs', async (t) => {
  const f = two(t);
  await f.settle();
  const began = f.map.view();
  f.map.hold(true);
  f.map.flyTo('contract:a_two', { level: 'contract', insets: { left: 300 }, inputs: { a: 20 } }); await f.settle();
  await f.to(600, 700, true);
  assert.deepEqual([f.map.place().level, f.map.place().contract], ['contract', 'a_two']);
  assert.deepEqual(f.two.given, ['phone', 'a_two', { a: 20 }]);
  assert.equal(f.two.widths.at(-1), 300, 'beside the card');
  // The view it began with belongs to the other drawing: the place in it is what comes back.
  f.map.setView(began); await f.settle();
  assert.deepEqual([f.map.place().level, f.map.isFitted(), f.two.widths.at(-1)], ['whole', true, 600]);
  f.map.flyTo('contract:a_two', { level: 'contract', insets: { left: 300 } }); await f.settle();
  f.map.setView(began, { animate: false }); await f.settle();
  assert.deepEqual([f.map.place().level, f.map.isFitted(), f.two.widths.at(-1)], ['whole', true, 600], 'and at once as well');
  f.map.setView({ ...began, phone: false, fitted: false, level: 'contract', contract: 'a_two', line: 7 }); await f.settle();
  assert.deepEqual([f.map.place().level, f.map.place().contract, f.two.asked.line], ['contract', 'a_two', undefined], 'a contract, not the line that calls it');
  f.map.flyTo('all', { insets: { left: 200 } }); await f.settle();
  await f.to(1200, 800, false);
  assert.equal(f.two.homes.at(-1), 200, 'the whole map comes back beside the card');
});

test('a phone on its side has the phone\'s drawing, whichever the page began with, and a card beside it moves what is pressed', async (t) => {
  const f = two(t, { asPhone: true, picked: false });
  await f.settle();
  assert.deepEqual([f.two.made.join(), f.map.view().phone], ['wide,phone', true]);
  assert.ok(PHONE.split(', ').includes('(max-width: 699px)'), 'the stylesheet\'s own width');
  assert.ok(PHONE.includes('(max-height: 520px)'));
  const box = f.map.boxOf('comp:a');
  f.map.flyTo('all', { insets: { left: 200 } }); await f.settle();
  assert.equal(f.map.boxOf('comp:a').left, box.left + 200);
  f.press(150 + 200); await f.settle();
  assert.equal(f.map.place().comp, 'a');
});

test('held for the walk: pointer, wheel and keys do nothing, calls still move it, the address stays', (t) => {
  const places = [];
  const f = fixture(t, { hooks: { onPlace: (p) => places.push(p.level) } });
  f.settle(); f.map.hold(true);
  const before = JSON.stringify(f.map.view());
  f.press(50); f.point(50); f.key('ArrowRight'); f.key('0');
  assert.equal(JSON.stringify(f.map.view()), before);
  assert.equal(f.map.hoveredKey(), null);
  f.map.flyTo('comp:a'); f.settle();
  assert.equal(f.map.place().comp, 'a');
  assert.equal(places.length, 0, 'the walk leaves no trace in the address');
  f.map.hold(false); f.press(250); f.settle();
  assert.equal(f.map.selectedKey(), 'comp:b');
});

test('names the walk uses, group boxes, a saved view, and inputs handed to the drawing', async (t) => {
  const f = fixture(t);
  assert.deepEqual(f.map.boxOf('components'), { left: 10, top: 20, width: 300, height: 100 }, 'a group is the box round its members');
  const saved = f.map.view();
  f.map.flyTo('component:a'); f.settle();
  assert.equal(f.map.place().comp, 'a');
  f.map.setView(saved); f.settle();
  assert.deepEqual(f.map.view(), saved);
  f.map.flyTo('contract:a_two', { level: 'contract', inputs: { a: 20 } }); f.settle();
  assert.deepEqual(f.log.asked, { key: 'contract:a_two', level: 'contract', line: undefined, inputs: { a: 20 } });
  assert.deepEqual(f.log.given, ['a_two', { a: 20 }]);
  assert.equal(f.map.objectFor('nothing:here'), null);
});

test('the address names the place and leads back to it', (t) => {
  const f = fixture(t);
  assert.equal(f.map.hash(), '');
  f.map.flyTo('comp:a', { level: 'lines', line: 12 }); f.settle();
  assert.equal(f.map.hash(), '#o=comp%3Aa&at=lines&line=12');
  f.map.select('contract:a_two'); f.settle();
  const there = f.map.hash();
  assert.equal(there, '#o=contract%3Aa_two');
  f.map.goTo(''); f.settle();
  assert.equal(f.map.place().level, 'whole');
  f.map.goTo(there); f.settle();
  assert.deepEqual([f.map.place().contract, f.map.selectedKey()], ['a_two', 'contract:a_two']);
  f.map.goTo('#o=comp%3Aa&at=whole'); f.settle();
  assert.deepEqual([f.map.place().level, f.map.selectedKey(), f.map.hash()], ['whole', 'comp:a', '#o=comp%3Aa&at=whole'], 'the whole map with a program chosen has an address of its own');
  f.map.goTo('#o=comp%3Agone'); f.settle();
  assert.equal(f.map.place().level, 'whole', 'an address for something no longer there shows the whole map');
});

test('an address opened before the drawing has its data opens at its place', async (t) => {
  let arrive;
  const f = fixture(t, { hooks: { skipReveal: false, scene: (host) => { const s = standIn(f0)(host); return { ...s, ready: new Promise((ok) => { arrive = ok; }) }; } } });
  const there = f.map.goTo('#o=comp%3Aa&at=lines&line=12'); f.settle();
  assert.equal(f.map.place().level, 'whole');
  arrive();
  assert.equal(await there, true);
  f.settle();
  assert.deepEqual([f.map.place().level, f.map.place().line, f.map.selectedKey()], ['lines', 12, 'comp:a']);
});

test('an index without Rattle records still opens a map', (t) => {
  const f = fixture(t, { data: { ...DATA, rattle: undefined } });
  f.settle();
  assert.equal(f.map.place().level, 'whole');
});

test('addresses read back as they were written, and nonsense is nothing', () => {
  const at = { level: 'program', family: 'f', comp: 'a', contract: null, line: null };
  assert.deepEqual(placeOf(hashOf(at)), { key: 'comp:a', level: null, line: null });
  assert.deepEqual(placeOf(hashOf(at, 'contract:x')), { key: 'contract:x', level: 'program', line: null });
  assert.deepEqual(placeOf(hashOf({ ...at, level: 'lines', line: 1573 })), { key: 'comp:a', level: 'lines', line: 1573 });
  for (const h of ['', '#', '#main', '#o=', '#o=%E0%A4%A', null]) assert.equal(placeOf(h), null);
  assert.deepEqual(trailOf(null), []);
  assert.deepEqual(trailOf({ level: 'contract', contract: 'x', owner: 'host:crown' }).map((s) => s.key), ['host:crown', 'contract:x']);
});
