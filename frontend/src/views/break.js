// Change one symbol of a proved function: the worked examples run on the
// changed function, and when they all pass the picture draws back to every
// input there is and goes down to the ones that are now wrong.
//
//   /break?of=<contract>&change=<n>   n counts the contract's one-symbol
//   changes (rattle-mutants.js); an address with one opens on the end of it
//
// Everything about the changed function is worked out here, in the browser:
// Rattle was run on the function as written and on nothing else.

import { ApiError, apiPath, getEnvelope } from '../api.js';
import { at } from '../base.js';
import { breakCode } from '../break-code.js';
import { ALL, duration, rarity } from '../break-camera.js';
import { brokenRule, homeOf, modelOf, mutants, openingSides, sizeOf, studyOf } from '../break-model.js';
import { gallery, missedBar } from '../break-more.js';
import { breakPicture } from '../break-picture.js';
import { race } from '../break-race.js';
import { CHOSEN, changeOf, wishFor } from '../break-set.js';
import { listbox } from '../controls.js';
import { announce, fold, h, put } from '../dom.js';
import { num, show } from '../instrument-words.js';
import { reduced } from '../motion.js';
import { parseContract } from '../rattle-eval.js';
import { contractHref } from '../rattle.js';

const RACE_LIMIT = 60000;       // milliseconds before the random inputs stop by themselves
const plural = (n, one) => `${num(n)} ${one}${n === 1 ? '' : 's'}`;
const big = (n) => n.toLocaleString('en-GB');
const code = (t) => h('code', {}, t);

export async function mountBreak(root, { url, navigate, signal }) {
  const name = url.searchParams.get('of') || CHOSEN[0].name, wish = wishFor(name);
  let data = null;
  try { ({ data } = await getEnvelope(apiPath('rattle', 'rules', name), { signal })); } catch (error) {
    if (!(error instanceof ApiError) || error.kind !== 'not_found') throw error;
    root.append(h('div', { class: 'page' }, h('h1', { class: 'page-title' }, 'No contract has this name'),
      h('p', { class: 'page-lede' }, 'This page changes one symbol of a proved function, and the address names a function that is not among the 877. ', h('a', { href: '/break', 'data-route': '' }, 'Start with the dates of a forecast'), '.')));
    return () => {};
  }
  if (signal?.aborted) return () => {};

  const helpers = (data.helpers ?? []).map((x) => x.text).join('\n');
  const contract = parseContract(data.contract_text.text, helpers), changes = mutants(contract);
  const examples = data.cases.map((c) => Object.fromEntries(data.input_order.map((n, i) => [n, c.arguments[i]])));
  const size = sizeOf(contract), numbers = contract.inputs.filter((x) => x.type === 'u32').length;
  const [unit, units] = contract.inputs.length === 1 ? ['input', 'inputs'] : contract.inputs.length === 2 ? ['pair of inputs', 'pairs of inputs'] : ['combination of inputs', 'combinations of inputs'];
  const [short, shorts] = contract.inputs.length === 2 ? ['pair', 'pairs'] : ['input', 'inputs'];
  const codes = name.startsWith('body_');
  const best = wish ? changeOf(wish, changes) : null;
  const entry = wish && best ? { ...wish, found: best } : null;
  const opening = openingSides(contract, entry, examples);
  const start = data.contract_text.line_start;

  let study = null, now = null, run = 0, racing = null, tally = null, worker = null, current = null, outcome = null;

  /* The picture ------------------------------------------------------------------- */
  const hint = h('p', { class: 'bk-hint' });
  let heldWords = [];
  const picture = breakPicture({ onPoint: (p) => point(p) });
  const right = h('section', { class: 'bk-right', 'aria-label': 'Every input of the function' }, picture.el, hint);
  const proved = modelOf(contract, contract, opening, examples);
  const base = (sides, model) => ({ model, home: homeOf(contract, sides, examples, entry?.home), target: null, look: proved.spots[0] ?? { x: 0, y: 0 }, kind: data.kind, words: entry?.words, word: 'example', changed: false });
  function point(p) {
    if (!p && hovered !== null) { put(hint, `Worked example ${hovered + 1}: `, code(args(hovered)), ' must give ', h('b', {}, show(data.cases[hovered].result)), '.'); return; }
    if (!p || !current) {
      if (picture.found && study) { put(hint, current.model.cols ? 'Each square is one case' : `Each square is one ${unit}`, ', with the changed function\u2019s answer. ', h('b', { class: 'is-wrong' }, 'Red: wrong.'), heldWords.length > 1 ? [' ', heldWords] : ''); return; }
      put(hint, heldWords, contract.result === 'bool' ? ' Light: the answer is true. Dark: false.' : ' The lighter the place, the larger the answer.', ' Dots: the worked examples.', study?.fate === 'caught' ? [' ', h('b', { class: 'is-wrong' }, 'Red: wrong.')] : '');
      return;
    }
    const { sides } = current.model, r = current.model.read(p.x, p.y), inputs = current.model.inputsAt(p.x, p.y);
    const free = contract.inputs.filter((x) => !(x.name in (sides.held ?? {})));
    put(hint, code(free.map((x) => `${x.name} = ${show(inputs[x.name])}`).join(', ')), study ? ': the changed function returns ' : ': the answer is ',
      h('b', { class: r.wrong ? 'is-wrong' : '' }, show(r.value)), r.wrong ? [', and as proved it is ', h('b', {}, show(r.was))] : '');
  }
  function showSides(sides) {
    const names = Object.entries(sides.held ?? {});
    heldWords = names.length ? ['One slice of the inputs, at ', names.map(([n, v], i) => [i ? (i === names.length - 1 ? ' and ' : ', ') : '', code(`${n} = ${show(v)}`)]), '.']
      : [{ square: `Each place is one ${unit}.`, line: contract.inputs.length === 1 ? 'Each strip is one input.' : 'One input is a whole number and runs across. Each row is one setting of the others.', table: 'Every input is yes or no, so every case there is fits in one picture.' }[sides.kind]];
  }

  /* The code ------------------------------------------------------------------------ */
  const text = breakCode({ contract, start, changes, onChange: (i) => choose(i), onRules: () => { if (verdict.dataset.state === 'rest') rest(); room(); } });
  const state = h('span', { class: 'bk-pane__state' });
  const options = [...CHOSEN.map((c) => ({ value: c.name, label: c.question })), ...(wish ? [] : [{ value: name, label: name }])];
  const picker = listbox({ value: name, options, label: 'Function', onChange: (v) => navigate(`/break?of=${v}`) });
  const pane = h('div', { class: 'bk-pane' }, h('div', { class: 'bk-pane__bar' }, picker, state), text.el);

  /* The worked examples ---------------------------------------------------------------- */
  const args = (i) => contract.inputs.map((x) => `${x.name} = ${show(examples[i][x.name])}`).join(', ');
  const ticks = examples.map((_, i) => h('button', { type: 'button', class: 'bk-tick', 'aria-pressed': 'false', onclick: () => { keptTick = keptTick === i ? null : i; tests(i); }, onpointerenter: () => tests(i), onfocus: () => tests(i), onpointerleave: () => tests(), onblur: () => tests() }, h('span', {}, String(i + 1)), h('span', { class: 'bk-tick__m', 'aria-hidden': 'true' })));
  const testWords = h('p', { class: 'bk-tests__words' });
  let hovered = null, keptTick = null;   // a press keeps an example's words standing until the next press
  function tests(i = keptTick) {
    ticks.forEach((b, k) => b.setAttribute('aria-pressed', String(k === keptTick)));
    // What one example asks is said beside the picture, where the other readings are.
    hovered = i; point(null);
    const of = plural(examples.length, 'worked example'), one = examples.length === 1;
    if (outcome === 'running') { put(testWords, h('b', {}, of), one ? ' is running' : ' are running'); return; }
    const bad = outcome ? Object.values(outcome).filter((v) => !v).length : 0;
    put(testWords, h('b', {}, of), ': ', !outcome ? (one ? 'it passes' : 'all pass') : bad ? h('b', { class: 'is-wrong' }, `${bad === examples.length ? (one ? 'it' : 'all') : num(bad)} fail${bad === 1 ? 's' : ''}`) : h('b', {}, one ? 'it still passes' : 'all still pass'));
  }
  function tick(i, ok) { ticks[i].dataset.ok = ok === null ? '' : String(ok); ticks[i].setAttribute('aria-label', `Example ${i + 1}: ${args(i)}.${ok === null ? '' : ok ? ' Passes.' : ' Fails.'}`); }

  /* What it comes to --------------------------------------------------------------------- */
  const head = h('p', { class: 'bk-big' }), detail = h('div', { class: 'bk-detail' }), acts = h('div', { class: 'bk-acts' });
  const verdict = h('section', { class: 'bk-verdict', 'aria-label': 'What the change does' }, head, detail, acts);
  const button = (words, onclick, ink = false) => h('button', { type: 'button', class: `btn${ink ? ' btn--ink' : ''}`, onclick }, words);
  function tell(kind, title, body, buttons) {
    // At rest the words are the longest. Where the picture stands beside them their place is kept, so nothing below moves when a change is tried.
    if (kind === 'rest') verdict.style.minHeight = '';
    else if (verdict.dataset.state === 'rest' && matchMedia('(min-width: 1080px)').matches) verdict.style.minHeight = `${Math.ceil(verdict.getBoundingClientRect().height)}px`;
    const focus = acts.contains(document.activeElement);
    verdict.dataset.state = kind; right.dataset.state = kind;
    put(head, title); put(detail, body); put(acts, buttons);
    if (focus) acts.querySelector('button')?.focus({ preventScroll: true });
  }

  const slips = () => (tally ? tally.filter((t) => t.missed && t.broken).map((t) => t.index) : best ? [best.index] : []);
  /** The next change that gets past every worked example: the chosen one first, then those not yet tried. */
  function another() {
    const list = slips();
    if (best && now !== best.index && !text.fates.has(best.index)) return best.index;
    const i = list.find((x) => !text.fates.has(x)) ?? list[(list.indexOf(now) + 1) % Math.max(1, list.length)];
    return i === undefined || i === now ? null : i;
  }
  const missed = examples.length === 1 ? 'passes the example' : `passes all ${num(examples.length)} examples`;
  const showOne = (words, ink) => (another() === null ? null : button(words, () => choose(another()), ink));
  const here = () => `/break?${new URLSearchParams({ of: name, ...(now === null ? {} : { change: now }) })}`;
  const back = () => button('Put it back', () => choose(null));
  const contractLink = (words) => h('a', { class: 'bk-proved', href: contractHref(name, here()), 'data-route': '' }, words);
  // What the signs in this function's rules mean, for those that are there.
  const rules = contract.text.slice(0, contract.text.indexOf('\n{')), notation = [['≡', /≡/, 'equals'], ['ltb a b', /\bltb\b/, 'a < b'], ['leb a b', /\bleb\b/, 'a ≤ b'], ['eqb a b', /\beqb\b/, 'a = b'], ['cond t x y', /\bcond\b/, 'x if t is true, and y if not']]
    .filter(([, sign]) => sign.test(rules)).map(([word, , means]) => [word, means]);
  // How many inputs the proof covers: in full while that can be read, else as a power of 2.
  const bits = size.toString(2).length - 1, all = size > 10n ** 24n && size === 1n << BigInt(bits) ? ['2', h('sup', {}, String(bits))] : big(size);
  function rest() {
    const n = slips().length;
    tell('rest', changes.length ? 'Press a symbol to change it' : 'No symbol here can be changed',
      [h('p', {}, entry?.says ?? data.claim, ' A Python program calls it, and ', contractLink([`Rattle proved its rule${contract.ensures.length === 1 ? '' : 's'} for all `, all, ` ${units}`]), '.',
        codes ? ' The inputs are codes for the type and size of a Python value. The proof covers every number, including codes that no Python value gives.' : '', changes.length ? ' The symbols you can change are underlined.' : ' The body of this function is a single name or value.'),
      notation.length && text.rulesShown() ? h('p', { class: 'bk-signs' }, 'In the rules, ', notation.map(([word, means], i) => [i ? '; ' : '', code(word), ` means ${means}`]), '.') : null],
      changes.length ? [h('span', { class: 'bk-first' }, showOne('Show me one that passes and is wrong', true)), h('span', { class: 'bk-acts__say' }, !tally ? `${plural(changes.length, 'one-symbol change')} can be made here.` : n ? `Of the ${num(changes.length)} changes you can make, ${num(n)} pass${n === 1 ? 'es' : ''} every worked example and still break${n === 1 ? 's' : ''} a rule.` : `Every one of the ${num(changes.length)} changes you can make either fails a worked example or breaks no rule on the inputs tried.`)] : null);
  }

  const isExact = (e) => e.clause.op === '≡' && e.clause.args.some((x) => x.op === 'name' && x.name === 'result');
  const inputHere = (input) => code(contract.inputs.map((x) => `${x.name} = ${show(input[x.name])}`).join(', '));
  /** What the broken rule requires, and what the changed function returned. */
  function requires(b) {
    if (b.result === undefined) return ['the changed function gives no result, because a sum or difference leaves the range 0 to 4,294,967,295. As proved it returns ', h('b', {}, show(b.proved))];
    const e = contract.ensures[b.rule], returned = h('b', { class: 'is-wrong' }, show(b.result));
    return isExact(e) ? ['the rule ', e.name ? [code(e.name), ' '] : '', 'requires ', h('b', {}, show(b.proved)), '. The changed function returns ', returned] : ['the changed function returns ', returned, ', and the rule ', e.name ? [code(e.name), ' '] : '', 'is false for that'];
  }
  function counted(s) {
    const c = s.count;
    if (!c) return { head: `A wrong ${unit}`, of: 'that no worked example tries', rare: null };
    const wrong = c.all ? c.wrong : c.every ?? c.wrong, of = c.all ? c.of : c.everyOf ?? c.of;
    const rare = rarity(wrong, of), where = c.all || c.every ? '' : ' in the square shown', exact = `${big(wrong)} of the ${big(of)} ${units}${where}`;
    // A count of 16 figures or more is no use as a headline: how rare it is leads, and the count follows in the text.
    if (wrong >= 10n ** 15n) return { head: `Wrong on ${rare.words}`, of: where.trim(), rare, exact };
    return { head: `${big(wrong)} wrong ${wrong === 1n ? short : shorts}`, of: `out of ${big(of)}${where}`, rare };
  }
  function found() {
    const s = study, c = counted(s);
    tell('found', [h('span', { class: 'is-wrong' }, c.head), ' ', h('span', { class: 'bk-big__of' }, c.of)], [
      h('p', {}, 'At ', inputHere(s.input), ', ', requires(s.broken), '. ', s.broken.result === undefined ? 'So no proof of the changed function exists.' : 'The rule is false at this input, so no proof of the changed function exists.'),
      c.rare ? h('p', { class: 'bk-rare' }, c.exact ? `The exact count is ${c.exact}.` : `That is ${c.rare.words}${c.rare.time ? `, like ${c.rare.time}` : ''}.`,
        s.count.every ? ` The picture shows a few of those with ${Object.entries(s.sides?.held ?? s.model.sides.held ?? {}).map(([n, v]) => `${n} = ${show(v)}`).join(' and ')}.` : '') : null,
    ], [numbers ? button('Try random inputs', () => startRace(), true) : null, s.model.cols ? null : button('Play it again', () => { bringIn(right); play(); }), back(), copyLink(), showOne('Another change')]);
    point(null);
  }
  /** The address holds the function and the change: whoever opens it lands on the end. */
  function copyLink() {
    const b = button('Copy link', async () => {
      try { await navigator.clipboard.writeText(new URL(at(here()), location.href).href); b.textContent = 'Copied'; } catch { b.textContent = 'Copy the address above'; }
      setTimeout(() => { b.textContent = 'Copy link'; }, 1600);
    });
    return b;
  }
  function settle(s) {
    if (s.fate === 'slipped') { found(); return; }
    if (s.fate === 'caught') {
      const n = s.caught.length, e = examples[s.caught[0]];
      tell('caught', n === examples.length ? (n === 1 ? 'This change fails the worked example' : 'This change fails every worked example') : `This change fails ${num(n)} of the ${num(examples.length)} worked examples`,
        h('p', {}, `Example ${s.caught[0] + 1}: at `, inputHere(e), ', ', requires(brokenRule(contract, s.changed, e)), '.'), [showOne(`Show me a wrong change that ${missed}`, true), back()]);
      return;
    }
    const sure = s.count?.all && s.count.wrong === 0n;
    tell('none', sure ? `Still right on every ${unit}` : 'No wrong input found', h('p', {}, sure ? `Counted over all ${big(size)} ${units}: this change breaks no rule on any of them.` : 'Every worked example passes, and so does every other input this page tried. That is not a proof that none is wrong.'), [showOne('Show me one that is wrong', true), back()]);
  }

  const openLink = h('a', { href: contractHref(name, '/break'), 'data-route': '' }, 'Open this contract');

  /* One change, from the press to the end ---------------------------------------------------- */
  async function choose(index, { arrive = false } = {}) {
    run += 1; const mine = run;
    endRace(); picture.stop();
    now = index; keptTick = null;
    text.set(index); openLink.setAttribute('href', at(contractHref(name, here())));
    history.replaceState(history.state, '', at(here()));
    if (index === null) {
      study = null; outcome = null;
      ticks.forEach((_, i) => tick(i, true)); tests(); text.light(null);
      state.textContent = 'as Rattle proved it'; pane.dataset.state = 'proved';
      current = base(opening, proved); showSides(opening); picture.set(current); point(null); rest();
      await picture.home();
      return;
    }
    const m = changes[index];
    study = studyOf(contract, m, opening, examples, entry);
    text.mark(index, study.fate);
    text.light(study.broken?.rule >= 0 ? contract.ensures[study.broken.rule] : null);
    state.textContent = 'one symbol changed'; pane.dataset.state = 'changed';
    const { target, model } = study, ok = Object.fromEntries(examples.map((_, i) => [i + 1, !study.caught.includes(i)]));
    current = { ...base(study.sides, model), changed: true, target, caught: study.fate === 'caught', showing: study.showing, note: target && noteOf(study) };
    showSides(study.sides);
    if (arrive || reduced()) {
      picture.set(current); picture.mark(ok); examples.forEach((_, i) => tick(i, ok[i + 1])); outcome = ok; tests();
      if (target) picture.arrive(); else { await picture.home(); if (study.fate === 'caught') await picture.redden(); }
      if (mine !== run) return;
      settle(study); point(null); announce(head.textContent);
      return;
    }
    outcome = 'running'; ticks.forEach((_, i) => tick(i, null)); tests();
    tell('run', [code(m.from), m.to ? [' is now ', code(m.to)] : ' is gone'], h('p', {}, `On line ${start + m.line}. The worked examples run first.`), target ? skip() : null);
    picture.set(current); point(null); bringIn();
    await picture.home();
    if (mine !== run) return;
    await picture.test(ok, (n, v) => { if (mine === run) tick(n - 1, v); });
    if (mine !== run) return;
    outcome = ok; tests();
    if (study.fate === 'slipped') { await play(mine); return; }
    settle(study); announce(head.textContent);
    if (study.fate === 'caught') { point(null); await picture.redden(); }
  }
  /** One column: the examples go to the top, with what the change does and the picture under them while it moves. */
  function bringIn(top = pane.parentElement.querySelector('.bk-tests')) {
    const bar = Math.max(0, document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0), seen = right.getBoundingClientRect();
    if (matchMedia('(min-width: 1080px)').matches || (seen.top >= bar && seen.bottom <= window.innerHeight)) return;
    // On a short screen the examples give way, so that the whole picture is in view under the sentence.
    const to = (el) => el.getBoundingClientRect().top - bar - 8, below = right.querySelector('canvas').getBoundingClientRect().bottom + 8 - window.innerHeight;
    window.scrollBy({ top: Math.max(to(top), Math.min(below, to(head))), behavior: reduced() ? 'auto' : 'smooth' });
  }
  const skip = () => button('Go to the end', () => { run += 1; examples.forEach((_, i) => tick(i, true)); outcome = Object.fromEntries(examples.map((_, i) => [i + 1, true])); tests(); picture.arrive(); found(); announce(head.textContent); });
  async function play(mine = (run += 1)) {
    endRace();
    if (reduced()) { picture.arrive(); found(); return; }
    const c = counted(study), slice = Object.keys(study.sides.held ?? {}).length > 0;
    await picture.flight((stage) => {
      if (mine !== run) return;
      if (stage === 'out') tell('run', examples.length === 1 ? 'The example passes' : `All ${num(examples.length)} examples pass`, h('p', {}, 'Is the changed function still right on every other input? The picture zooms out to show them.'), skip());
      if (stage === 'all') tell('run', study.showing ? 'It is wrong on every red input' : 'It is wrong on some of these inputs', h('p', {}, study.showing ? 'No worked example lies in the red part.' : `This is every ${unit}${slice ? ' in this square' : ''}. The wrong ones take up far less than one pixel, so nothing shows.`), skip());
      if (stage === 'down' && !study.model.cols) tell('run', study.showing ? 'Zooming in on the nearest wrong input' : 'Zooming in, ten times at each step', h('p', {}, `Each box is a tenth as wide as the one before. ${c.rare ? 'The wrong inputs are drawn at their true size.' : ''}`), skip());
    });
    if (mine !== run) return;
    found(); announce(head.textContent);
  }
  function noteOf({ sides, input, broken }) {
    const e = contract.ensures[broken.rule], first = [sides.x, sides.y].filter(Boolean).map((n) => `${n} = ${show(input[n])}`).join(', ');
    return [first || 'this case', broken.result === undefined ? 'gives no result' : `returns ${show(broken.result)}`, !e || isExact(e) ? `should be ${show(broken.proved)}` : e.name ? `rule ${e.name} is false` : 'the rule is false'];
  }

  /* Random inputs ------------------------------------------------------------------------------ */
  function startRace() {
    run += 1; const mine = run;
    endRace();
    const odds = counted(study).rare?.one ?? null, { sides, model } = study, order = contract.inputs.map((x) => x.name);
    let last = { tried: 0, ms: 0 };
    const rate = () => (last.tried / Math.max(1, last.ms)) * 1000;
    const counter = h('span', { class: 'bk-count' }, '0'), speed = h('p', {}, 'Each speck on the picture is an input that was tried.');
    tell('race', [counter, h('span', { class: 'bk-big__of' }, ` random ${units} tried, none wrong`)], speed, button('Stop', () => finish('stopped'), true));
    if (!model.cols) picture.go(ALL);
    bringIn(right);
    point(null);
    const placeOfTry = (v) => {
      const input = Object.fromEntries(order.map((n, i) => [n, v[i]]));
      return sides.rows ? [input[sides.x], sides.rows.findIndex((r) => sides.flags.every((f) => r[f] === input[f]))] : [input[sides.x], input[sides.y]];
    };
    const handle = race({ text: contract.text, helpers, changed: changes[now].text, fail: () => finish('failed'), tell: (d) => {
      if (mine !== run) { handle.stop(); return; }
      last = d;
      counter.textContent = num(d.tried);
      if (!picture.moving) picture.land(d.points.flatMap(placeOfTry));
      if (odds && d.ms > 700) speed.textContent = `At ${rate() >= 1e6 ? `${num(Math.round(rate() / 1e6))} million` : num(Math.round(rate()))} a second, a wrong one turns up about once in ${duration(odds / rate())}.`;
      if (d.found) finish('found', d.found); else if (d.ms > RACE_LIMIT) finish('time');
    } });
    const hidden = () => { if (document.hidden) finish('hidden'); };
    document.addEventListener('visibilitychange', hidden);
    racing = { stop() { handle.stop(); document.removeEventListener('visibilitychange', hidden); } };
    function finish(why, hit = null) {
      if (!racing || mine !== run) return;
      endRace(true);
      if (hit) tell('race', h('span', { class: 'is-wrong' }, `Found after ${num(last.tried)} random ${last.tried === 1 ? unit : units}`), h('p', {}, 'At ', inputHere(Object.fromEntries(order.map((n, i) => [n, hit[i]]))), ` the changed function is wrong. It took ${duration(last.ms / 1000)}. Not every change is this easy to hit.`), ends());
      else tell('race', [num(last.tried), h('span', { class: 'bk-big__of' }, ` random ${units} tried, none wrong`)], h('p', {},
        { failed: 'This browser could not start the search. ', hidden: 'It stopped when this tab was hidden. ', time: 'It stops by itself after a minute. ' }[why] ?? '',
        odds && last.tried ? `At that speed a wrong one turns up about once in ${duration(odds / rate())}. ` : '',
        'Trying the numbers written in the code, and the numbers beside them, finds one at once: that is how this page found it. A proof needs no guess about where to look.'), ends());
      announce(head.textContent);
    }
  }
  const ends = () => [button('Back to the wrong inputs', async () => { run += 1; const mine = run; endRace(); found(); if (!study.model.cols) await picture.go(1); if (mine === run) found(); }, true), showOne('Another change'), back()];
  function endRace(keep = false) { racing?.stop(); racing = null; if (!keep) picture.clearDust(); }

  /* The page ----------------------------------------------------------------------------------- */
  root.append(h('div', { class: 'page page--wide bk' },
    h('h1', { class: 'bk-title' }, 'Change one symbol and see where ', h('span', { class: 'is-wrong' }, 'the answer is wrong')),
    // Three inputs or more make longer sentences under the code: the editor leaves them the room.
    h('div', { class: 'bk-bench', style: contract.inputs.length > 2 ? '--bk-below:462px' : null },
      h('div', { class: 'bk-left' }, pane, h('div', { class: 'bk-tests' }, h('div', { class: 'bk-ticks', role: 'group', 'aria-label': 'Worked examples' }, ticks), testWords), verdict),
      right),
    gallery({ now: name, signal }), missedBar(),
    h('section', { class: 'bk-notes', 'aria-labelledby': 'bk-notes-h' }, h('h2', { id: 'bk-notes-h', class: 'bk-h' }, 'What is proved, and what this page works out'),
      h('div', { class: 'bk-cols' },
        h('p', {}, 'Rattle proved the function as it is written in the file. The changed function is run by this page, in your browser. Rattle was not run on it. One input at which a rule is false is enough to know that no proof exists.'),
        h('p', {}, openLink, ' for its rules in words, the Python that calls it, and how to run the proof yourself.')),
      fold('How this page counts the wrong inputs', {}, h('p', {}, 'The wrong inputs are counted exactly. These functions compare, add and subtract, so the square of inputs falls into pieces with straight edges, and the inputs in each piece can be counted. Where a function cannot be cut up like that, the page shows a wrong input and gives no count.')),
      fold('The usual names for what this page does', {}, h('p', {}, 'Changing a program on purpose to see whether its tests then fail is called mutation testing. A changed program that passes them all is a surviving mutant. One that makes no difference is an equivalent mutant.')))));

  const room = () => {
    text.fit();
    const wide = matchMedia('(min-width: 1080px)').matches;
    const top = picture.el.getBoundingClientRect().top + window.scrollY;
    picture.el.style.setProperty('--room', String(Math.round(wide ? Math.max(400, Math.min(1180, window.innerHeight - top - 136)) : Math.max(250, window.innerHeight * 0.44))));
    right.style.setProperty('--room', picture.el.style.getPropertyValue('--room'));
    picture.size();
  };
  window.addEventListener('resize', room);
  document.fonts?.ready.then(room);

  // Every change tried away from the page: for the count, and for "Another change".
  if (changes.length) try {
    worker = new Worker(new URL('../instrument-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: d }) => { if (!d.done) return; tally = d.all; worker?.terminate(); worker = null; ({ rest, found })[verdict.dataset.state]?.(); };
    worker.postMessage({ text: contract.text, helpers, examples });
  } catch { worker = null; }

  const wanted = url.searchParams.get('change') ?? '', index = /^\d{1,4}$/.test(wanted) && Number(wanted) < changes.length ? Number(wanted) : null;
  current = base(opening, proved); showSides(opening); picture.set(current); room();
  await choose(index, { arrive: true });
  if (index === null && !reduced()) text.invite();
  return () => { run += 1; endRace(); worker?.terminate(); worker = null; picture.destroy(); window.removeEventListener('resize', room); };
}
