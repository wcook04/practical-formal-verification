// The computations of the Dafny proof pages, each with its picture.
import { packLab } from './proof-charts.js';
import { flowLab, reachabilityLab } from './proof-graphs.js';
import { egressLab, replayLab, walkLab } from './proof-checks.js';
import { diffLab, navLab, ownerLab, sandboxLab, tacticLab } from './proof-lines.js';
import { compatLab, repairLab, viewsLab } from './proof-models.js';
import { mcpLab, rankLab } from './proof-tables.js';

const LABS = { budget_packing: packLab, dependency_reachability: reachabilityLab, information_flow: flowLab,
  mcp_authority: mcpLab, premise_ranking: rankLab, sandbox_policy: sandboxLab, ownership_classification: ownerLab,
  evidence_diff: diffLab, navigation_metrics: navLab, tactic_selection: tacticLab,
  egress_policy: egressLab, walkthrough_validation: walkLab, repair: repairLab, replay_admission: replayLab,
  compatibility: compatLab, views: viewsLab };
/** The working picture for a proof, or null: then the page shows the code large. */
export const labFor = (short) => LABS[short] || null;
