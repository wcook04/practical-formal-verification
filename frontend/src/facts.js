// Totals worked out by the page's own evaluator, not by Rattle and not by the
// index. tests/rattle-mutants.test.mjs recomputes them over all 877 contracts
// and fails when one here is out of date.

/** Every function body changed in one place, in every way rattle-mutants.js knows. */
export const ONE_CHANGE = {
  contracts: 877,
  changes: 14472,
  noticedByExamples: 13791,
  passedExamples: 681,
  passedButBroken: 574,
  contractsWithOne: 124,
  noInputFound: 107,
  contractsWithNoChange: 25,
};
