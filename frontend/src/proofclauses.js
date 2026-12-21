// For each computation proved in Dafny, the clauses that state its result:
// the declaration they stand in and their exact text in the Dafny source.
// tests/proofclauses.test.mjs finds every one of them in formal/.

const CLAUSES = {
  budget_packing: [['Pack', 'OrderedGreedy(sizes, budget, decisions)'], ['Pack', 'budget >= 0 ==> total <= budget']],
  dependency_reachability: [['Compute', 'forall v :: v in reached <==> Reach(es,s,v)']],
  egress_policy: [['EvaluatePolicy', 'red <==> (exists j: int | 0 <= j < |flags| / 2 :: flags[2*j] && !flags[2*j+1])']],
  evidence_diff: [['Compute', 'forall key: int :: 0 <= key < size ==> Classified(lab, oracle, key, cells[key])']],
  information_flow: [['Closure', 'forall v :: v in reached <==> Reaches(es,seeds,hiddenLabel,v)'], ['Decide', 'Policy(i, verdict)']],
  mcp_authority: [['RowExact', 'Accepted(c) <==> Allowed(c)'], ['BatchExact', 'Check(rows) <==> BatchSpec(rows)']],
  navigation_metrics: [['Compute', 'found == |FoundIndices(e,s,|e|)|'], ['Compute', 'DecisionSpec(t,err,found < |e|,scent,forbidden,decision)']],
  ownership_classification: [['Compute', 'forall i: int :: 0 <= i < |paths| ==> (rows[i].kind == 2 <==> paths[i].generated && HasLive(claims, paths[i].id))']],
  premise_ranking: [['Compute', 'Ordered(out)'], ['Compute', 'multiset(out) == Expected(q,cs,|cs|)']],
  sandbox_policy: [['DecisionExact', 'PolicySpec(r,a,c,t,Decide(r,a,c,t))'], ['DecisionExact', '(Decide(r,a,c,t) == 5) <==> AuthorizedWrite(r,a,c,t)']],
  tactic_selection: [['Select', 'index == -1 <==> (forall j :: 0 <= j < |cs| ==> !Eligible(cs[j]))'], ['Select', 'preference >= 0 ==> (forall k :: 0 <= k < preference ==> !Match(cs, ps[k]))']],
  walkthrough_validation: [['Evaluate', 'accepted <==> Declared(xs, budgetNumerator, budgetDenominator)']],
  repair: [['AcceptedPlanIsLeast', 'LeastClosure(deps, roots, dirty)'], ['AcceptedPlansAreUnique', 'd1 == d2 && b1 == b2']],
  compatibility: [['CounterexampleCheckIsExact', `Mismatch(approved, candidate, word) ==
      (exists length ::
        1 <= length <= |word| &&
        C.Admissible(approved.next, approved.output, approved.inputs,
                     approved.initial, word[..length]) &&
        (!C.Admissible(candidate.next, candidate.output, candidate.inputs,
                       candidate.initial, word[..length]) ||
         C.Outputs(approved.next, approved.output, approved.inputs,
                    approved.initial, word[..length]) !=
         C.Outputs(candidate.next, candidate.output, candidate.inputs,
                    candidate.initial, word[..length])))`]],
  views: [['CheckedNoninterference', 'Run(c, left) == Run(c, right)'], ['SlicePreservesTrace', 'Run(PublicSlice(c, high), values) == Run(c, values)']],
  replay_admission: [['AdmissionExact', 'Check(specs, source, rows) == Admission(specs, source, rows)']],
};

const shortId = (proofId) => String(proofId).split('::').pop();
/** The clauses that state a proof's result: [{ decl, clause }], or an empty list. */
export const headline = (proofId) => (CLAUSES[shortId(proofId)] || []).map(([decl, clause]) => ({ decl, clause }));
export const HEADLINED = Object.keys(CLAUSES);
