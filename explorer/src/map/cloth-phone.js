// The map on a phone: the same towers, lit lines and cloth, cut into the
// seven groups and set one under another. The reader scrolls and presses;
// each press is one level closer, and the strips and cells of one level
// become those of the next. cloth-phone-layout.js holds the sums; the engine
// (host.js) owns the canvas, the input and what is chosen.

import { lineFacts, paintStrip } from '../programpaint.js';
import { createCloth } from './cloth.js';
import { createContractView } from './cloth-contract.js';
import { isDark, mixOklab } from './color.js';
import { CHAR, EDGE, FOOT, GUTTER, LINE, between as mixed, column, createPhoneLayout, pointOf, turned } from './cloth-phone-layout.js';
import { loadPrograms, loadSource, loadWords, rowsOf } from './programs-data.js';
import { COLUMNS, MAXN, clamp, lerp, smooth } from './programs-layout.js';

const nf = new Intl.NumberFormat('en-GB');
const many = (n, one, more = `${one}s`) => `${nf.format(n)} ${n === 1 ? one : more}`;
const CLASS = [null, 'code', 'comment', 'string', 'keyword', 'name', 'number'];
const KIND = { decisions: 'Decision', predicates: 'Compiled predicate', outcomes: 'Outcome rule', values: 'Computed value', shared: 'Shared contract', dafny: 'Proved in Dafny', unknown: 'Contract' };
const move = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const ASKED = 'contract:replace_best_bid';   // the lit line whose question stands over the whole map
const START = { v: 'whole', y: 0, x: 0 };

export function createPhoneScene(host) {
  const { ctx, model } = host, cloth = createCloth(host), focus = createContractView(host, cloth);
  let D = null, L = null, ink = {}, W = 1, H = 1, destroyed = false, pressed = null, wording = null, asked = false;
  const strips = new Map(), sources = new Map(), widths = new Map(), left = new Map();

  /* ---- Ink and type ------------------------------------------------------------ */
  function palette() {
    const i = host.inks, css = getComputedStyle(document.documentElement), get = (n, other) => css.getPropertyValue(n).trim() || other;
    const dark = isDark(i.page), blend = (a, b, t) => mixOklab(a, b, t) || a, red = get('--weave-red-glow', i.red);
    const kinds = ['decisions', 'predicates', 'outcomes', 'values', 'shared'];
    ink = {
      ...i, dark, kind: { ...i.kind, ...Object.fromEntries(kinds.map((k) => [k, get(`--kind-${k}`, i.kind[k] || i.soft)])), dafny: red, unknown: i.soft },
      word: { ...Object.fromEntries(kinds.map((k) => [k, get(`--kind-${k}-ink`, i.soft)])), dafny: red, unknown: i.soft },
      strip: blend(i.page, i.ink, dark ? 0.1 : 0.075), code: blend(i.page, i.ink, 0.045), select: get('--select-bg', i.plate),
      py: { code: get('--vs-fg', i.ink), comment: get('--vs-comment', i.muted), string: get('--vs-str', i.ink), keyword: get('--vs-keyword', i.ink), name: get('--vs-fn', i.ink), number: get('--vs-num', i.ink) },
    };
    strips.clear(); cloth.palette(); focus.palette?.();
  }
  const font = (size, weight = 400, face = 'sans') => `${weight} ${size}px ${host.fonts[face]}`;
  const FONTS = { title: () => font(15.5, 600), foot: () => font(14.5, 600), named: () => font(14), said: () => font(14), small: () => font(12.5), where: () => font(13) };
  function wrap(s, wide, style) {
    ctx.font = FONTS[style]();
    const out = ['']; let known = widths.get(style); if (!known) widths.set(style, known = new Map());
    const w = (v) => { let q = known.get(v); if (q === undefined) known.set(v, q = ctx.measureText(v).width); return q; };
    for (const word of String(s).split(/(?<=[-_/])| /)) { const last = out.at(-1), next = last ? `${last}${/[-_/]$/.test(last) ? '' : ' '}${word}` : word; if (last && w(next) > wide) out.push(word); else out[out.length - 1] = next; }
    return out;
  }
  function text(s, x, y, { size = 14, weight = 400, face = 'sans', color = ink.ink, align = 'left' } = {}) { ctx.font = font(size, weight, face); ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color; ctx.fillText(s, x, y); }

  function resize() {
    ({ w: W, h: H } = host.size);
    if (!D) return;
    widths.clear();
    L ||= createPhoneLayout({ ...D, groups: cloth.named(), ask: D.items.get(ASKED) || null });
    L.resize({ w: W, h: H, insets: host.insets, wrap });
  }

  /* ---- What a program needs before it can be read --------------------------------- */
  function stripOf(p) {
    let c = strips.get(p.i);
    if (!c) strips.set(p.i, c = paintStrip(sources.get(p.i)?.runs || p.rows || (p.rows = rowsOf(p)), { cols: COLUMNS, ink: ink.ink, dark: ink.dark }));
    return c;
  }
  // After a request that failed the next one waits, however often it is drawn.
  let notBefore = 0;
  function failed() {
    if (destroyed || host.signal?.aborted) return;
    notBefore = performance.now() + 4000;
    setTimeout(() => { if (!destroyed) host.request(); }, 4050);
  }
  function fetchWords() {
    if (!asked && performance.now() >= notBefore) { asked = true; loadWords(host.rattle, { signal: host.signal }).then((v) => { wording = v; host.request(); }).catch(() => { asked = false; failed(); }); }
  }
  function fetchText(p) {
    if (performance.now() < notBefore || sources.has(p.i)) return;
    sources.set(p.i, null);
    Promise.all(p.files.map((f) => loadSource(f, { signal: host.signal }))).then((parts) => {
      const src = { runs: [], lines: [], functions: [], missing: false };
      parts.forEach((part, k) => {
        const f = p.files[k], facts = part.lines ? lineFacts(part.text) : null;
        if (!facts) src.missing = true;
        for (let l = 0; l < f.lines; l += 1) { src.runs.push(facts?.runs[l] || []); src.lines.push(part.lines?.[l] ?? ''); }
        if (facts) src.functions.push(...part.functions.map(([a, z, name]) => ({ a: a + f.from, z: z + f.from, name })));
      });
      sources.set(p.i, src); if (!src.missing) strips.delete(p.i); host.request();
    }).catch(() => { if (!host.signal?.aborted) sources.delete(p.i); failed(); });
  }

  /* ---- Cameras --------------------------------------------------------------------- */
  const end = (cam) => (cam.t === undefined ? cam : end(cam.b));
  const idOf = (cam) => `${cam.v}|${cam.f ?? ''}|${cam.p ?? ''}|${cam.c ?? ''}`;
  /** What each contract of a program answers and claims, once it is here. */
  const told = new Map(), proofOf = (r) => (r.kind === 'dafny' ? host.model.kernelById.get(r.name) || host.model.cores.find((k) => k.proofId === r.name) : null);
  function claimsOf(cam) {
    if (cam.p === undefined || !wording) return null;
    if (!told.has(cam.p)) told.set(cam.p, new Map(D.programs[cam.p].items.map((r) => [r.name, { question: wording.questions.get(r.name) || proofOf(r)?.question, claim: wording.claims.get(r.name) }])));
    return told.get(cam.p);
  }
  const boxFor = (cam) => ({ x: EDGE, y: L.top + 8 - (cam.y || 0), w: W - 2 * EDGE, h: H - L.top - L.bottom - 16 });
  function kept(cam) {
    const v = cam.v === 'contract' ? { tall: focus.height(cam.c, boxFor(cam)) + 24 } : { claims: claimsOf(cam) };
    const to = L.kept(cam, v);
    left.set(idOf(to), to.y);
    return to;
  }
  const again = (cam) => kept({ ...cam, x: 0, y: left.get(idOf(cam)) ?? 0 });
  const programCam = (i) => again({ v: 'program', f: D.programs[i].family, p: i });
  function familyCam(id, i = null) {
    const cam = { v: 'family', f: id };
    if (i === null) return again(cam);
    return kept({ ...cam, y: L.stand({ ...cam, y: 0, x: 0 }, i).box.y - L.top, x: 0 });
  }
  /** The whole map, from its top. */
  const home = () => (L ? kept(START) : START);
  /** The whole map where the group this view belongs to stands, for a reader on the way back out. */
  function above(cam) {
    if (!L) return START;
    const c = end(cam), s = L.whole.sections.find((o) => o.f.id === c.f);
    return c.v === 'whole' ? c : kept({ ...START, y: (s ?? L.whole.plait).y - 8 });
  }
  function cameraFor(key, { level, line } = {}) {
    if (!L) return null;
    const one = Array.isArray(key) ? key[0] : key, f = D.families.find((o) => o.key === one || o.id === one), r = D.items.get(one), p = r ? D.programs[r.p] : D.byKey.get(one);
    const from = pressed; pressed = null;
    if (one === 'shared') return kept({ v: 'whole', y: L.whole.plait.y - 8 });
    if (f) return familyCam(f.id, f.list.some((o) => o.i === from) ? from : null);
    if (!p) return kept({ v: 'whole', y: 0 });
    if (level === 'family' && !p.aside) return familyCam(p.family, p.i);
    if (level === 'lines' || line) return L.lineCam(p.i, line || r?.line || p.items[0]?.line || 1);
    if (r && r.kind !== 'dafny' && level !== 'program') return { v: 'contract', f: p.family, p: p.i, c: r.name, y: 0, x: 0, back: left.get(idOf({ v: 'program', f: p.family, p: p.i })) || 0 };
    const cam = programCam(p.i);
    if (!r) return cam;
    const card = L.programOf(p, claimsOf(cam)).cards.find((o) => o.r === r);
    return card ? kept({ ...cam, y: card.y - (H - L.top - L.bottom) * 0.3 }) : cam;
  }
  function between(a, b) {
    if (!L) return { ms: 1, at: () => b };
    const same = a.t === undefined && idOf(a) === idOf(b), num = (k, t, d = 0) => lerp(a[k] ?? d, b[k] ?? d, t);
    if (same) return { ms: 380, at: (t) => (t >= 1 ? b : { ...b, y: num('y', move(t)), x: num('x', move(t)), k: num('k', move(t), 1) }) };
    return { ms: 620, at: (t) => (t >= 1 ? b : { a, b, t: move(t), k: a.k && lerp(a.k, 1, move(t)), kx: a.kx, ky: a.ky }) };
  }
  function placeOf(cam) {
    const c = end(cam), p = D && c.p !== undefined ? D.programs[c.p] : null;
    return { level: c.v, family: c.v === 'whole' || p?.aside ? null : c.f ?? null, comp: p?.comp ? p.id : null, contract: c.v === 'contract' ? c.c : null, line: c.v === 'lines' ? L.lineAt(c, L.top + (H - L.top - L.bottom) * 0.34) : null };
  }
  // A finger on the picture of a contract: up and down scrolls the page, as
  // anywhere else; sideways, or a tap, moves the box.
  let grip = null;
  function touch(event, cam, phase, spot) {
    if (phase === 'key') return focus.input(event, boxFor(cam), phase, spot);
    if (phase === 'move') return event.pointerType === 'mouse' && !event.buttons && focus.input(event, boxFor(cam), phase, spot);
    if (phase === 'down') grip = focus.point(spot, boxFor(cam), true) ? { x: spot[0], y: spot[1], way: null } : null;
    if (phase === 'up' && grip && !grip.way) focus.point(spot, boxFor(cam));
    return false;
  }
  function panned(cam, dx, dy) {
    if (grip && cam.v === 'contract' && cam.k === undefined) {
      grip.way ||= Math.abs(dx) > Math.abs(dy) ? 'box' : 'page';
      grip.x += dx; grip.y += dy;
      if (grip.way === 'box') { focus.point([grip.x, grip.y], boxFor(cam)); return cam; }
    }
    return scrolled(cam, dx, dy);
  }
  const scrolled = (cam, dx, dy) => (!L || cam.t !== undefined ? cam : kept({ ...cam, y: (cam.y || 0) - dy, x: (cam.x || 0) - dx }));    // a pinch pans too, and keeps how far it has gone
  const zoomed = (cam, k, x, y) => ({ ...end(cam), k: clamp((cam.k ?? 1) * k, 0.6, 1.7), kx: x, ky: y });
  /** A pinch let go of: one level closer to what is under it, or one level back. */
  function rested(cam) {
    if (!L || cam.k === undefined) return null;
    const still = { ...cam, k: undefined };
    if (cam.k > 1.2) { const hit = pick(still, cam.kx, cam.ky, 12); return (hit && cameraFor(hit.key, cam.v === 'program' && hit.line && hit.part !== 'cell' ? { line: hit.line, level: 'lines' } : {})) || still; }
    if (cam.k < 0.83) return cam.v === 'contract' || cam.v === 'lines' ? programCam(cam.p) : cam.v === 'program' && !D.programs[cam.p].aside ? familyCam(cam.f, cam.p) : cam.v === 'whole' ? still : above(cam);
    return still;
  }

  /* ---- The drawing ------------------------------------------------------------------ */
  /** Where a program stands: at one place, or on its way between two. */
  function stand(cam, p) {
    if (cam.t === undefined) { const s = L.stand(cam, p.i, claimsOf(cam)); return s && { strip: s.strip, cells: s.cells, tie: cam.v === 'whole' || cam.v === 'lines' ? 0 : 1, bold: cam.v === 'whole' ? 0 : 1, read: cam.v === 'lines' ? 1 : 0, alpha: 1 }; }
    const a = stand(cam.a, p), b = stand(cam.b, p), t = cam.t;
    if (!a && !b) return null;
    // Shown at one end only: it stays where it is and fades.
    if (!a || !b) { const s = a || b, k = a ? 1 - smooth(t, 0, 0.45) : smooth(t, 0.55, 1); return { ...s, alpha: s.alpha * k }; }
    // While a strip turns, its contracts step back so that the turn can be followed.
    const dip = a.strip.turn === b.strip.turn ? 1 : 1 - 0.7 * Math.sin(Math.PI * t);
    return {
      strip: turned(a.strip, b.strip, t), read: smooth(lerp(a.read, b.read, t), 0.7, 1), bold: lerp(a.bold, b.bold, t), alpha: lerp(a.alpha, b.alpha, t),
      tie: t < 0.5 ? a.tie * (1 - smooth(t, 0, 0.25)) : b.tie * smooth(t, 0.8, 1), upright: t < 0.5 ? a.upright : b.upright,
      cells: (r) => { const u = a.cells(r), v = b.cells(r); return u && v ? { ...mixed(u, v, t), alpha: dip } : u ? { ...u, alpha: 1 - smooth(t, 0, 0.4) } : v ? { ...v, alpha: smooth(t, 0.6, 1) } : null; },
    };
  }

  function draw(cam) {
    if (!L) { text('Reading 88 programs', W / 2, H / 2, { size: 15, color: host.inks.muted, align: 'center' }); return; }
    const to = end(cam);
    fetchWords();
    if (to.v === 'program' || to.v === 'lines') fetchText(D.programs[to.p]);
    ctx.save();
    // A pinch is felt at once; the level changes when it is let go.
    if (cam.k && cam.k !== 1) { const s = clamp(1 + (cam.k - 1) * 0.5, 0.86, 1.2); ctx.translate(cam.kx, cam.ky); ctx.scale(s, s); ctx.translate(-cam.kx, -cam.ky); }
    words(cam, 1, 'under');
    for (const p of D.programs) {
      const s = stand(cam, p);
      if (!s || s.alpha < 0.01) continue;
      strip(p, s); cells(p, s);
    }
    words(cam, 1, 'over');
    ctx.restore();
    contract(cam);
  }
  /** Each view's own words, fading as one view gives way to the next. */
  function words(cam, alpha, when) {
    if (alpha <= 0.01) return;
    if (cam.t !== undefined) { words(cam.a, alpha * (1 - smooth(cam.t, 0, 0.35)), when); words(cam.b, alpha * smooth(cam.t, 0.65, 1), when); return; }
    ctx.globalAlpha = alpha;
    if (when === 'under') { if (cam.v === 'whole') sections(cam, alpha); else if (cam.v === 'family') rows(cam, alpha); else if (cam.v === 'program') cards(cam, alpha); } else if (cam.v === 'lines') reading(cam, alpha);
    ctx.globalAlpha = 1;
  }

  /** One lit line of one program, and the question it asks. */
  function asks(cam, alpha) {
    const q = L.whole.ask, dy = L.top - cam.y; if (!q || q.end + dy < 0) return;
    const p = D.programs[q.r.p], s = { ...q.strip, y: q.strip.y + dy }, a = alpha * host.lit(q.r.key), color = ink.kind[q.r.kind], wide = W - 2 * EDGE;
    strip(p, { strip: s, alpha, read: 0, bold: 1 });
    const question = wording?.questions.get(q.r.name), m = pointOf(s, p.n, q.r.line, 0), high = s.w;
    ctx.globalAlpha = a * smooth(host.opening ?? 1, 0.6, 1);
    ctx.strokeStyle = ink.ink; ctx.lineWidth = 1.5; ctx.strokeRect(m.x - 3.5, s.y - high - 1.5, 7, high + 3);
    q.where.forEach((v, k) => text(v, EDGE, q.said + dy + k * 17, { size: 13, color: ink.muted }));
    if (!wording) return;
    ctx.fillStyle = color; ctx.fillRect(EDGE, q.head + dy - 10, 10, 10);
    text(question ? 'This lit line asks a proved function' : 'This lit line uses a proved contract', EDGE + 16, q.head + dy, { size: 13.5, weight: 600, color: ink.soft });
    // As large as two lines allow.
    let size = 21, rows; do { ctx.font = font(size, 600, 'serif'); rows = broken(question || q.r.label, wide); size -= 1; } while (rows.length > 2 && size > 14); size += 1;
    rows.forEach((v, k) => text(v, EDGE, q.words + dy + k * 26, { size, weight: 600, face: 'serif' }));
    // From the words down to the line, clear of the letters.
    const foot = q.words + dy + (rows.length - 1) * 26 + 9; ctx.fillStyle = color; ctx.fillRect(m.x - 0.75, foot, 1.5, Math.max(0, s.y - high - 3 - foot));
  }
  function broken(s, wide) { const out = ['']; for (const w of s.split(' ')) { const t = `${out.at(-1)} ${w}`.trim(); if (ctx.measureText(t).width > wide) out.push(w); else out[out.length - 1] = t; } return out; }

  function sections(cam, alpha) {
    asks(cam, alpha);
    const dy = L.top - cam.y, small = 11.5;
    const turned = (s, y) => { ctx.save(); ctx.translate(EDGE + 4, y); ctx.rotate(-Math.PI / 2); text(s, 0, 0, { size: small, weight: 600, color: ink.soft, align: 'center' }); ctx.restore(); };
    const heading = (name, said, y) => { text(name, EDGE, y + 20, { size: 20, weight: 600, face: 'serif' }); text(said, EDGE, y + 41, { size: 14, color: ink.muted }); };
    for (const s of L.whole.sections) {
      if (s.y + dy > H || s.end + dy < 0) continue;
      const all = s.f.list.reduce((n, p) => n + p.items.length - p.dafny, 0);
      ctx.globalAlpha = alpha * host.lit(s.f.key);
      heading(s.f.name, `${many(s.f.list.length, 'program')}, ${many(all, 'contract')}`, s.y + dy);
      for (const r of s.rows) {
        const g = r.ground + dy, x1 = W - EDGE, sy = 172 / MAXN;
        const rule = (y, n) => { ctx.fillStyle = ink.hair; ctx.fillRect(54, Math.round(y), x1 - 54, 1); text(n, 51, y + 4, { size: small, color: ink.muted, align: 'right' }); };
        for (let n = 1000; g - n * sy > r.y + dy - 4; n += 1000) rule(g - n * sy, nf.format(n));
        for (let n = 5; n * 9.5 <= r.foot - r.ground - 4; n += 5) rule(g + 6 + n * 9.5 - 1, String(n));
        ctx.fillStyle = ink.muted; ctx.fillRect(54, Math.round(g) + 2, x1 - 54, 1);
        for (const p of r.list) if (p.m > 1) {
          const b = L.stand(cam, p.i).box, y = Math.round(r.y + dy) - 6, x = b.x + b.w * 0.1 / p.m, w = b.w - (b.w * 0.2) / p.m;
          ctx.fillStyle = ink.muted; ctx.fillRect(x, y, w, 1.5); ctx.fillRect(x, y, 1.5, 4); ctx.fillRect(x + w - 1.5, y, 1.5, 4);
          text(many(p.n, 'line'), Math.max(x + w / 2, EDGE + 60), y - 6, { size: 12, weight: 600, color: ink.soft, align: 'center' });
        }
        for (const n of r.names) {
          const b = L.stand(cam, n.p.i).box, y = Math.round(n.y + dy + n.step / 2), at = Math.round(n.at + dy), size = n.step < 18 ? 12.5 : 14;
          ctx.fillStyle = ink.muted; ctx.fillRect(b.x + b.w, at, n.lane - b.x - b.w + 1, 1); ctx.fillRect(n.lane, Math.min(y, at), 1, Math.abs(y - at) + 1); ctx.fillRect(n.lane, y, n.x - 4 - n.lane, 1);
          n.lines.forEach((v, k) => { ctx.font = font(size); ctx.fillStyle = ink.page; ctx.fillRect(n.x - 3, y - n.step / 2 + k * n.step, ctx.measureText(v).width + 6, n.step); text(v, n.x, y + size * 0.36 + k * n.step, { size, color: ink.soft }); });
        }
        if (r.ground - r.y > 88) turned('Lines of Python', g - (r.ground - r.y) / 2); if (r.foot - r.ground > 66) turned('Contracts', g + 6 + (r.foot - r.ground) / 2);
      }
    }
    const v = L.whole.plait;
    if (v.y + dy < H && v.end + dy > 0) {
      ctx.globalAlpha = alpha;
      const n = (model.rattle?.shared || []).reduce((q, o) => q + o.ruleNames.length, 0);
      heading('Shared code', `${many(n, 'contract')} and ${many(model.cores.length, 'Dafny proof')} that serve many programs`, v.y + dy);
      ctx.globalAlpha = 1;
      for (const b of v.bands) if (b.y + dy < H && b.y + b.h + dy > 0) cloth.plait(bandBox(b, dy), { alpha, groups: b.groups });
    }
  }
  // The band is laid out where it stands on the page and moved with it.
  const bandBox = (b, dy) => ({ x: b.x, y: b.y + dy, w: b.w, h: b.h });

  function rows(cam, alpha) {
    const dy = L.top - cam.y, v = L.familyOf(cam.f);
    ctx.globalAlpha = alpha;
    text('Each strip is one program, from its first line', EDGE, dy + 17, { size: 13.5, color: ink.muted });
    text('at the left to its last. A lit line uses a contract.', EDGE, dy + 34, { size: 13.5, color: ink.muted });
    for (const { p, name, y } of v.rows) {
      if (y + dy > H || y + 190 + dy < 0) continue;
      ctx.globalAlpha = alpha * host.lit(p.key);
      name.forEach((s, k) => text(s, EDGE, y + dy + 15 + k * 21, { size: 15.5, weight: 600 }));
      text(`${many(p.n, 'line')}, ${many(p.stack.length, 'contract')}${p.dafny ? `, ${many(p.dafny, 'Dafny proof')}` : ''}`, EDGE, y + dy + 14 + name.length * 21, { size: 13.5, color: ink.muted });
    }
  }

  function kindAndLine(r, x, y) {
    text(KIND[r.kind], x, y, { size: 13, weight: 600, color: ink.word[r.kind] });
    const w = ctx.measureText(KIND[r.kind]).width; text(`line ${nf.format(r.fileLine)}`, x + w + 10, y, { size: 13, color: ink.muted });
  }
  function cards(cam, alpha) {
    const p = D.programs[cam.p], dy = L.top - cam.y, x = L.CARDS + L.PICTURE + 12;
    for (const c of L.programOf(p, claimsOf(cam)).cards) {
      const y = c.y + dy; if (y > H || y + c.h < 0) continue;
      ctx.globalAlpha = alpha * host.lit(c.r.key);
      c.label.forEach((s, k) => text(s, x, y + 14 + k * 20, { size: 15.5, weight: 600 }));
      c.named.forEach((s, k) => text(s, x, y + 14 + c.label.length * 20 + k * 18, { size: 14, color: ink.soft }));
      kindAndLine(c.r, x, y + c.beside - 5);
      const y2 = y + Math.max(L.PICTURE, c.beside) + 8;
      c.text.forEach((s, k) => text(s, L.CARDS, y2 + 13 + k * 19.5, { size: 14, color: ink.soft }));
    }
  }

  const written = () => smooth(host.opening ?? 1, 0, 0.7);
  function strip(p, s) {
    const { strip: q } = s, sy = q.len / p.n, a = s.alpha * host.lit(p.key), src = sources.get(p.i), upTo = Math.ceil(p.n * written());
    if (sy <= 0 || a < 0.01) return;
    const upright = Math.abs(q.turn) < 0.001, reads = s.read > 0 && src && !src.missing ? s.read : 0;
    if (upright && (q.y > H || q.y + q.len < 0) || !upright && (q.y > H + 60 || q.y < -60 - (Math.abs(q.turn) < 1 ? q.len : 0))) return;
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate((q.turn * Math.PI) / 2);
    ctx.imageSmoothingQuality = 'high'; ctx.imageSmoothingEnabled = sy < 3;    // close up, before the text is there, its shape stays sharp
    for (let j = 0; j < p.m; j += 1) {
      const c = column(q, p.n, j), l0 = j * MAXN, n = Math.min(c.rows, upTo - l0); if (n <= 0) continue;
      const from = upright ? Math.max(0, Math.floor((-q.y - c.y) / sy)) : 0, to = upright ? Math.min(n, Math.ceil((H - q.y - c.y) / sy)) : n;
      if (to <= from) continue;
      ctx.globalAlpha = a; ctx.fillStyle = s.read > 0 ? ink.code : ink.strip; ctx.fillRect(c.x, c.y + from * sy, s.read > 0 ? Math.max(q.w, W) : q.w, (to - from) * sy);
      if (reads < 1) { ctx.globalAlpha = a * (1 - reads); ctx.drawImage(stripOf(p), 0, l0 + from, COLUMNS, to - from, c.x, c.y + from * sy, q.w, (to - from) * sy); }
      if (j && s.strip.fold < 0.5 && s.read === 0) { ctx.globalAlpha = a; }
    }
    ctx.restore();
    if (reads > 0) lines(p, q, src, a * reads);
    marks(p, s, a, sy, upTo);
  }
  /** Each line that uses a contract, lit across the strip and never too thin to see. */
  function marks(p, s, a, sy, upTo) {
    const q = s.strip, high = Math.max(sy, lerp(2, 3, s.bold)), turn = (q.turn * Math.PI) / 2, read = s.read > 0;
    for (const r of p.items) {
      if (r.line > upTo) continue;
      const m = pointOf(q, p.n, r.line, 0); if (m.y > H + 20 || m.y < -20) continue;
      if (r.kind === 'dafny' && !read) { const c = pointOf(q, p.n, r.line, 0.5); cloth.knot(r.key, c.x, c.y, clamp(q.w * 0.42, 3.4, lerp(6, 9, s.bold)), { alpha: a }); continue; }
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(turn); ctx.fillStyle = ink.kind[r.kind];
      if (read) { ctx.globalAlpha = a * 0.2; ctx.fillRect(0, -high / 2, Math.max(q.w, W), high); ctx.globalAlpha = a; ctx.fillRect(-GUTTER + 2, -high / 2, 4, high); } else { ctx.globalAlpha = a; ctx.fillRect(0, -high / 2, q.w, high); }
      ctx.restore();
    }
  }
  /** Each contract's picture, and the tie from its line. */
  function cells(p, s) {
    const lift = smooth(host.opening ?? 1, 0.4, 1);
    for (const r of p.items) {
      const c = s.cells(r); if (!c) continue;
      const a = s.alpha * (c.alpha ?? 1) * host.lit(r.key) * lift, y = c.y - (1 - lift) * 14;
      if (s.tie > 0.01 && a > 0.01) tie(p, s, r, c, a * s.tie);
      if (y > H || y + c.h < 0 || a < 0.01) continue;
      if (r.kind === 'dafny') cloth.knot(r.key, c.x + c.w / 2, y + c.h / 2, clamp(Math.min(c.w, c.h) * 0.45, 3.4, 26), { alpha: a });
      else if (!cloth.cell(r.name, c.x, y, c.w, c.h, { alpha: a })) { ctx.globalAlpha = a; ctx.fillStyle = cloth.flat(r.name); ctx.fillRect(c.x, y, c.w, c.h); ctx.globalAlpha = 1; }
      if (host.chosen === r.key && c.w > 20) { ctx.globalAlpha = a; ctx.strokeStyle = ink.ink; ctx.lineWidth = 2; ctx.strokeRect(c.x - 3, y - 3, c.w + 6, c.h + 6); ctx.globalAlpha = 1; }
    }
  }
  function tie(p, s, r, c, a) {
    const lying = s.strip.turn < -0.5, m = pointOf(s.strip, p.n, r.line, lying ? 0 : 1), x = lying ? c.x + c.w / 2 : c.x - 3, y = lying ? c.y - 2 : c.y + c.h / 2;
    if ((m.y > H && y > H) || (m.y < 0 && y < 0)) return;
    // A card scrolled away keeps no line across the others.
    const away = lying ? 1 : smooth(y, L.top - 30, L.top + 10) * (1 - smooth(y, H - L.bottom - 10, H - L.bottom + 30));
    if (away <= 0.01) return;
    ctx.globalAlpha = a * away * 0.85; ctx.strokeStyle = ink.kind[r.kind]; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(m.x, m.y);
    if (lying) ctx.bezierCurveTo(m.x, (m.y + y) / 2, x, (m.y + y) / 2, x, y); else ctx.bezierCurveTo((m.x + x) / 2, m.y, (m.x + x) / 2, y, x, y);
    ctx.stroke(); ctx.globalAlpha = 1;
  }

  /* ---- Reading the Python ---------------------------------------------------------------- */
  function lines(p, q, src, alpha) {
    const sy = q.len / p.n, a = Math.max(0, Math.floor(-q.y / sy)), z = Math.min(p.n, Math.ceil((H - q.y) / sy));
    ctx.font = font(12.5, 400, 'mono'); ctx.textBaseline = 'middle';
    const step = ctx.measureText('0'.repeat(50)).width / 50;
    ctx.globalAlpha = alpha; ctx.textAlign = 'left';
    for (let l = a; l < z; l += 1) for (const [col, n, cls] of src.runs[l]) { ctx.fillStyle = ink.py[CLASS[cls]]; ctx.fillText(src.lines[l].substr(col, n), q.x + 6 + col * step, q.y + (l + 0.5) * sy); }
    // The numbers stay when a long line is drawn aside.
    ctx.fillStyle = ink.page; ctx.fillRect(0, 0, GUTTER, H); ctx.textAlign = 'right'; ctx.fillStyle = ink.muted; ctx.font = font(12, 400, 'mono');
    for (let l = a; l < z; l += 1) ctx.fillText(String(l + 1 - p.files.findLast((f) => l >= f.from).from), GUTTER - 8, q.y + (l + 0.5) * sy);
    ctx.globalAlpha = 1;
  }
  const nearest = (cam) => { const p = D.programs[cam.p], at = L.lineAt(cam, L.top + (H - L.top - L.bottom) * 0.34); return p.items.reduce((b, r) => (!b || Math.abs(r.line - at) < Math.abs(b.line - at) ? r : b), null); };
  /** The file and function above the text, and the nearest contract under it. */
  function reading(cam, alpha) {
    const p = D.programs[cam.p], src = sources.get(p.i), line = L.lineAt(cam, L.top + L.HEAD + 4), file = p.files.findLast((f) => line > f.from), f = src?.functions.filter((o) => o.a <= line && o.z >= line).at(-1);
    ctx.globalAlpha = alpha; ctx.fillStyle = ink.page; ctx.fillRect(0, 0, W, L.top + L.HEAD - 2);
    ctx.fillStyle = ink.line; ctx.fillRect(0, L.top + L.HEAD - 3, W, 1);
    const said = src?.missing ? 'The text differs from the recorded file' : f?.name || file.name; let size = 13; ctx.font = font(size, 400, 'mono');
    const wide = ctx.measureText(said).width; if (wide > W - 2 * EDGE) size = Math.max(10, (size * (W - 2 * EDGE)) / wide);
    text(said, EDGE, L.top + 21, { size, face: 'mono', color: ink.soft });
    const r = nearest(cam), y = H - L.bottom - FOOT; if (!r) return;
    ctx.globalAlpha = alpha; ctx.fillStyle = ink.page; ctx.fillRect(0, y, W, FOOT + L.bottom); ctx.fillStyle = ink.line; ctx.fillRect(0, y, W, 1);
    if (r.kind === 'dafny') cloth.knot(r.key, EDGE + 27, y + 39, 22, { alpha }); else cloth.cell(r.name, EDGE, y + 12, 54, 54, { alpha });
    const question = claimsOf(cam)?.get(r.name)?.question, x = EDGE + 66, label = wrap(question || r.label, W - EDGE - x, 'foot'), y0 = y + 22 + Math.max(0, 3 - label.length) * 9;
    ctx.globalAlpha = alpha;
    label.forEach((s, k) => text(s, x, y0 + k * 18, { size: 14.5, weight: 600 }));
    if (question) text(`${r.label}, line ${nf.format(r.fileLine)}`, x, y0 + label.length * 18 + 1, { size: 13, color: ink.muted }); else kindAndLine(r, x, y0 + label.length * 18 + 1);
  }

  /* ---- One contract ------------------------------------------------------------------------- */
  let opened = null;
  const openOf = (cam) => (cam.t === undefined ? (cam.v === 'contract' ? { cam, o: 1 } : null) : cam.b.v === 'contract' ? { cam: cam.b, o: cam.t } : end(cam.a).v === 'contract' ? { cam: end(cam.a), o: 1 - cam.t } : null);
  function contract(cam) {
    const on = openOf(cam);
    if (!on) { if (opened) { focus.close(); opened = null; } return; }
    const p = D.programs[on.cam.p], r = p.items.find((o) => o.name === on.cam.c), other = cam.t === undefined ? on.cam : cam.b.v === 'contract' ? cam.a : cam.b;
    const from = stand(other.t === undefined ? other : end(other), p)?.cells(r) || L.stand(on.cam, p.i)?.cells(r);
    ctx.globalAlpha = smooth(on.o, 0, 0.5); ctx.fillStyle = ink.page; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    opened = on.cam.c;
    focus.draw(opened, boxFor(on.cam), on.o, from);
  }

  /* ---- What is where -------------------------------------------------------------------------- */
  const inside = (b, x, y, s = 0) => b && x >= b.x - s && x <= b.x + b.w + s && y >= b.y - s && y <= b.y + b.h + s;
  function pick(cam, x, y, slop = 6) {
    if (!L || cam.t !== undefined || cam.v === 'contract') return null;
    const dy = L.top - cam.y;
    if (cam.v === 'whole') {
      const q = L.whole.ask; if (q && y >= q.y + dy && y <= q.end + dy) return { key: q.r.key, part: 'callout' };
      const s = y < L.whole.plait.y + dy ? L.whole.sections.findLast((o) => y >= o.y + dy - 12) : null;
      if (s) {
        // A press anywhere in a group opens it, at the program that was pressed.
        const row = s.rows.find((r) => y >= r.y + dy - 8 && y < r.end + dy + 14), named = row?.names.find((n) => x >= n.x - 6 && y >= n.y + dy - 3 && y <= n.y + dy + n.lines.length * n.step + 3)?.p, p = named ?? row?.list.find((o) => inside({ ...L.stand(cam, o.i).box, y: 0, h: H }, x, 1));
        pressed = p ? p.i : null;
        return { key: s.f.key, part: 'group' };
      }
      for (const b of L.whole.plait.bands) if (y >= b.y + dy && y < b.y + b.h + dy) { const o = cloth.plaitParts(bandBox(b, dy), b.groups).find((v) => inside({ ...v, y: b.y + dy, h: b.h }, x, y) && !v.key.startsWith('contract:')); return o ? { key: o.key, part: 'ground' } : null; }
      return null;
    }
    if (cam.v === 'family') { const p = L.familyOf(cam.f).rows.find((o) => inside(L.stand(cam, o.p.i).box, x, y))?.p; return p ? { key: p.key, part: 'name' } : null; }
    const p = D.programs[cam.p];
    if (cam.v === 'program') {
      if (x < L.CARDS - 14) { const s = L.stand(cam, p.i).strip, line = clamp(Math.ceil(((y - s.y) / s.len) * p.n), 1, p.n), near = p.items.reduce((b, r) => { const d = Math.abs(pointOf(s, p.n, r.line, 0).y - y); return d < b.d ? { d, r } : b; }, { d: slop + 4, r: null }).r; return { key: p.key, part: 'source', line: near ? near.line : line, file: p.files.findLast((f) => line > f.from).id }; }
      const c = L.programOf(p, claimsOf(cam)).cards.find((o) => y >= o.y + dy - 10 && y <= o.y + o.h + dy + 10);
      return c ? { key: c.r.key, part: 'cell', line: c.r.line, file: c.r.file } : null;
    }
    if (y > H - L.bottom - FOOT) { const r = nearest(cam); return r ? { key: r.key, part: 'cell' } : null; }
    const line = L.lineAt(cam, y), r = p.items.find((o) => Math.abs(o.line - line) <= 1);
    return r ? { key: r.key, part: 'mark', line: r.line, file: r.file } : null;
  }
  function boxOf(cam, key) {
    if (!L) return null;
    const c = end(cam), f = D.families.find((o) => o.key === key), r = D.items.get(key), p = r ? D.programs[r.p] : D.byKey.get(key);
    if (f && !f.aside) { if (c.v !== 'whole') return c.f === f.id ? { x: 0, y: L.top, w: W, h: H - L.top - L.bottom } : null; const s = L.whole.sections.find((o) => o.f === f); return { x: EDGE, y: s.y + L.top - c.y, w: W - 2 * EDGE, h: s.end - s.y }; }
    if (!p) return null;
    if (p.aside && c.v === 'whole') { for (const b of L.whole.plait.bands) { const o = cloth.plaitParts(bandBox(b, L.top - c.y), b.groups).find((v) => v.key === key); if (o) return { x: o.x, y: o.y, w: o.w, h: o.h }; } return null; }
    const s = L.stand(c, p.i, claimsOf(c)); if (!s) return null;
    return (r && s.cells(r)) || s.box;
  }
  function next(cam, key, dx, dy) {
    if (!L) return null;
    const c = end(cam), r = D.items.get(key), p = r ? D.programs[r.p] : D.byKey.get(key) || (c.p !== undefined ? D.programs[c.p] : null);
    if (c.v === 'whole') { const all = D.families.filter((f) => !f.aside), k = all.findIndex((f) => f.key === key); return all[clamp(k + (dx || dy), 0, all.length - 1)].key; }
    if (c.v === 'family') { const list = D.families.find((f) => f.id === c.f).list, k = list.indexOf(p); return list[clamp(k + (dx || dy), 0, list.length - 1)].key; }
    if (dy) { const k = r ? p.items.indexOf(r) : dy > 0 ? -1 : p.items.length; return p.items[clamp(k + dy, 0, p.items.length - 1)]?.key || null; }
    const all = D.programs.filter((o) => o.aside === p.aside), k = all.indexOf(p); return all[clamp(k + dx, 0, all.length - 1)].key;
  }

  const ready = loadPrograms(model, { signal: host.signal, early: host.programs }).then((data) => { if (destroyed) return; D = data; model.programs = D.facts; resize(); host.request(); });
  palette(); resize();
  return {
    ready, resize, palette, draw, pick, boxOf, home, above, cameraFor, between, panned, zoomed, rested, placeOf, next,
    isHome: (cam) => cam.t === undefined && cam.v === 'whole' && cam.y < 4,
    scaleOf: (cam) => ({ whole: 1, family: 2, program: 3, lines: 4, contract: 5 })[end(cam).v],
    scrolled: (cam, dx, dy) => scrolled(cam, -dx, -dy),
    input: (event, cam, phase, spot) => (L && cam.v === 'contract' ? touch(event, cam, phase, spot) : false),
    give: (name, inputs) => focus.give(name, inputs),
    destroy() { destroyed = true; focus.destroy(); cloth.destroy(); },
  };
}
