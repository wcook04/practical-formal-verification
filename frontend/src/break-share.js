// The found state of /break as one still picture, 1200 by 630, for a shared
// link. The picture on the right is the page's own (break-picture.js), set
// at the end of its flight; the words and numbers are worked out here, from
// the served contract, as the page works them out.
//
//   shareStill('forecast_split_finding_code')  ->  Promise of a canvas, 2400 by 1260
//
// Run it on any page of the site, so that the fonts and tokens are there.

import { apiPath, getEnvelope } from './api.js';
import { homeOf, mutants, openingSides, sizeOf, studyOf } from './break-model.js';
import { MONO, css, inksFor } from './break-paint.js';
import { breakPicture } from './break-picture.js';
import { changeOf, wishFor } from './break-set.js';
import { h } from './dom.js';
import { show } from './instrument-words.js';
import { parseContract } from './rattle-eval.js';

const W = 1200, H = 630, SERIF = '"Plectis Serif", "Plectis Serif Fallback", Georgia, serif', SANS = '"Plectis Sans", "Plectis Sans Fallback", system-ui, sans-serif';

export async function shareStill(name = 'forecast_split_finding_code') {
  const { data } = await getEnvelope(apiPath('rattle', 'rules', name)), entry = wishFor(name);
  const contract = parseContract(data.contract_text.text, (data.helpers ?? []).map((x) => x.text).join('\n'));
  const examples = data.cases.map((c) => Object.fromEntries(data.input_order.map((n, i) => [n, c.arguments[i]])));
  const change = changeOf(entry, mutants(contract)), wish = { ...entry, found: change }, study = studyOf(contract, change, openingSides(contract, wish, examples), examples, wish);
  await Promise.all([`500 40px ${SERIF}`, `650 20px ${SANS}`, `400 20px ${SANS}`].map((f) => document.fonts.load(f)));

  // The picture, in a box off the edge of the page.
  const side = 508, picture = breakPicture({ scale: 2 }), box = h('div', { style: `position:fixed;left:-3000px;top:0;width:${side + 51}px`, 'aria-hidden': 'true' }, picture.el);
  picture.el.style.cssText = `display:block;--room:${side}`;
  document.body.append(box);
  const first = [study.sides.x, study.sides.y].filter(Boolean).map((n) => `${n} = ${show(study.input[n])}`).join(', ');
  picture.set({ model: study.model, home: homeOf(contract, study.sides, examples, entry.home), target: study.target, kind: data.kind, words: entry.words, word: 'example', changed: true, note: [first, `returns ${show(study.broken.result)}`, `should be ${show(study.broken.proved)}`] });
  picture.size(); picture.arrive();

  const out = h('canvas', { width: W * 2, height: H * 2 }), ctx = out.getContext('2d'), inks = inksFor(picture.el, data.kind);
  ctx.scale(2, 2);
  ctx.fillStyle = css(inks.ground); ctx.fillRect(0, 0, W, H);
  ctx.drawImage(picture.canvas, 634, 36, side + 51, side + 51);
  const text = (words, x, y, font, colour) => { ctx.font = font; ctx.fillStyle = css(colour); ctx.fillText(words, x, y); return x + ctx.measureText(words).width; };
  const X = 44;
  text('Change one symbol', X, 82, `500 46px ${SERIF}`, inks.ink);
  text('and see where', X, 134, `500 46px ${SERIF}`, inks.ink);
  text('the answer is wrong', X, 186, `500 46px ${SERIF}`, inks.red);

  // The changed line: the new symbol in place, the old one struck through above it.
  const line = contract.text.split('\n')[change.line], from = change.at - contract.text.split('\n').slice(0, change.line).join('\n').length - 1;
  const before = line.slice(0, from).trimStart(), after = line.slice(from + change.from.length);
  ctx.font = `500 21px ${MONO}`;
  const fit = Math.min(21, (21 * 530) / ctx.measureText(`${before} ${change.to} ${after}`).width), mono = `500 ${fit}px ${MONO}`, y = 268;
  ctx.fillStyle = css(inks.red, 0.16); ctx.fillRect(X, y - 48, 556, 68); ctx.fillStyle = css(inks.red); ctx.fillRect(X, y - 48, 4, 68);
  let x = text(before, X + 18, y, mono, inks.ink);
  ctx.font = `700 ${fit}px ${MONO}`;
  const w = ctx.measureText(change.to || ' ').width;
  ctx.beginPath(); ctx.roundRect(x, y - fit * 0.98, w + 14, fit * 1.34, 5); ctx.fillStyle = css(inks.red); ctx.fill();
  text(change.to || ' ', x + 7, y, `700 ${fit}px ${MONO}`, inks.onRed);
  ctx.font = `500 17px ${MONO}`; const old = ctx.measureText(change.from).width, ox = x + 7 + w / 2 - old / 2, oy = y - fit - 6;
  text(change.from, ox, oy, `500 17px ${MONO}`, inks.ink);
  ctx.strokeStyle = css(inks.red); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ox - 3, oy + 2); ctx.lineTo(ox + old + 3, oy - 13); ctx.stroke();
  text(after, x + w + 14, y, mono, inks.ink);

  // The worked examples, each with its tick.
  const n = examples.length, step = Math.min(42, 556 / n);
  examples.forEach((_, i) => {
    const left = X + i * step, up = 318;
    ctx.strokeStyle = css(inks.muted, 0.7); ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(left + 0.5, up + 0.5, step - 7, 30, 6); ctx.stroke();
    if (step > 24) { ctx.strokeStyle = css(inks.ink); ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const c = left + (step - 7) / 2; ctx.beginPath(); ctx.moveTo(c - 6.5, up + 16); ctx.lineTo(c - 1.5, up + 21); ctx.lineTo(c + 7, up + 10); ctx.stroke(); }
  });
  text(`${n} worked example${n === 1 ? '' : 's'}: ${n === 1 ? 'it still passes' : 'all still pass'}`, X, 382, `600 22px ${SANS}`, inks.ink);

  const units = contract.inputs.length === 1 ? 'inputs' : contract.inputs.length === 2 ? 'pairs' : 'combinations', c = study.count, wrong = c && (c.all ? c.wrong : c.every);
  // A count is written whole where it fits; otherwise one in how many, worked out from the same count.
  const whole = wrong ? `${wrong.toLocaleString('en-GB')} wrong ${units}` : '', big = `500 54px ${SERIF}`;
  ctx.font = big;
  const rare = wrong && ctx.measureText(whole).width > 560 ? Number(sizeOf(contract) / wrong) : 0;
  text(rare ? `1 in ${rare < 1e6 ? rare.toLocaleString('en-GB') : 'over a million'}` : whole || `A wrong ${units.slice(0, -1)}`, X, 474, big, inks.red);
  text(rare ? `${units === 'inputs' ? 'inputs' : `${units} of inputs`} gives a wrong answer` : wrong ? `out of ${sizeOf(contract).toLocaleString('en-GB')}` : 'that no worked example tries', X, 512, `500 27px ${SERIF}`, inks.ink);
  text('Practical Formal Verification', X, 590, `600 19px ${SANS}`, inks.muted);
  picture.destroy(); box.remove();
  return out;
}
