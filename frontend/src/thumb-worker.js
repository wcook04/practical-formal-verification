// Draws rule pictures off the page's own thread. Messages in: `add` (texts),
// `draw` (one picture), `sheet` (many of one size), `compare` (which pictures
// are the same). It says `ready` once it can take them. See thumbs.js.

import { createStudio } from './thumb-studio.js';

const studio = createStudio();

/** A few at a time, so that pictures asked for meanwhile come first. */
function compare(names, prints) {
  const until = performance.now() + 12;
  while (names.length && performance.now() < until) {
    const name = names.pop();
    try { prints[name] = studio.print(name); } catch { /* a text this page cannot read has no picture */ }
  }
  if (names.length) setTimeout(compare, 0, names, prints); else self.postMessage({ type: 'compare', prints });
}

self.addEventListener('message', async ({ data }) => {
  if (data.type === 'add') { studio.add(data.texts); return; }
  if (data.type === 'compare') { compare(studio.names(), {}); return; }
  try {
    const { W, H, bytes } = data.type === 'sheet' ? studio.sheet(data) : { W: data.w, H: data.h, bytes: studio.draw(data) };
    const bitmap = await createImageBitmap(new ImageData(bytes, W, H));
    self.postMessage({ type: data.type, id: data.id, bitmap }, [bitmap]);
  } catch (error) {
    self.postMessage({ type: data.type, id: data.id, problem: String(error?.message ?? error) });
  }
});
self.postMessage({ type: 'ready' });
