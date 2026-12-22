// "On this page": one slim line of links that stays under the header while a
// long page scrolls, with the section being read marked. The rule for which
// section that is lives in src/program.js (currentSection) with its tests.

import { h } from '../dom.js';
import { reduced } from '../motion.js';
import { currentSection } from '../program.js';

export function sectionBar(items, { label = 'On this page' } = {}) {
  const list = items.filter(Boolean);
  const links = list.map((it) => h('a', { class: 'secbar__a', href: `#${it.id}`, 'data-sid': it.id }, h('span', {}, it.title), it.n != null ? h('span', { class: 'secbar__n' }, String(it.n)) : null));
  const strip = h('ol', { class: 'secbar__list' }, links.map((a) => h('li', {}, a)));
  const nav = h('nav', { class: 'secbar', 'aria-label': label }, strip);
  let held = null, frame = 0, now = -2;
  const release = () => { held = null; };
  const mark = () => {
    frame = 0;
    const line = nav.getBoundingClientRect().bottom + 28;
    const tops = list.map((it) => document.getElementById(it.id)?.getBoundingClientRect().top ?? null);
    const doc = document.documentElement;
    const at = currentSection(tops, { line, atEnd: scrollY > 0 && scrollY + innerHeight >= doc.scrollHeight - 2, held });
    if (at === now) return;
    now = at;
    links.forEach((a, i) => { if (i === at) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    // On a narrow window the line scrolls sideways to keep the entry in sight.
    const a = links[at];
    if (a && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: a.offsetLeft - 40, behavior: reduced() ? 'auto' : 'smooth' });
  };
  const ask = () => { if (!frame) frame = requestAnimationFrame(mark); };
  links.forEach((a, i) => a.addEventListener('click', (e) => {
    const target = document.getElementById(list[i].id);
    if (!target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    held = i;
    if (target.tagName === 'DETAILS') target.open = true;
    target.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    history.replaceState(history.state, '', `#${list[i].id}`);
    // The next Tab goes on from the section.
    const stop = target.tagName === 'DETAILS' ? target.querySelector('summary') : target;
    if (stop === target) target.setAttribute('tabindex', '-1');
    stop.focus({ preventScroll: true });
    ask();
  }));
  const keys = (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) release(); };
  // The header is two lines tall on a phone: stand under it, whatever its height.
  const header = document.querySelector('.topbar');
  const under = () => nav.closest('.page')?.style.setProperty('--topbar-h', `${header && getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0}px`);
  const tall = new ResizeObserver(() => { under(); ask(); });
  if (header) tall.observe(header);
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  addEventListener('wheel', release, { passive: true });
  addEventListener('touchmove', release, { passive: true });
  addEventListener('keydown', keys);
  requestAnimationFrame(mark);
  return {
    el: nav,
    destroy() {
      cancelAnimationFrame(frame); tall.disconnect();
      removeEventListener('scroll', ask); removeEventListener('resize', ask); removeEventListener('wheel', release);
      removeEventListener('touchmove', release); removeEventListener('keydown', keys);
    },
  };
}
