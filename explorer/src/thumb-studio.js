// Holds the contract texts and draws their pictures on request. The worker
// (thumb-worker.js) runs one of these; where a page has no module workers,
// thumbs.js runs one itself, a few milliseconds at a time.

import { parseContract } from './rattle-eval.js';
import { ruleModel } from './thumb-layout.js';
import { weavePicture } from './thumb-weave.js';

/** One contract as `/api/v1/rattle/texts` gives it, or a rule's own record, in one shape. */
export function normalText(name, record, helpers = {}) {
  const parts = (record.helpers ?? []).map((h) => (typeof h === 'string' ? helpers[h] : h.text));
  return {
    name, text: record.text ?? record.contract_text?.text ?? '', helpers: parts.filter(Boolean).join('\n'), kind: record.kind,
    order: record.input_order ?? [],
    cases: (record.cases ?? []).slice(0, 12).map((c) => (Array.isArray(c) ? c.slice(0, -1) : c.arguments)),
  };
}

export function createStudio() {
  const texts = new Map(), contracts = new Map(), models = new Map();
  const contractOf = (name) => {
    if (!contracts.has(name)) { const t = texts.get(name); contracts.set(name, parseContract(t.text, t.helpers)); }
    return contracts.get(name);
  };
  const model = (name) => {
    if (!models.has(name)) models.set(name, ruleModel(contractOf(name)));
    return models.get(name);
  };
  const examples = (name) => { const t = texts.get(name); return t.cases.map((row) => Object.fromEntries(t.order.map((x, i) => [x, row[i]]))); };
  return {
    add(list) { for (const t of list) texts.set(t.name, t); },
    has: (name) => texts.has(name),
    names: () => [...texts.keys()],
    text: (name) => texts.get(name),
    contractOf, model, examples,
    draw({ name, w, h, unit, palette, dots }) {
      return weavePicture(model(name), { w, h, unit, palette, examples: dots ? examples(name) : [] });
    },
    /** Many pictures of one size side by side, `across` to a row, with one pixel of nothing between them. */
    sheet({ names, w, h, unit, palettes, across }) {
      const W = across * (w + 1), H = Math.ceil(names.length / across) * (h + 1);
      const out = new Uint32Array(W * H);
      names.forEach((name, i) => {
        let one;
        try { one = new Uint32Array(this.draw({ name, w, h, unit, palette: palettes[texts.get(name).kind] ?? palettes.other }).buffer); } catch { return; }
        const x = (i % across) * (w + 1), y = Math.floor(i / across) * (h + 1);
        for (let k = 0; k < h; k += 1) out.set(one.subarray(k * w, (k + 1) * w), (y + k) * W + x);
      });
      return { W, H, bytes: new Uint8ClampedArray(out.buffer) };
    },
    /** Equal for two contracts whose pictures, without dots and kind colour, are the same. */
    print(name) {
      const words = new Uint32Array(weavePicture(model(name), { w: 96, palette: { ground: [255, 255, 255], ink: [0, 0, 0], kind: [200, 60, 0] } }).buffer);
      let a = 2166136261, b = 5381;
      for (const w of words) { a = Math.imul(a ^ w, 16777619); b = (Math.imul(b, 33) + w) | 0; }
      return `${a >>> 0}.${b >>> 0}`;
    },
  };
}
