// The cloth: the woven picture of each contract's rule, the plait that
// carries the shared code, and the red ring of a computation proved in
// Dafny. The scene (programs.js) says where each thing stands; this file
// draws it there and answers what stands where in the plait.
//
//   cell(name, x, y, w, h, { alpha })      true once the true picture is there
//   knot(key, x, y, r, { alpha })          the Dafny ring
//   plait(box, { alpha, groups })          the band with everything in it, or with some of its files; `rope` and `cloth` say how loud its two parts are
//   plaitParts(box) -> [{ key, x, y, w, h }]   smallest first, for picking
//   palette()                              the theme changed

import { CORE_NAMES } from '../evidence.js';
import { parseColor } from './color.js';
import { bandLayout, drawBand, drawRing } from './cloth-plait.js';

const NAME_FROM = 74;                    // a band this high has room for the names

export function createCloth(host) {
  const { ctx, model } = host;
  let inks = kindInks(host), rings = new Map();
  const bands = new Map(), placed = new Map();   // one entry for each row of the plait
  // The woven pictures and the texts they are made from come after the first
  // frame, which shows each cell in the plain colour of its kind.
  let art = null, asked = false, settled = false, stop = () => {};
  function begin() {
    if (asked) return;
    asked = true;
    requestAnimationFrame(() => Promise.all([import('../thumbs.js'), import('../thumb-weave.js'), import('../thumb-studio.js')]).then(([thumbs, weave, studio]) => {
      if (host.signal?.aborted) return;
      art = { ...thumbs, weaveInks: weave.weaveInks }; flats.clear();
      stop = thumbs.whenReady(() => host.request());
      host.signal?.addEventListener('abort', stop, { once: true });
      host.request();
      return thumbs.contractTexts().then((served) => {
        for (const [name, record] of Object.entries(served?.contracts ?? {})) {
          texts.set(name, studio.normalText(name, record, served.helpers));
          if (!kinds.has(name)) kinds.set(name, record.kind);
        }
      });
    }).catch(() => { /* the page shows its own loading errors */ }).then(() => { settled = true; host.request(); }));
  }

  // The files of shared code, the largest first, then the four computations
  // that belong to no single program.
  const hosts = [...(model.rattle?.shared ?? [])].sort((a, b) => b.ruleNames.length - a.ruleNames.length);
  const kinds = new Map(model.components.flatMap((c) => (c.rattle?.rules ?? []).map((r) => [r.name, r.kind])));
  const groups = [
    ...hosts.map((s) => ({ key: `host:${s.id}`, items: s.ruleNames.map((n) => `contract:${n}`) })),
    ...(model.cores ?? []).map((c) => ({ key: `core:${c.id}`, items: [`core:${c.id}`], round: true })),
  ];
  const names = new Map([...hosts.map((s) => [`host:${s.id}`, s.label]), ...(model.cores ?? []).map((c) => [`core:${c.id}`, CORE_NAMES[c.id]?.[0] ?? c.id])]);

  // The texts themselves, for the one-contract view and for the kinds of the
  // shared contracts, which the overview does not name one by one.
  const texts = new Map();
  const coloursOf = (name) => ({ ground: inks.ground, ink: inks.ink, kind: inks[kinds.get(name)] ?? inks.shared });

  /** `exact` asks for the very size, for a picture that stands still. */
  function cell(name, x, y, w, h, { alpha = 1, exact = false } = {}) {
    if (!art) { begin(); return false; }
    const before = ctx.globalAlpha;
    ctx.globalAlpha = before * alpha;
    const done = art.drawThumb(ctx, name, x, y, w, { height: h, px: exact, ...coloursOf(name) });
    ctx.globalAlpha = before;
    return done;
  }

  function knot(key, x, y, r, { alpha = 1 } = {}) {
    if (alpha <= 0) return;
    // Rings of one size are drawn once and copied.
    const { dpr } = host.size, half = Math.ceil((r + 3) * dpr), id = Math.round(r * dpr * 2);
    let sprite = rings.get(id);
    if (!sprite) {
      if (rings.size > 60) rings.clear();
      sprite = Object.assign(document.createElement('canvas'), { width: half * 2, height: half * 2 });
      const g = sprite.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, half, half);
      drawRing(g, 0, 0, r, inks.dark, { red: inks.red, ground: inks.ground });
      rings.set(id, sprite);
    }
    const before = ctx.globalAlpha;
    ctx.globalAlpha = before * alpha;
    ctx.drawImage(sprite, x - half / dpr, y - half / dpr, (half * 2) / dpr, (half * 2) / dpr);
    ctx.globalAlpha = before;
  }

  /** The groups, each with the least width that leaves room for its name. */
  function named() {
    ctx.save(); ctx.font = `500 12px ${host.fonts.sans}`;
    const out = groups.map((g) => ({ ...g, min: ctx.measureText(names.get(g.key)).width + 14 }));
    ctx.restore();
    return out;
  }
  /** The same band for the same box: it is asked for in every frame. */
  function layoutOf(box, some = null) {
    const key = some?.[0].key ?? 'all', id = `${box.x},${box.y},${box.w},${box.h}`;
    let at = placed.get(key);
    if (at?.id !== id) {
      const head = box.h >= NAME_FROM ? 17 : 0;
      at = { id, key, head, layout: bandLayout(some ?? (head ? named() : groups), { x: box.x + 4, y: box.y + head, w: box.w - 8, h: box.h - head }) };
      placed.set(key, at);
    }
    return at;
  }

  /** The two cables as one picture. While the view moves the last one is stretched. */
  function cables(box, { key, layout }) {
    let { band, last } = bands.get(key) ?? {};
    const { dpr } = host.size, id = `${Math.round(box.w * 2)},${Math.round(box.h * 2)},${dpr},${inks.dark}`;
    if (band?.id === id) return band;
    const still = last === id;
    bands.set(key, { band, last: id });
    if (band && band.dark === inks.dark && !still) { host.request(); return band; }
    const pad = 6, q = Math.min(dpr, 8000 / (box.w + 2 * pad));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil((box.w + 2 * pad) * q), height: Math.ceil((box.h + 2 * pad) * q) });
    const g = canvas.getContext('2d');
    g.setTransform(q, 0, 0, q, (pad - box.x) * q, (pad - box.y) * q);
    drawBand(g, layout, inks.dark);
    band = { id, canvas, dark: inks.dark, left: pad / box.w, top: pad / box.h };
    bands.set(key, { band, last: id });
    return band;
  }

  function plait(box, { alpha = 1, groups: some = null, rope: ropes = 1, cloth = 1 } = {}) {
    if (alpha <= 0.004 || box.w < 40 || box.h < 10) return;
    const { size } = host;
    if (box.x > size.w || box.x + box.w < 0 || box.y > size.h || box.y + box.h < 0) return;
    const at = layoutOf(box, some), { layout, head } = at, before = ctx.globalAlpha, rope = cables(box, at);
    ctx.globalAlpha = before * alpha * ropes;
    ctx.drawImage(rope.canvas, box.x - box.w * rope.left, box.y - box.h * rope.top, box.w * (1 + 2 * rope.left), box.h * (1 + 2 * rope.top));
    ctx.globalAlpha = before;
    const gap = Math.min(1.5, Math.max(0.5, layout.cell * 0.07));
    for (const it of layout.items) {
      if (it.x > size.w || it.x + it.w < 0) continue;
      const a = alpha * cloth * host.lit(it.key), bold = host.hover === it.key || host.chosen === it.key;
      if (it.round) { knot(it.key, it.x + it.w / 2, it.y + it.h / 2, Math.min(it.w, it.h) * (bold ? 0.44 : 0.36), { alpha: a }); continue; }
      if (!cell(it.key.slice(9), it.x + gap / 2, it.y, it.w - gap, it.h, { alpha: a })) plain(it, a * 0.5, gap);
    }
    if (!head) return;
    ctx.font = `500 12px ${host.fonts.sans}`;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center';
    for (const eye of layout.eyes) {
      const label = names.get(eye.key), wide = ctx.measureText(label).width;
      if (wide > eye.w) continue;                      // the hover says it
      ctx.fillStyle = host.hover === eye.key || host.chosen === eye.key ? inks.ink : host.inks.muted;
      ctx.globalAlpha = before * alpha * host.lit(eye.key);
      ctx.fillText(label, eye.x + eye.w / 2, box.y + 11);
    }
    ctx.globalAlpha = before; ctx.textAlign = 'left';
  }
  const plain = (it, a, gap) => { const before = ctx.globalAlpha; ctx.globalAlpha = before * a; ctx.fillStyle = flat(it.key.slice(9)); ctx.fillRect(it.x + gap / 2, it.y, it.w - gap, it.h); ctx.globalAlpha = before; };

  function plaitParts(box, some = null) {
    const { layout } = layoutOf(box, some);
    return [...layout.items.map(({ key, x, y, w, h }) => ({ key, x, y, w, h })), ...layout.eyes.filter((e) => e.key.startsWith('host:'))];
  }

  function palette() { placed.clear(); bands.clear(); inks = kindInks(host); rings.clear(); flats.clear(); }

  /** The six colours of a contract's threads, lowest answer or "no" first. */
  const swatches = (name) => (!art ? Array(6).fill(coloursOf(name).kind) : art.weaveInks(Object.fromEntries(Object.entries(coloursOf(name)).map(([k, c]) => [k, rgb(c)]))).ramp.map(([c]) => `rgb(${c.join(',')})`));
  /** The plain colour of a contract's cloth, for the moment before its picture is there. */
  const flats = new Map();
  const flat = (name) => { const k = kinds.get(name) ?? 'shared'; if (!art) return inks[k] ?? inks.shared; if (!flats.has(k)) flats.set(k, swatches(name)[0]); return flats.get(k); };
  const examplesOf = (name) => { const t = texts.get(name); return t ? t.cases.map((row) => Object.fromEntries(t.order.map((x, i) => [x, row[i]]))) : []; };

  return {
    cell, knot, plait, plaitParts, settled: () => settled, named, palette, swatches, flat, examplesOf,
    kindOf: (name) => kinds.get(name) ?? null, textOf: (name) => texts.get(name)?.text ?? '', helpersOf: (name) => texts.get(name)?.helpers ?? '',
    prepare: (list, size) => art?.prepare(list, { size }), destroy: () => stop(),
  };
}

const rgb = (colour) => parseColor(colour).slice(0, 3).map((v) => Math.round(v * 255));

/** The scene's inks with a colour for the kinds found only in shared code. */
function kindInks({ inks }) {
  const shared = inks.kind.shared ?? (getComputedStyle(document.documentElement).getPropertyValue('--kind-shared').trim() || inks.muted);
  return { dark: inks.dark, ground: inks.page, ink: inks.ink, red: inks.red, shared, ...inks.kind };
}
