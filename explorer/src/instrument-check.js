// The contract's rules and a changed function as closures, fast enough to try
// at every point of a picture. Same meanings as rattle-eval.js: a body's
// arithmetic must stay inside 0 to 4,294,967,295, the rules' arithmetic is
// on whole numbers with no upper bound and stops at zero going down.
// tests/instrument.test.mjs compares both with rattle-eval on every contract.

import { U32_MAX } from './rattle-eval.js';

const COMPARE = {
  '==': (a, b) => (E) => a(E) === b(E), '!=': (a, b) => (E) => a(E) !== b(E),
  '<=': (a, b) => (E) => a(E) <= b(E), '>=': (a, b) => (E) => a(E) >= b(E),
  '<': (a, b) => (E) => a(E) < b(E), '>': (a, b) => (E) => a(E) > b(E),
};
Object.assign(COMPARE, { '≡': COMPARE['=='], eqb: COMPARE['=='], '≤': COMPARE['<='], leb: COMPARE['<='], ltb: COMPARE['<'] });

/**
 * compileBody(contract) -> (values) => result. `values` are in input order.
 * undefined when a step leaves the 32-bit range, where the function has no
 * answer.
 */
export function compileBody(contract) {
  let out = false;
  const checked = (n) => { if (n < 0 || n > U32_MAX || !Number.isFinite(n)) { out = true; return 0; } return n; };
  const expr = (e, scope) => {
    if (e.op === 'number' || e.op === 'bool') { const v = e.value; return () => v; }
    if (e.op === 'name') return scope.get(e.name);
    if (e.op === 'call') {
      const f = contract.helpers.get(e.name);
      return block(f.body, new Map(f.inputs.map((x, i) => [x.name, expr(e.args[i], scope)])));
    }
    const [a, b] = e.args.map((x) => expr(x, scope));
    if (Object.hasOwn(COMPARE, e.op)) return COMPARE[e.op](a, b);
    switch (e.op) {
      case '!': return (E) => !a(E);
      case '&&': return (E) => a(E) && b(E);
      case '||': return (E) => a(E) || b(E);
      case '+': return (E) => checked(a(E) + b(E));
      case '-': return (E) => checked(a(E) - b(E));
      case '*': return (E) => checked(a(E) * b(E));
      case '/': return (E) => { const d = b(E); return checked(d ? Math.floor(a(E) / d) : NaN); };
      case '%': return (E) => { const d = b(E); return checked(d ? a(E) % d : NaN); };
      default: throw new SyntaxError(`Rattle text: cannot work out "${e.op}"`);
    }
  };
  const block = (list, scope) => {
    const steps = list.map((s) => {
      if (s.kind !== 'if') return expr(s.value, scope);
      const test = expr(s.test, scope), yes = block(s.then, scope), no = s.otherwise ? block(s.otherwise, scope) : null;
      return (E) => (test(E) ? yes(E) : no?.(E));
    });
    return steps.length === 1 ? steps[0] : (E) => { for (const s of steps) { const v = s(E); if (v !== undefined) return v; } return undefined; };
  };
  const body = block(contract.body, new Map(contract.inputs.map((x, i) => [x.name, (E) => E[i]])));
  return (E) => { out = false; const v = body(E); return out ? undefined : v; };
}

/**
 * termsOf(contract) -> (node) => (values) => value: one part of a rule as a
 * closure over the inputs in their order, the result after them.
 */
export function termsOf(contract) {
  const n = contract.inputs.length;
  const place = new Map(contract.inputs.map((x, i) => [x.name, i]));
  place.set('result', n);
  const expr = (e) => {
    if (e.op === 'number' || e.op === 'bool') { const v = e.value; return () => v; }
    if (e.op === 'name') { const i = place.get(e.name); return (E) => E[i]; }
    if (e.op === 'forall') {
      place.set(e.name, n + 1);
      const inner = expr(e.args[0]);
      return (E) => {
        const F = E.slice(0, n + 1);
        const near = F.filter((x) => typeof x === 'number').flatMap((x) => [x - 1, x, x + 1]);
        for (const v of [0, 1, 2, U32_MAX - 2, U32_MAX - 1, U32_MAX, ...near]) { if (v < 0) continue; F[n + 1] = v; if (!inner(F)) return false; }
        return true;
      };
    }
    const [a, b, c] = e.args.map(expr);
    if (Object.hasOwn(COMPARE, e.op)) return COMPARE[e.op](a, b);
    switch (e.op) {
      case 'not': case '!': return (E) => !a(E);
      case '&&': case '×': return (E) => a(E) && b(E);
      case '||': return (E) => a(E) || b(E);
      case '→': return (E) => !a(E) || b(E);
      case 'cond': return (E) => (a(E) ? b(E) : c(E));
      case 'min': return (E) => Math.min(a(E), b(E));
      case '+': return (E) => a(E) + b(E);
      case '-': return (E) => Math.max(0, a(E) - b(E));
      case '*': return (E) => a(E) * b(E);
      case '/': return (E) => { const d = b(E); return d ? Math.floor(a(E) / d) : 0; };
      default: throw new SyntaxError(`Rattle text: cannot work out "${e.op}"`);
    }
  };
  return expr;
}

/**
 * compileRules(contract) -> (values, result) => the place of the first
 * `ensures` clause that is false, or -1 when all of them hold. A clause about
 * every whole number is tried at the points rattle-eval.js tries.
 */
export function compileRules(contract) {
  const expr = termsOf(contract);
  const rules = contract.ensures.map((c) => expr(c.clause));
  return (values, result) => {
    const E = [...values, result];
    for (let i = 0; i < rules.length; i += 1) if (!rules[i](E)) return i;
    return -1;
  };
}

/** wrongAt(contract, changed) -> (values) => does the changed function break a rule there? */
export function wrongAt(contract, changed) {
  const body = compileBody(changed), rules = compileRules(contract);
  return (values) => { const r = body(values); return r === undefined || rules(values, r) >= 0; };
}
