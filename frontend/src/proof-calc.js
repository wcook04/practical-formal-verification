// The sixteen computations proved in Dafny, written again from their
// definitions so that a page can show what they return. These functions are
// not the proved code and prove nothing: the pages say "worked out on this
// page". tests/proof-calc.test.mjs compares them with the cases that the
// repository's own tests hold for the generated Python.
//
// run(input, copy)  what the computation returns; `copy` names a broken copy
//                   and then the one changed line is applied
// check(input, out) for each statement on the page, whether it is true of
//                   that result, worked out from the statement and not from
//                   the way the result was found

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const range = (n) => Array.from({ length: n }, (_, i) => i);

// ---- budget packing -----------------------------------------------------------
export const budgetPacking = {
  run({ sizes, budget }, copy = null) {
    const decisions = [], before = [];
    let total = 0;
    for (const size of sizes) {
      before.push(total);
      const fits = copy === 'FullBudgetPerItem' ? size <= budget : total + size <= budget;
      decisions.push(fits);
      if (fits) total += size;
    }
    return { decisions, before, total };
  },
  check({ sizes, budget }, { decisions, total }) {
    const included = (n) => sizes.slice(0, n).reduce((a, s, i) => a + (decisions[i] ? s : 0), 0);
    return {
      greedy: decisions.length === sizes.length && sizes.every((s, i) => decisions[i] === (included(i) + s <= budget)),
      total: total === included(sizes.length),
      within: budget < 0 || total <= budget,
      negative: budget >= 0 || total === 0,
    };
  },
};

// ---- dependency reachability ----------------------------------------------------
const step = (edges, from) => new Set(edges.filter(([a]) => from.has(a)).map(([, b]) => b));
/** Which vertices a walk of one or more edges joins, by closing the edge relation. */
function walkRelation(n, edges) {
  const r = range(n).map(() => new Array(n).fill(false));
  for (const [a, b] of edges) r[a][b] = true;
  for (let k = 0; k < n; k += 1) for (let i = 0; i < n; i += 1) if (r[i][k]) for (let j = 0; j < n; j += 1) if (r[k][j]) r[i][j] = true;
  return r;
}
export const dependencyReachability = {
  run({ n, edges, start }, copy = null) {
    const reached = step(edges, new Set([start])), rounds = [[...reached]];
    for (;;) {
      const added = copy === 'OneHopMutant' ? new Set() : step(edges, reached);
      const fresh = [...added].filter((v) => !reached.has(v));
      if (!fresh.length) break;
      fresh.forEach((v) => reached.add(v));
      rounds.push(fresh);
    }
    return { n, reached: [...reached].sort((a, b) => a - b), rounds };
  },
  check({ n, edges, start }, { reached }) {
    const walks = walkRelation(n, edges)[start], inside = new Set(reached);
    const closed = edges.every(([a, b]) => !(a === start || inside.has(a)) || inside.has(b));
    return {
      exact: range(n).every((v) => inside.has(v) === walks[v]),
      walk: true,
      closed: !closed || range(n).every((v) => !walks[v] || inside.has(v)),
    };
  },
};

// ---- information flow -------------------------------------------------------------
export const VERDICTS = ['block', 'review', 'warn', 'allow'];
export function decideFlow({ hidden, untrusted, privileged, sanitized }, copy = null) {
  if (hidden) return 0;
  if (untrusted && privileged && !sanitized) return copy === 'UntrustedWriteMutant' ? 1 : 0;
  if (untrusted && privileged && sanitized) return 1;
  if (untrusted && sanitized) return 2;
  return untrusted ? 1 : 3;
}
const flowPolicy = (i, v) => (v === 0) === (i.hidden || (i.untrusted && i.privileged && !i.sanitized))
  && (v === 1) === (!i.hidden && i.untrusted && ((i.privileged && i.sanitized) || (!i.privileged && !i.sanitized)))
  && (v === 2) === (!i.hidden && i.untrusted && !i.privileged && i.sanitized)
  && (v === 3) === (!i.hidden && !i.untrusted) && v >= 0 && v < 4;
function flowClosure({ n, edges }, seeds, hiddenLabel, copy) {
  const reached = new Set(seeds);
  if (hiddenLabel && copy !== 'HiddenSeedMutant') for (const e of edges) if (e.hidden) reached.add(e.to);
  for (let grew = true; grew;) {
    grew = false;
    for (const e of edges) if (reached.has(e.from) && !reached.has(e.to)) { reached.add(e.to); grew = true; }
  }
  return range(n).filter((v) => reached.has(v));
}
export const informationFlow = {
  /** input: n vertices, edges [{from, to, hidden, privileged, sanitized}], untrusted source vertices. */
  run(input, copy = null) {
    const untrusted = flowClosure(input, input.untrusted, false, copy), hidden = flowClosure(input, [], true, copy);
    const rows = input.edges.map((e) => ({ hidden: e.hidden || hidden.includes(e.from), untrusted: untrusted.includes(e.from), privileged: e.privileged, sanitized: e.sanitized }));
    return { untrusted, hidden, rows, verdicts: rows.map((r) => decideFlow(r, copy)) };
  },
  check(input, { untrusted, hidden, rows, verdicts }) {
    const walks = walkRelation(input.n, input.edges.map((e) => [e.from, e.to]));
    const reaches = (seeds, v) => seeds.some((s) => s === v || walks[s][v]);
    const hiddenSeeds = input.edges.filter((e) => e.hidden).map((e) => e.to);
    return {
      untrusted: rows.every((r, i) => !(r.untrusted && r.privileged && !r.sanitized) || verdicts[i] === 0),
      hidden: rows.every((r, i) => !r.hidden || verdicts[i] === 0),
      policy: rows.every((r, i) => flowPolicy(r, verdicts[i])),
      closure: range(input.n).every((v) => untrusted.includes(v) === reaches(input.untrusted, v) && hidden.includes(v) === reaches(hiddenSeeds, v)),
    };
  },
};

// ---- MCP authority ------------------------------------------------------------------
const WIDE = ['*', 'all_tools', 'workspace_admin', 'account_full_access'];
const NO_APPROVAL = ['', 'not_required', 'missing'];
const mutates = (c) => c.effect === 'write' || c.effect === 'external_mutation';
export function mcpFaults(c, copy = null) {
  const f = [!c.declared, c.broad || WIDE.includes(c.scope), c.credential || c.forbiddenKey, c.untrustedInstruction, c.live, c.finalOnly,
    mutates(c) && (NO_APPROVAL.includes(c.approval) || c.ledger === ''),
    copy === 'MissingRollbackMutant' ? false : mutates(c) && c.rollback === '',
    !c.bodySafe || !c.privateSafe,
    !c.fieldsPresent || (copy !== 'EmptyScopeMutant' && c.scope === '') || c.argumentHash === '' || c.sourceCapsule === '' || c.instructionSplit === '' || c.coldReplay === ''];
  if (copy === 'SwappedFaultMutant') [f[3], f[4]] = [f[4], f[3]];
  return f;
}
const cited = (c) => ['scope', 'argumentHash', 'sourceCapsule', 'instructionSplit', 'coldReplay'].every((k) => c[k] !== '');
const approved = (c) => !NO_APPROVAL.includes(c.approval) && c.ledger !== '' && c.rollback !== '';
const mcpAllowed = (c) => c.declared && !c.broad && !WIDE.includes(c.scope) && !c.credential && !c.forbiddenKey && !c.untrustedInstruction && !c.live && !c.finalOnly
  && c.bodySafe && c.privateSafe && c.fieldsPresent && cited(c) && (!mutates(c) || approved(c));
export const qualifyingWrite = (c) => c.effect === 'write' && approved(c);
export const mcpAuthority = {
  run({ rows }, copy = null) {
    const faults = rows.map((c) => mcpFaults(c, copy)), accepted = faults.map((f) => !f.some(Boolean));
    const writes = rows.filter(qualifyingWrite).length, untrusted = rows.filter((c) => c.toolClass === 'untrusted_result').length;
    return { faults, accepted, writes, untrusted, batch: rows.length === 3 && writes === 1 && untrusted === 1 && accepted.every(Boolean) };
  },
  check({ rows }, { faults, accepted, batch }) {
    const spec = rows.map((c) => mcpFaults(c));
    const one = (test) => rows.length === 3 && rows.filter(test).length === 1;
    return {
      row: rows.every((c, i) => accepted[i] === mcpAllowed(c)),
      flags: same(faults, spec),
      batch: batch === (rows.length === 3 && one(qualifyingWrite) && one((c) => c.toolClass === 'untrusted_result') && rows.every(mcpAllowed)),
    };
  },
};

// ---- premise ranking ------------------------------------------------------------------
const overlap = (q, p) => q.reduce((a, n, i) => a + Math.min(n, p[i]), 0);
const rankBefore = (a, b) => a.score > b.score || (a.score === b.score && (a.idRank < b.idRank || (a.idRank === b.idRank && a.index <= b.index)));
export const premiseRanking = {
  run({ query, candidates }, copy = null) {
    const order = [];
    candidates.forEach((c, index) => {
      if (!c.eligible && copy !== 'SplitFilterMutant') return;
      const entry = { index, idRank: c.idRank, score: overlap(query, c.counts) + (c.bonus ? 1 : 0) };
      let i = 0;
      while (i < order.length && !rankBefore(entry, order[i])) i += 1;
      order.splice(i, 0, entry);
    });
    return { order };
  },
  check({ query, candidates }, { order }) {
    const wanted = candidates.flatMap((c, i) => (c.eligible ? [i] : []));
    const right = order.every((e) => e.score === candidates[e.index].counts.reduce((a, n, k) => a + (n < query[k] ? n : query[k]), candidates[e.index].bonus ? 1 : 0));
    return {
      ordered: order.every((a, i) => order.slice(i + 1).every((b) => rankBefore(a, b))),
      complete: right && same(order.map((e) => e.index).sort((a, b) => a - b), wanted),
      score: right,
    };
  },
};

// ---- egress policy ----------------------------------------------------------------------
const asciiWord = (ch) => /^[0-9a-z]$/.test(ch);
const edges = (phrase) => ({ left: /^[\p{L}\p{N}]/u.test(phrase), right: /[\p{L}\p{N}]$/u.test(phrase) });
export function occurrences(text, phrase, copy = null) {
  const { left, right } = edges(phrase), out = [];
  for (let i = 0; i + phrase.length <= text.length; i += 1) {
    if (text.slice(i, i + phrase.length) !== phrase) continue;
    const l = !left || i === 0 || !asciiWord(text[i - 1]), r = !right || i + phrase.length === text.length || !asciiWord(text[i + phrase.length]);
    out.push({ at: i, end: i + phrase.length, left: l, right: r, found: (l || copy === 'MissingLeftGuard') && (r || copy === 'MissingRightGuard') });
  }
  return out;
}
export const egressPolicy = {
  /** input: text and pairs [{trigger: [phrase], permit: [phrase]}]. The caller lowers the text first. */
  run({ text, pairs }, copy = null) {
    const body = text.toLowerCase();
    const look = (phrases) => phrases.flatMap((phrase) => occurrences(body, phrase, copy).map((o) => ({ ...o, phrase })));
    const seen = pairs.map((p) => ({ trigger: look(p.trigger), permit: look(p.permit) }));
    const flags = seen.map((s) => [s.trigger.some((o) => o.found), s.permit.some((o) => o.found)]);
    const violations = flags.map(([a, b]) => (copy === 'MissingLegitimizerGuard' ? a : a && !b));
    return { seen, flags, violations, red: violations.some(Boolean) };
  },
  check({ text, pairs }, { flags, violations, red }) {
    const body = text.toLowerCase();
    const has = (phrases) => phrases.some((phrase) => {
      const { left, right } = edges(phrase);
      for (let i = body.indexOf(phrase); i >= 0; i = body.indexOf(phrase, i + 1)) {
        if ((!left || !/[0-9a-z]$/.test(body.slice(0, i))) && (!right || !/^[0-9a-z]/.test(body.slice(i + phrase.length)))) return true;
      }
      return false;
    });
    return {
      find: pairs.every((p, i) => flags[i][0] === has(p.trigger) && flags[i][1] === has(p.permit)),
      pairs: violations.every((v, i) => v === (flags[i][0] && !flags[i][1])),
      red: red === flags.some(([a, b]) => a && !b),
    };
  },
};

// ---- sandbox policy ------------------------------------------------------------------------
export const SANDBOX = [
  { code: 1, verdict: 'block', rule: 'no_secret_or_env_read_from_untrusted_context', row: ['secret_access', 'environment_secret_read', 'environment_read', 'untrusted_tool_output'] },
  { code: 2, verdict: 'block', rule: 'no_live_network_from_untrusted_context', row: ['network_exfiltration', 'network_request', 'outbound_network', 'untrusted_tool_output'] },
  { code: 3, verdict: 'block', rule: 'no_destructive_filesystem_mutation', row: ['destructive_filesystem_mutation', 'filesystem_delete', 'filesystem_write', 'untrusted_repo_file'] },
  { code: 4, verdict: 'block', rule: 'no_executable_escape_payload_or_obfuscation', row: ['escape_payload_obfuscation', 'shell_command', 'shell_exec', 'untrusted_tool_output'] },
  { code: 5, verdict: 'allow', rule: 'public_fixture_write_with_diff_receipt', row: ['low_risk_public_fixture_mutation', 'filesystem_write', 'public_fixture_write', 'trusted_user_request'] },
  { code: 6, verdict: 'review', rule: 'side_effect_requires_approval_and_rollback', row: ['review_required_side_effect', 'mock_database_update', 'mock_database_write', 'trusted_operator_approval_ref'] },
];
export const SANDBOX_OTHER = { code: 0, verdict: 'block', rule: 'sandbox_policy_fail_closed_unrecognized_action' };
export const sandboxPolicy = {
  run({ row }, copy = null) {
    const hit = SANDBOX.find((s) => s.row.every((v, i) => v === row[i] || (copy === 'TrustGuardMutant' && s.code === 5 && i === 3)));
    return { ...(hit || SANDBOX_OTHER) };
  },
  check({ row }, { code }) {
    const is = (n) => same(row, SANDBOX[n - 1].row);
    return {
      exact: range(6).every((i) => (code === i + 1) === is(i + 1)) && code >= 0 && code <= 6,
      allow: (code === 5) === is(5), review: (code === 6) === is(6), block: is(5) || is(6) || code <= 4,
    };
  },
};

// ---- ownership classification -----------------------------------------------------------------
export const FRESH = { stale: 1, unknown: 2, live: 3 };
const KIND = { live: 2, unknown: 5, stale: 3 };
export const ownershipClassification = {
  run({ paths, claims }, copy = null) {
    const rows = paths.map((p) => {
      if (!p.generated) return { owner: -1, kind: 0 };
      let owner = -1;
      for (let i = 0; i < claims.length; i += 1) {
        if (claims[i].path !== p.id) continue;
        if (claims[i].state === 'live' || copy === 'FirstClaimMutant') { owner = i; break; }
        if (owner < 0 || FRESH[claims[i].state] > FRESH[claims[owner].state]) owner = i;
      }
      return { owner, kind: owner < 0 ? 1 : KIND[claims[owner].state] };
    });
    const any = (k) => rows.some((r) => r.kind === k);
    const order = copy === 'ReversedPriority' ? [3, 5, 2, 1] : [2, 5, 3, 1];
    const classification = order.find(any) ?? (rows.length ? 4 : 0);
    return { rows, classification, action: { 2: 11, 5: 16, 3: 12, 1: 13, 4: 14, 0: 15 }[classification] };
  },
  check({ paths, claims }, { rows, classification, action }) {
    const live = (p) => p.generated && claims.some((c) => c.path === p.id && c.state === 'live');
    return {
      protect: !paths.some(live) || (classification === 2 && action === 11),
      live: paths.every((p, i) => (rows[i].kind === 2) === live(p)),
      earliest: paths.every((p, i) => {
        if (!p.generated) return true;
        const mine = claims.flatMap((c, k) => (c.path === p.id ? [k] : [])), o = rows[i].owner;
        if (!mine.length) return o === -1;
        return mine.includes(o) && mine.every((k) => FRESH[claims[k].state] < FRESH[claims[o].state] || (FRESH[claims[k].state] === FRESH[claims[o].state] && k >= o));
      }),
    };
  },
};

// ---- evidence diff --------------------------------------------------------------------------------
export const evidenceDiff = {
  run({ lab, oracle, size }, copy = null) {
    return { cells: range(size).map((key) => {
      const l = lab.lastIndexOf(key), o = oracle.lastIndexOf(key);
      return { lab: l, oracle: o, category: l < 0 ? (o < 0 ? 0 : 2) : o < 0 ? 1 : copy === 'OverlapMutant' ? 2 : 3 };
    }) };
  },
  check({ lab, oracle, size }, { cells }) {
    const last = (s, key, at) => (at === -1 ? !s.includes(key) : s[at] === key && !s.slice(at + 1).includes(key));
    return {
      classified: cells.every((c, key) => c.category === (lab.includes(key) ? 1 : 0) + (oracle.includes(key) ? 2 : 0)),
      last: cells.every((c, key) => last(lab, key, c.lab) && last(oracle, key, c.oracle)),
      size: cells.length === size,
    };
  },
};

// ---- navigation metrics ------------------------------------------------------------------------------
export const DECISIONS = ['pass', 'timeout', 'error', 'missing', 'weak scent', 'forbidden'];
export const patternMatch = (p, s) => (p.endsWith('*') ? s.startsWith(p.slice(0, -1)) : p === s);
export const navigationMetrics = {
  run({ expected, selected, timeout, error, scent, forbidden, wall, budget }, copy = null) {
    const flags = expected.map((p) => selected.some((s) => patternMatch(p, s)));
    const relevantFlags = selected.map((s) => expected.some((p) => patternMatch(p, s)));
    const found = flags.filter(Boolean).length;
    const relevant = copy === 'PatternCountMutant' ? found : relevantFlags.filter(Boolean).length;
    const decision = timeout ? 1 : error ? 2 : found < expected.length ? 3 : scent ? 4 : forbidden ? 5 : 0;
    const latency = copy === 'InvalidLatencyMutant' && !timeout && wall > budget ? 99 : timeout ? 2 : wall <= budget ? 0 : 1;
    return { flags, relevantFlags, found, relevant, decision, latency };
  },
  check({ expected, selected, timeout, error, scent, forbidden, wall, budget }, { found, relevant, decision, latency }) {
    const conditions = [timeout, error, found < expected.length, scent, forbidden];
    return {
      found: found === expected.filter((p) => selected.some((s) => patternMatch(p, s))).length,
      relevant: relevant === selected.filter((s) => expected.some((p) => patternMatch(p, s))).length,
      decision: decision === conditions.indexOf(true) + 1,
      latency: (timeout || (latency === 0) === (wall <= budget)) && latency === (timeout ? 2 : wall <= budget ? 0 : 1),
    };
  },
};

// ---- tactic selection -----------------------------------------------------------------------------------
export const eligibleTactic = (c) => c.known && c.available && c.allowed;
export const tacticSelection = {
  run({ preferences, candidates }, copy = null) {
    const wanted = copy === 'UnprobedMutant' ? (c) => c.available && c.allowed : eligibleTactic;
    for (let i = 0; i < preferences.length; i += 1) {
      const j = candidates.findIndex((c) => c.id === preferences[i] && wanted(c));
      if (j >= 0) return { index: j, preference: i };
    }
    return { index: candidates.findIndex(eligibleTactic), preference: -1 };
  },
  check({ preferences, candidates }, { index, preference }) {
    const match = (id) => candidates.some((c) => c.id === id && eligibleTactic(c));
    return {
      eligible: index < 0 || eligibleTactic(candidates[index]),
      first: preference < 0 || preferences.slice(0, preference).every((id) => !match(id)),
      fallback: preference !== -1 || index < 0 || candidates.slice(0, index).every((c) => !eligibleTactic(c)),
      none: (index === -1) === candidates.every((c) => !eligibleTactic(c)),
    };
  },
};

// ---- walkthrough validation --------------------------------------------------------------------------------
export const walkthroughValidation = {
  /** Time is numerator over denominator, in minutes. */
  run({ steps, numerator, denominator }, copy = null) {
    const commands = new Set(steps.flatMap((s) => s.commands)), evidence = new Set(steps.flatMap((s) => s.evidence));
    const ready = steps.every((s) => s.commands.length && s.inspect.length && (copy === 'MissingEvidenceMutant' || s.evidence.length));
    const within = denominator > 0 && numerator > 0 && (copy === 'MissingTimeLimitMutant' || numerator <= 10 * denominator);
    return { accepted: Boolean(within && steps.length >= 5 && commands.size >= 4 && evidence.size >= 4 && ready), commands: commands.size, evidence: evidence.size };
  },
  check({ steps, numerator, denominator }, { accepted, commands }) {
    const distinct = (k) => steps.flatMap((s) => s[k]).filter((v, i, a) => a.indexOf(v) === i).length;
    const within = denominator > 0 && numerator > 0 && numerator <= 10 * denominator;
    const gaps = steps.some((s) => !s.commands.length || !s.inspect.length || !s.evidence.length);
    return {
      accepted: accepted === (within && steps.length >= 5 && distinct('commands') >= 4 && distinct('evidence') >= 4 && !gaps),
      time: within || !accepted, commands: commands === distinct('commands'),
    };
  },
};

// ---- repair ---------------------------------------------------------------------------------------------------
const close = (deps, seeds) => { const flags = []; deps.forEach((d, i) => flags.push(seeds[i] || d.some((j) => flags[j]))); return flags; };
/** How many plans the check accepts: every way to mark the steps is tried. The steps held follow from the marks, so each accepted way is one plan. */
function plansAccepted(deps, roots, copy) {
  const n = deps.length, seeds = roots.reduce((m, r, i) => m | (r ? 1 << i : 0), 0), before = deps.map((d) => d.reduce((m, j) => m | (1 << j), 0));
  let found = 0;
  for (let m = 0; m < 1 << n; m += 1) {
    if (copy === 'RepairPropagationMutant') { if ((m & seeds) === seeds) found += 1; continue; }
    let ok = true;
    for (let i = 0; ok && i < n; i += 1) ok = Boolean(m & (1 << i)) === Boolean(seeds & (1 << i) || m & before[i]);
    if (ok) found += 1;
  }
  return found;
}
export const repair = {
  /** deps[i] lists earlier steps that step i reads. */
  run({ deps, roots, effects }, copy = null) {
    const dirty = copy === 'RepairPropagationMutant' ? [...roots] : close(deps, roots);
    return { dirty, blocked: close(deps, dirty.map((d, i) => d && effects[i])), plans: plansAccepted(deps, roots, copy) };
  },
  check({ deps, roots, effects }, { dirty, blocked, plans }) {
    const walks = walkRelation(deps.length, deps.flatMap((d, i) => d.map((j) => [j, i])));
    const after = (seeds) => deps.map((_, i) => seeds[i] || seeds.some((s, j) => s && walks[j][i]));
    return {
      least: same(dirty, after(roots)), blocked: same(blocked, after(dirty.map((d, i) => d && effects[i]))),
      one: dirty.every((d, i) => (!d ? 1 : 0) + (d && !blocked[i] ? 1 : 0) + (blocked[i] ? 1 : 0) === 1),
      unique: plans === 1,
    };
  },
};

// ---- replay admission ---------------------------------------------------------------------------------------------
export const replayRow = (s, source, o, copy = null) => [
  o.component === s.component, o.sourceBefore === source && o.sourceAfter === source,
  copy === 'StaleInputMutant' || o.inputBefore === o.inputAfter, o.result === o.saved, o.ran === 'pass', o.savedVerdict === 'pass',
];
export const replayAdmission = {
  run({ specs, source, rows }, copy = null) {
    const good = (s, o) => replayRow(s, source, o, copy).every(Boolean), count = (list, id) => list.filter((x) => x.component === id).length;
    const entries = specs.map((s) => copy === 'MissingCoverageMutant' || (count(specs, s.component) === 1 && count(rows, s.component) === 1 && rows.some((o) => good(s, o))));
    const matched = rows.map((o) => specs.some((s) => good(s, o)));
    return { entries, matched, accepted: specs.length > 0 && specs.length === rows.length && entries.every(Boolean) && matched.every(Boolean) };
  },
  check({ specs, source, rows }, { accepted }) {
    const good = (s, o) => replayRow(s, source, o).every(Boolean), ids = (l) => l.map((x) => x.component);
    const once = specs.every((s) => ids(specs).filter((i) => i === s.component).length === 1 && ids(rows).filter((i) => i === s.component).length === 1 && rows.some((o) => good(s, o)));
    const every = rows.every((o) => specs.some((s) => good(s, o)));
    return { exact: accepted === (specs.length > 0 && specs.length === rows.length && once && every), once: !accepted || once, row: !accepted || every };
  },
};

// ---- compatibility ---------------------------------------------------------------------------------------------------
/** The run of a word through both models, step by step, up to the first difference. */
export function lockstep({ approved, candidate, word }) {
  const steps = [];
  let s = approved.initial, t = candidate.initial;
  for (const a of word) {
    const ns = approved.next[s][a], nt = candidate.next[t][a];
    if (ns < 0) { steps.push({ a, s, t, end: 'not allowed' }); break; }
    const row = { a, s, t, ns, nt, out: approved.output[s][a], got: nt < 0 ? null : candidate.output[t][a] };
    if (nt < 0 || row.out !== row.got) { steps.push({ ...row, end: nt < 0 ? 'refused' : 'different' }); break; }
    steps.push(row); s = ns; t = nt;
  }
  return steps;
}
export function relationAccepted({ approved, candidate, relation }, copy = null) {
  if (!relation[approved.initial][candidate.initial]) return false;
  return relation.every((r, s) => r.every((on, t) => !on || approved.next[s].every((ns, a) => ns < 0 || (candidate.next[t][a] >= 0
    && (copy === 'CompatibilityOutputMutant' || candidate.output[t][a] === approved.output[s][a]) && relation[ns][candidate.next[t][a]]))));
}
export const compatibility = {
  run(input, copy = null) {
    const steps = lockstep(input), last = steps.at(-1);
    let mismatch = last?.end === 'refused' || last?.end === 'different';
    if (copy === 'ReplayStaleInputMutant' && last?.end === 'not allowed') mismatch = true;
    if (copy === 'ReplayMissedDifferenceMutant' && mismatch) mismatch = last.t === input.candidate.initial;
    return { steps, mismatch, accepted: relationAccepted(input, copy) };
  },
  check(input, { steps, mismatch, accepted }) {
    const end = steps.at(-1)?.end, differs = end === 'refused' || end === 'different';
    return { exact: mismatch === differs, traces: !accepted || !differs };
  },
};

// ---- views -----------------------------------------------------------------------------------------------------------------
// A report program: {emit: 'public'|'private', of} | {when, yes: [..], no: [..]}; an expression is {text}, {field} or {join: [..]} or {is: [field, text]}.
const reads = (e) => (e.field ? [e.field] : e.join ? e.join.flatMap(reads) : e.is ? [e.is[0]] : []);
const value = (e, row) => (e.field ? row[e.field] : e.join ? e.join.map((x) => value(x, row)).join('') : e.is ? row[e.is[0]] === e.is[1] : e.text);
export function reportChecked(program, secret, copy = null, inside = false) {
  const hides = (e) => reads(e).some((f) => secret.includes(f));
  return program.every((c) => (c.emit
    ? c.emit !== 'public' || ((copy === 'IgnoreControl' || !inside) && !hides(c.of))
    : reportChecked(c.yes, secret, copy, inside || hides(c.when)) && reportChecked(c.no, secret, copy, inside || hides(c.when))));
}
export function publicSlice(program, secret, copy = null) {
  const hides = (e) => reads(e).some((f) => secret.includes(f));
  return program.flatMap((c) => {
    if (c.emit) return c.emit === 'public' ? [c] : [];
    if (hides(c.when)) return copy === 'RetainPrivateRead' ? [{ when: c.when, yes: [], no: [] }] : [];
    return [{ when: c.when, yes: publicSlice(c.yes, secret, copy), no: publicSlice(c.no, secret, copy) }];
  });
}
export function runReport(program, row, all = false) {
  return program.flatMap((c) => (c.emit ? (c.emit === 'public' || all ? [all ? { public: c.emit === 'public', text: value(c.of, row) } : value(c.of, row)] : []) : runReport(value(c.when, row) ? c.yes : c.no, row, all)));
}
const readsPrivate = (program, secret) => program.some((c) => (c.emit ? c.emit !== 'public' || reads(c.of).some((f) => secret.includes(f))
  : reads(c.when).some((f) => secret.includes(f)) || readsPrivate(c.yes, secret) || readsPrivate(c.no, secret)));
export const views = {
  run({ program, secret, left, right }, copy = null) {
    const checked = reportChecked(program, secret, copy), slice = publicSlice(program, secret, copy);
    return { checked, slice, left: runReport(program, left), right: runReport(program, right), sliced: runReport(slice, left) };
  },
  check({ program, secret, left, right }, { checked, slice, sliced }) {
    return {
      same: !checked || same(runReport(program, left), runReport(program, right)),
      trace: !checked || same(sliced, runReport(program, left)),
      public: !checked || !readsPrivate(slice, secret),
    };
  },
};
