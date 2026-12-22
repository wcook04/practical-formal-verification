// Below the workbench on /break: the other chosen functions, each with its
// own picture and how rare its wrong inputs are, and what every one-symbol
// change of all 877 functions came to. The bar is the guide's.

import { roughly } from './break-camera.js';
import { homeOf, modelOf, mutants, openingSides, sizeOf, studyOf, topIn } from './break-model.js';
import { css, inksFor, paint } from './break-paint.js';
import { CHOSEN, changeOf } from './break-set.js';
import { h, put } from './dom.js';
import { ONE_CHANGE } from './facts.js';
import { changeFigure } from './guide-figures.js';
import { num } from './instrument-words.js';
import { whenSeen } from './motion.js';
import { parseContract } from './rattle-eval.js';
import { contractTexts } from './thumbs.js';

const W = 300, H = 188;      // the picture of a card, in CSS pixels before it is fitted

/** One contract as served, ready to draw: { contract, examples, sides, model, home, kind }. */
function ready(entry, served) {
  const record = served.contracts[entry.name];
  const contract = parseContract(record.text, (record.helpers ?? []).map((n) => served.helpers[n] ?? '').join('\n'));
  const examples = record.cases.map((c) => Object.fromEntries(record.input_order.map((n, i) => [n, c.arguments[i]])));
  const wish = { ...entry, found: changeOf(entry, mutants(contract)) }, sides = openingSides(contract, wish, examples);
  return { contract, examples, wish, sides, model: modelOf(contract, contract, sides, examples), home: homeOf(contract, sides, examples, entry.home), kind: record.kind };
}

function draw(canvas, one) {
  const { model, home } = one, ctx = canvas.getContext('2d'), inks = inksFor(canvas, one.kind);
  // The card is wider than tall: the window keeps its corner and shows less of the upright side.
  const win = model.rows ? home : { ...home, h: (home.w * H) / W };
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, W, H);
  paint(ctx, model, { win, w: W, h: H, inks, top: topIn(model, win) });
  for (const s of model.spots) {
    const x = ((s.x + 0.5 - win.x) / win.w) * W, y = H - ((s.y + 0.5 - win.y) / win.h) * H;
    if (x < 0 || y < 0 || x > W || y > H) continue;
    for (const [r, c] of [[5.6, inks.ink], [3.9, inks.ground], [2.2, inks.ink]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = css(c); ctx.fill(); }
  }
}

/** How rare: "wrong on 1 input in 13 thousand trillion", from the exact count where there is one. */
export function rareWords(one) {
  const { contract, wish, sides, examples } = one, s = studyOf(contract, wish.found, sides, examples, wish), c = s.count;
  const wrong = c && (c.all ? c.wrong : c.every);
  if (!wrong) return null;
  const n = Number(sizeOf(contract)) / Number(wrong);
  return n < 10 ? `1 input in ${Math.round(n * 10) / 10}` : `1 input in ${roughly(n)}`;
}

export function gallery({ now, signal }) {
  const cards = CHOSEN.map((entry) => {
    const canvas = h('canvas', { class: 'bk-card__pic', width: W * 2, height: H * 2, 'aria-hidden': 'true' }), rare = h('span', { class: 'bk-card__rare' }, ' ');
    const el = h('a', { class: 'bk-card', href: `/break?of=${entry.name}`, 'data-route': '', 'aria-current': entry.name === now ? 'page' : null }, canvas, h('span', { class: 'bk-card__q' }, entry.question), rare);
    return { entry, el, canvas, rare, one: null };
  });
  const el = h('section', { class: 'bk-more', 'aria-labelledby': 'bk-more-h' },
    h('h2', { id: 'bk-more-h', class: 'bk-h' }, 'Eight functions where a wrong change passes every worked example'),
    h('p', { class: 'bk-more__say' }, 'Each picture shows a function before the change. Press one to see the change and where it is wrong. Under each is how often the changed function is wrong, over all its inputs.'),
    h('div', { class: 'bk-cards' }, cards.map((c) => c.el)));
  const repaint = () => cards.forEach((c) => c.one && draw(c.canvas, c.one));
  whenSeen(el, async () => {
    let served = null;
    try { served = await contractTexts(); } catch { /* the questions still link to their pages */ }
    if (!served) return;
    // One card at a time, so that the page above keeps answering.
    for (const c of cards) {
      if (signal?.aborted) return;
      await new Promise((go) => setTimeout(go, 0));
      c.one = ready(c.entry, served);
      draw(c.canvas, c.one);
      const words = rareWords(c.one);
      put(c.rare, words ? ['wrong on ', h('b', {}, words)] : 'wrong where no example looks');
    }
  });
  document.addEventListener('plectis:theme', repaint, { signal });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', repaint, { signal });
  return el;
}

export function missedBar() {
  return h('section', { class: 'bk-all', 'aria-labelledby': 'bk-all-h' },
    h('h2', { id: 'bk-all-h', class: 'bk-h' }, `Every one-symbol change of all ${num(ONE_CHANGE.contracts)} functions`),
    changeFigure(),
    h('p', { class: 'bk-all__more' }, `The ${num(ONE_CHANGE.passedButBroken)} are spread over ${num(ONE_CHANGE.contractsWithOne)} functions. `, h('a', { href: '/contracts', 'data-route': '' }, `Pick any of the ${num(ONE_CHANGE.contracts)}`), ' and change it there.'));
}
