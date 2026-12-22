// What each Dafny proof states, clause by clause. A rule here is a plain
// sentence and the exact place of its lines: the declaration, some words of
// the first line, and how many lines. The lines themselves always come from
// the served source (proof-source.js), so a sentence with no clause behind it
// is never shown. tests/proof-words.test.mjs checks every one against formal/.
//
// title  the strongest clause in plain words, and no more than the clauses say
// key    names the rule for the calculation on the page (proof-labs)
// say    the clause in one sentence
// at     the clause's own lines
// means  the lines of the definition it names, where the name says too little

const at = (decl, from, n = 1) => ({ decl, from, n });

export const PROOFS = {
  budget_packing: {
    title: 'A section is included exactly when it fits in what is left of the budget.',
    reach: 'every finite list of section sizes and every whole-number budget',
    compute: 'Pack',
    rules: [
      { key: 'greedy', say: 'A section is included exactly when it fits in what the earlier included ones left of the budget.', at: at('Pack', 'ensures OrderedGreedy'), means: at('OrderedGreedy', '(decisions[i] <==>', 2) },
      { key: 'total', say: 'The total is the sum of the included sections.', at: at('Pack', 'ensures total ==') },
      { key: 'within', say: 'When the budget is zero or more, the total is at most the budget.', at: at('Pack', 'ensures budget >= 0') },
      { key: 'negative', say: 'When the budget is below zero, the total is zero.', at: at('Pack', 'ensures budget < 0') },
    ],
    broken: { FullBudgetPerItem: 'Compares each section with the whole budget and does not subtract the sections already packed.' },
  },
  dependency_reachability: {
    title: 'The result is everything that depends on the start, directly or through others, and nothing else.',
    reach: 'every finite directed graph and every starting point',
    compute: 'Compute',
    rules: [
      { key: 'exact', say: 'A vertex is in the result exactly when a path of one or more edges leads to it from the start.', at: at('Compute', 'ensures forall v :: v in reached'), means: at('Reach', 'exists p: seq<int>') },
      { key: 'walk', say: 'A path has at least two vertices, and an edge joins each one to the next.', at: at('Walk', '|p| >= 2') },
      { key: 'closed', say: 'Once no edge leaves the set found so far, every path from the start ends inside it.', at: at('ClosedWalk', 'requires forall v ::', 3) },
    ],
    broken: { OneHopMutant: 'Stops after the first round, so only direct dependents are returned.' },
  },
  information_flow: {
    title: 'Untrusted text that reaches a privileged step unsanitised is always blocked.',
    reach: 'all 16 combinations of the four labels, and every finite graph of steps',
    compute: 'Decide',
    rules: [
      { key: 'untrusted', say: 'Untrusted text that reaches a privileged step unsanitised is always blocked.', at: at('Decide', 'ensures i.untrusted') },
      { key: 'hidden', say: 'A step that carries a hidden instruction is always blocked.', at: at('Decide', 'ensures i.hidden') },
      { key: 'policy', say: 'Each of the 16 combinations has exactly one verdict: 0 block, 1 review, 2 warn, 3 allow.', at: at('Decide', 'ensures Policy(i, verdict)') },
      { key: 'closure', say: 'A step is marked as reached exactly when a path leads to it from a starting step.', at: at('Closure', 'ensures forall v :: v in reached'), means: at('SeedNode', 'v in seeds ||') },
    ],
    broken: {
      UntrustedWriteMutant: 'Sends unsanitised text in a privileged step to review; it must be blocked.',
      HiddenSeedMutant: 'Does not start from the steps a hidden instruction leads to.',
    },
  },
  mcp_authority: {
    title: 'A tool call passes exactly when it meets every condition for an allowed call.',
    reach: 'every possible call, whatever its flags and text, and every finite list of calls',
    compute: 'Faults',
    rules: [
      { key: 'row', say: 'A call has no fault exactly when it meets every condition for an allowed call.', at: at('RowExact', 'ensures Accepted(c) <==> Allowed(c)') },
      { key: 'flags', say: 'Each of the ten fault flags is on exactly when its own rule is broken.', at: at('RowExact', 'ensures forall i: int | 0 <= i < 10') },
      { key: 'batch', say: 'A batch passes exactly with three allowed calls, one qualifying write and one untrusted result.', at: at('BatchExact', 'ensures Check(rows) <==> BatchSpec(rows)'), means: at('BatchSpec', '|rows| == 3', 2) },
    ],
    broken: {
      MissingRollbackMutant: 'Never flags a write that has no rollback.',
      SwappedFaultMutant: 'Reports two of the flags in each other’s place.',
      EmptyScopeMutant: 'Accepts a call whose scope is empty.',
    },
  },
  premise_ranking: {
    title: 'The ranking holds every eligible candidate exactly once, highest score first.',
    reach: 'every finite list of candidates and every query',
    compute: 'Compute',
    rules: [
      { key: 'ordered', say: 'The result is in order: higher score, then lower ID rank, then earlier position.', at: at('Compute', 'ensures Ordered(out)'), means: at('RankBefore', 'a.score >= b.score', 2) },
      { key: 'complete', say: 'It holds every eligible candidate once, with its exact score, and nothing else.', at: at('Compute', 'ensures multiset(out)') },
      { key: 'score', say: 'A score counts the words shared with the query, plus 1 where the strategy bonus applies.', at: at('Score', 'ensures v == OverlapSpec') },
    ],
    broken: { SplitFilterMutant: 'Ranks candidates that are not eligible too.' },
  },
  egress_policy: {
    title: 'A listed phrase in the text raises a flag unless a phrase that permits it is there too.',
    reach: 'every text, every phrase, and every list of phrase pairs',
    compute: 'EvaluatePolicy',
    rules: [
      { key: 'find', say: 'A phrase is found exactly when it occurs with a word boundary at each edge that asks for one.', at: at('Find', 'ensures found'), means: at('Occurrence', '0 <= i &&', 3) },
      { key: 'pairs', say: 'A pair is a violation exactly when its first phrase is found and its permitting phrase is not.', at: at('EvaluatePolicy', 'ensures forall j: int', 2) },
      { key: 'red', say: 'The verdict is red exactly when at least one pair is a violation.', at: at('EvaluatePolicy', 'ensures red <==>') },
    ],
    broken: {
      MissingLeftGuard: 'Finds a phrase that starts in the middle of a word.',
      MissingRightGuard: 'Finds a phrase that ends in the middle of a word.',
      MissingLegitimizerGuard: 'Counts a violation even with the permitting phrase there.',
    },
  },
  sandbox_policy: {
    title: 'An action is allowed only when all four of its labels are those of the one permitted write.',
    reach: 'every combination of four strings, whatever they are',
    compute: 'Decide',
    rules: [
      { key: 'exact', say: 'The rule applied is the one written for these four strings, or rule 0 when none matches.', at: at('DecisionExact', 'ensures PolicySpec') },
      { key: 'allow', say: 'It is allowed exactly when all four strings are those of the permitted write.', at: at('DecisionExact', 'ensures (Decide(r,a,c,t) == 5)'), means: at('AuthorizedWrite', 'r == "low_risk', 2) },
      { key: 'review', say: 'It goes to review exactly when all four are those of the approved mock database write.', at: at('DecisionExact', 'ensures (Decide(r,a,c,t) == 6)') },
      { key: 'block', say: 'Everything else is blocked.', at: at('DecisionExact', 'ensures !AuthorizedWrite') },
    ],
    broken: { TrustGuardMutant: 'Allows the permitted write without checking who asked for it.' },
  },
  ownership_classification: {
    title: 'A live claim on a generated file always gives the answer “protect the live owner”, in any order.',
    reach: 'every finite list of files and every finite list of claims, in any order',
    compute: 'Compute',
    rules: [
      { key: 'protect', say: 'A live claim on any generated file always means: protect the live owner, whatever the order.', at: at('Compute', 'ensures (exists i: int', 2) },
      { key: 'live', say: 'A file is marked live exactly when it is generated and some live claim names it.', at: at('Compute', 'rows[i].kind == 2 <==>') },
      { key: 'earliest', say: 'The claim chosen is the earliest of the highest priority: live, then unknown, then stale.', at: at('FindOwner', 'ensures SelectedPrefix'), means: at('SelectedPrefix', '(forall j: int :: 0 <= j < n && claims[j].path == path', 4) },
    ],
    broken: {
      FirstClaimMutant: 'Takes the first claim on the file, live or not.',
      ReversedPriority: 'Ranks a stale claim on one file above a live claim on another.',
    },
  },
  evidence_diff: {
    title: 'Every ID gets exactly one mark: in neither list, only the first, only the second, or both.',
    reach: 'every two finite lists of IDs',
    compute: 'Compute',
    rules: [
      { key: 'classified', say: 'Every ID gets one mark: 0 in neither list, 1 in the lab’s only, 2 in the oracle’s only, 3 in both.', at: at('Compute', 'ensures forall key: int'), means: at('Classified', '(c.category == 0', 4) },
      { key: 'last', say: 'The position kept for an ID is the last place it occurs, or −1 when it is absent.', at: at('FindLast', 'ensures LastAt'), means: at('LastAt', 'else (0 <= index', 2) },
      { key: 'size', say: 'There is one mark for every ID.', at: at('Compute', 'ensures |cells| == size') },
    ],
    broken: { OverlapMutant: 'Marks an ID that is in both lists as the oracle’s only.' },
  },
  navigation_metrics: {
    title: 'Both counts are exact, and the decision is the first problem in a fixed order, or a pass.',
    reach: 'every finite list of expected patterns and selected IDs, every setting of the flags, and all whole-number times',
    compute: 'Compute',
    rules: [
      { key: 'found', say: 'The first count is the number of expected patterns that match something selected.', at: at('Compute', 'ensures found == |FoundIndices') },
      { key: 'relevant', say: 'The second count is the number of selected IDs that match something expected.', at: at('Compute', 'ensures relevant == |RelevantIndices') },
      { key: 'decision', say: 'The decision is the first that applies of timeout, error, missing, weak scent, forbidden; else pass.', at: at('Compute', 'ensures DecisionSpec') },
      { key: 'latency', say: 'Without a timeout, latency is 0 (within budget) exactly when the time is at most the budget.', at: at('Compute', 'ensures !t ==> (latency == 0') },
    ],
    broken: {
      InvalidLatencyMutant: 'Returns 99, which is not a latency code, when over budget.',
      PatternCountMutant: 'Reports the first count in place of the second.',
    },
  },
  tactic_selection: {
    title: 'The first preference that is known, available and allowed is always the one chosen.',
    reach: 'every finite list of preferences and every finite list of candidates',
    compute: 'Select',
    rules: [
      { key: 'eligible', say: 'The candidate chosen is known, available and allowed.', at: at('Select', 'ensures index >= 0 ==> Eligible') },
      { key: 'first', say: 'No earlier preference has an eligible candidate.', at: at('Select', 'ensures preference >= 0 ==> (forall k') },
      { key: 'fallback', say: 'When no preference matches, the first eligible candidate is chosen.', at: at('Select', 'ensures preference == -1 && index >= 0') },
      { key: 'none', say: 'Nothing is chosen exactly when no candidate is eligible.', at: at('Select', 'ensures index == -1 <==>') },
    ],
    broken: { UnprobedMutant: 'Accepts a preferred candidate without checking that it is known.' },
  },
  walkthrough_validation: {
    title: 'A walkthrough with a stated time over ten minutes, or a gap in any step, is never accepted.',
    reach: 'every finite walkthrough and every time given as a fraction of minutes',
    compute: 'Evaluate',
    rules: [
      { key: 'accepted', say: 'Accepted exactly when its stated time is above zero and at most ten minutes, with five steps or more, four different commands, four different pieces of evidence, and no gap in any step.', at: at('Evaluate', 'ensures accepted <==> Declared'), means: at('Declared', '0 < budgetDenominator', 4) },
      { key: 'time', say: 'A stated time over ten minutes, or not above zero, is never accepted. Nothing is rounded.', at: at('Evaluate', 'ensures !WithinTenMinutes') },
      { key: 'commands', say: 'Each command is counted once, however many steps use it.', at: at('Evaluate', 'ensures exists c: set<int>') },
    ],
    broken: {
      MissingEvidenceMutant: 'Does not report a step that has no evidence.',
      MissingTimeLimitMutant: 'Drops the ten-minute limit.',
    },
  },
  repair: {
    title: 'An accepted plan marks the changed steps and all that depend on them, and nothing more.',
    reach: 'every finite dependency graph, every set of changed inputs and every set of steps with outside effects',
    compute: 'CheckPlan',
    rules: [
      { key: 'least', say: 'The steps out of date are the changed ones and all that depend on them, and no more.', at: at('AcceptedPlanIsLeast', 'ensures LeastClosure(deps, roots, dirty)'), means: at('LeastClosure', 'Closed(deps, seeds, flags)', 2) },
      { key: 'blocked', say: 'The steps held are those out of date with an outside effect and all that depend on them.', at: at('AcceptedPlanIsLeast', 'ensures LeastClosure(deps, EffectRoots') },
      { key: 'one', say: 'Every step has exactly one answer: reuse it, rerun it, or hold it.', at: at('AcceptedPlanIsLeast', 'ensures forall i :: 0 <= i < |deps| ==>', 4) },
      { key: 'unique', say: 'Only one plan is accepted for given inputs.', at: at('AcceptedPlansAreUnique', 'ensures d1 == d2') },
    ],
    broken: { RepairPropagationMutant: 'Requires only the changed steps to be marked, and not the steps after them.' },
  },
  replay_admission: {
    title: 'The check passes only when every component has exactly one rerun that meets all its conditions.',
    reach: 'every registry of components and every list of reruns',
    compute: 'Check',
    rules: [
      { key: 'exact', say: 'The check passes exactly when the written conditions for a full set of reruns hold.', at: at('AdmissionExact', 'ensures Check(specs, source, rows)') },
      { key: 'once', say: 'Each component has one entry and one rerun, and the rerun meets all its conditions.', at: at('SpecsSatisfied', 'CountSpec(specs, pending[i].component)', 3) },
      { key: 'row', say: 'A rerun counts only if its input did not change, its result is the saved one, and both verdicts are “pass”.', at: at('RequiredRow', 'o.inputBefore > 0', 5) },
    ],
    broken: {
      MissingCoverageMutant: 'Drops the check that every component is there exactly once.',
      StaleInputMutant: 'Accepts a rerun whose input changed while it ran.',
    },
  },
  compatibility: {
    title: 'With an accepted pairing of states, the replacement gives the same outputs on every allowed input sequence.',
    reach: 'every two finite step-by-step models and every finite sequence of inputs',
    compute: 'MismatchFrom',
    rules: [
      { key: 'exact', say: 'A sequence shows a difference exactly when, on some allowed start of it, the replacement refuses an input or gives different outputs.', at: at('CounterexampleCheckIsExact', 'ensures Mismatch(approved, candidate, word)', 11) },
      { key: 'traces', say: 'With an accepted pairing of states, every allowed sequence gives the same outputs in both.', at: at('AcceptedRelationPreservesAllFiniteTraces', 'ensures Admissible(newNext', 3) },
    ],
    broken: {
      CompatibilityOutputMutant: 'Does not compare outputs.',
      ReplayStaleInputMutant: 'Reports a difference on an input that is no longer allowed.',
      ReplayMissedDifferenceMutant: 'Reports a refusal or changed output only in the first state.',
    },
  },
  views: {
    title: 'Change only the private fields, and the public output of a checked report stays exactly the same.',
    reach: 'every report program that passes the check, and every two sets of inputs that agree on the public fields',
    compute: 'Checked',
    rules: [
      { key: 'same', say: 'Change only private fields and the public output of a checked report stays exactly the same.', at: at('CheckedNoninterference', 'requires Checked', 3) },
      { key: 'trace', say: 'The cut-down report prints the same public lines, in the same order, as the full one.', at: at('SlicePreservesTrace', 'ensures Run(PublicSlice') },
      { key: 'public', say: 'The cut-down report reads no private field.', at: at('SliceIsPublicOnly', 'ensures PublicOnly'), means: at('PublicOnly', 'case Emit(isPublic, e)', 3) },
    ],
    broken: {
      IgnoreControl: 'Allows a public line inside a branch chosen by a private field.',
      RetainPrivateRead: 'Keeps the test on the private field in the cut-down report.',
    },
  },
};

/** The short name used here for a proof: "proof::dafny::mcp_authority" and "core::dafny::repair" alike. */
export const shortName = (id) => String(id).split('::').pop();

export const DECL_WORDS = { predicate: 'predicate', function: 'function', method: 'method', lemma: 'lemma', datatype: 'type', const: 'constant' };
