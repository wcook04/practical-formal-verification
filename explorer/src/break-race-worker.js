// The race of random inputs, away from the page. In: { text, helpers,
// changed }. Out, about twelve times a second: { tried, ms, points, found }.
// It stops when the page ends it.

import { randomWords, trier } from './break-race.js';
import { parseContract } from './rattle-eval.js';

onmessage = ({ data }) => {
  const contract = parseContract(data.text, data.helpers), changed = parseContract(data.changed, '');
  changed.helpers = new Map([...contract.helpers, [changed.name, changed]]);
  const attempt = trier(contract, changed, randomWords());
  const began = performance.now();
  const turn = () => {
    const end = performance.now() + 80, points = [];
    let found = attempt(400, points, 400);
    while (!found && performance.now() < end) found = attempt(20000);
    postMessage({ tried: attempt.count(), ms: performance.now() - began, points, found });
    if (!found) setTimeout(turn, 0);
  };
  turn();
};
