# Component index HTTP API

`plectis serve-components` exposes the existing validated public component index
on `127.0.0.1:8766`. It serves JSON for the component explorer or another local client.
It creates no project state and executes no component, command or prover.
To write a client, use the [client guide](../guides/frontend-implementation.md).

The library entrypoint is `microcosm_core.component_http.ComponentApplication`.
Create it from `load_snapshot()` for the packaged index, or from an explicitly
selected curated index file. The WSGI callable can be embedded in a server;
the included CLI is a local listener with eight request threads and five-second
socket timeouts. Public deployment, authentication, execution quotas and cross-origin
access require a separate deployment design.

```sh
plectis serve-components
plectis serve-components --index /path/to/curated-index.json --port 8766
curl 'http://127.0.0.1:8766/api/v1/components?limit=10'
```

Only `GET` and `HEAD` are accepted. All other methods return JSON status `405`
with `Allow: GET, HEAD`. One route, `/api/v1/programs/source/<module>`, returns
the text of the 108 listed Python files, and the detail routes of the Dafny
proofs and workflow computations include the text of their 17 Dafny files. No
other file can be requested, and there is no project root parameter. Other
references in responses identify public repository material. Local
`.microcosm` receipts are never discovered or served automatically.

| Route | Result and parameters |
|---|---|
| `/api/v1` | Snapshot metadata, graph semantics, limits and evidence boundaries |
| `/api/v1/overview` | Complete overview by default; optional `view=map` selects the smaller initial-map projection |
| `/api/v1/openapi.json` | Standard OpenAPI 3.1 document, without the data envelope |
| `/api/v1/components` | Component summaries; optional `q`, `family`, `evidence_class`, `real_substrate_disposition`, `truth_accounting_bucket`, `rattle_kind`, `limit`, `cursor` |
| `/api/v1/components/<organ_id>` | Claim, primary guide, declared replay, modeled subclaims, retained proofs, indexed artifacts and evidence state |
| `/api/v1/claims` | Claim records; optional `limit`, `cursor` |
| `/api/v1/claims/<claim_id>` | One stable `claim::<organ_id>` record |
| `/api/v1/proofs` | Retained proof views; optional `limit`, `cursor` |
| `/api/v1/proofs/<proof_id>` | One stable `proof::dafny::<slug>` view |
| `/api/v1/receipts` | Indexed public receipt availability; optional `component`, `limit`, `cursor` |
| `/api/v1/local-runs` | Explicit startup-only local saved-run summaries; disabled by default; no query parameters |
| `/api/v1/cores` | Workflow cores; optional `limit`, `cursor` |
| `/api/v1/cores/<core_id>` | One workflow core |
| `/api/v1/coverage` | Shared index owner's coverage view, with explicit denominators and distinct evidence states |
| `/api/v1/graph` | Typed neighborhood; required `type`, `id`; optional `depth`, `max_edges`, `direction`, `edge_kind` |
| `/api/v1/doctrine` | All 49 doctrine rules (axioms, principles, failure modes) with citing components and related rule IDs; unpaged; no query parameters |
| `/api/v1/doctrine/<rule_id>` | One rule (`AX-n`, `P-n` or `AP-n`): its source statement, axiom routing and support where present, and each component citation |
| `/api/v1/rattle` | The 877 proved Rattle contracts: totals, kinds, the ten shared hosts with their full rules, limits and hashes; no query parameters |
| `/api/v1/rattle/texts` | Every Rattle rule's text, inputs and first 12 examples in one response; no query parameters |
| `/api/v1/programs` | The 108 Python source files that call the contracts or hold a proved computation: hashes, line shapes and exact call lines; no query parameters |
| `/api/v1/programs/source/<module>` | The exact text and function definitions of one of those files, by dotted module name |
| `/api/v1/rattle/rules/<name>` | One Rattle rule: its claim, what stays outside the proof, its owner, the rule's own text from its `.rt` file and its recorded examples |

Component and claim IDs come from the existing component registry and join
index. This API creates no new registry. Graph type and ID together identify a
node; the same public reference can legitimately occur as both an artifact
and a receipt. Graph terminal command strings remain descriptive metadata.
Component summaries and details include these existing classification labels.
The metadata route lists their available filter values and component counts.
Capabilities remain the recorded claim summary, primary guide, replay
configuration and graph relations; the service adds no separate capability taxonomy.

Every successful data response (except the raw OpenAPI document) has `schema_version: plectis_component_http_v1`,
`snapshot_revision`, and `data`. The revision is SHA-256 of the canonical JSON
for the complete validated input. List results have `items`, `total`, `limit`
and `next_cursor`. Ordering is deterministic. The default page size is 25 and
the maximum is 100. A cursor is opaque and binds its snapshot revision,
collection, filters and page size. Reusing it with another query returns
`400 invalid_cursor`; replacing its snapshot returns `409 stale_cursor`.

Graph depth defaults to 1 and cannot exceed 3. Edge count defaults to 100 and
cannot exceed 500. `direction` is `in`, `out` or `both`; `both` is the default.
`edge_kind` selects an existing graph edge class. A result with `truncated: true`
reached its edge limit; it makes no completeness claim. No theorem-to-lemma or
tactic graph is inferred where the index records that structure as deferred.

The overview is one immutable encoded response compiled at snapshot admission.
Its component rows preserve every component-summary field and add `proof_ids`,
`receipt_refs` (the same artifact records as the receipts route), `wires_to`,
`doctrine_ref_ids` and `route_ids`. `kernels` contains the proof views with full guide text deferred to
`/proofs/<proof_id>`; `receipts`, `wiring` and `coverage` preserve the corresponding snapshot
records. The complete encoded envelope must fit within 8 MiB or admission fails.
It supports the same HEAD and ETag rules and remains available with a disabled
response cache. Classification labels and descriptions, when supplied by the
validated index's explorer metadata, accompany metadata filter values; the HTTP
layer creates no display-label registry. A supplied source revision remains
separate from the content-derived snapshot revision.

`GET /api/v1/overview?view=map` selects a smaller precomputed initial-map
projection from the same snapshot. The default `/overview` response is unchanged.
The map view omits top-level `receipts` and `wiring`, and the duplicated
`explorer.receipt_summaries`, `explorer.proof_details` and `explorer.cores`.
Each component's `receipt_refs` keeps `ref`, `artifact_id`, `availability`,
`kind`, and `reason` when recorded; its optional summary keeps `created_at`,
`date_status`, `availability_reason`, and the recorded `status`, `fixture_id`
and `case_count`. The top-level `cores` records follow the retained
`explorer.cores` order, which the map reader uses when both lists exist; if that
list is absent, their existing order is preserved. All other overview values
are preserved. Full receipt data remains available through the default
overview and receipt routes.

Only `view=map` is accepted; omitted `view` selects the full response. Empty,
unsupported, repeated, or additional query parameters return `400
invalid_parameters`. Both views have precomputed identity and gzip bytes,
separate representation ETags, and the same snapshot revision. HEAD and
conditional GET select the requested view and encoding without building a
projection, serializing JSON, compressing data, or reading source files.

The map includes each component's authored `plain` introduction and its
`plain_availability`. Component, kernel and workflow-core details carry a
`guide` with bounded Markdown `text`, its source `ref` and SHA-256. Extraction
and source binding happen when the index is built. Requests never reopen guide
files. Older indexes explicitly return unrecorded reader content. The overview
omits the full guide manifest and sets embedded guide text to null; it preserves
plain introductions so hovering needs no network request.

Clients may send `Accept-Encoding: gzip`. Identity and deterministic gzip
representations have distinct strong ETags and `Vary: Accept-Encoding`.
The overview's compressed bytes are prepared once at snapshot admission;
other compressed responses share the bounded response cache. A conditional
request compares the selected representation, and HEAD reports its GET length
without sending a body. If neither gzip nor identity is accepted, the API
returns `406 encoding_not_acceptable`. The explorer proxy preserves these
headers and the original representation length.

The service preindexes IDs, component views and adjacency once at startup.
Requests perform no filesystem search or current byte checks. Encoded responses
use at most 64 cache entries and 8 MiB in the default cache. Query strings are
limited to 2048 bytes and cursors to 512 characters. Oversized snapshots,
unknown schema fields, invalid relationships, private host paths and source-body
fields fail startup. Startup and request errors do not return filesystem
exception paths or tracebacks.

Successful responses include an `ETag`. `If-None-Match` supports conditional
`304` responses; `HEAD` sends the same representation headers without a body.
Errors have an `error` object with `code` and `message`; unknown IDs return `404`
and malformed or unknown parameters return `400`.

Snapshot replacement is an explicit library operation, `app.replace_index(index)`.
It validates and constructs all derived state before one atomic swap. Existing
requests finish against their captured revision. New requests use the replacement;
the old cache and pagination cursors cannot establish freshness for the new one.
Failed replacement preserves the previously valid snapshot. There is no HTTP
reload endpoint or automatic file watcher.

Retained native verification, hash binding recorded at index generation,
current backend byte checks, requirements review and fresh proof/replay results
are separate fields. Cached index data cannot establish a new proof or replay
pass. Mutation source references do not imply a successful mutation run, and
an available historical receipt does not establish the truth or freshness of
its payload. The coverage view derives from the same shared index fields and
does not collapse these states into an overall correctness percentage.

## Search and contract changes

`q` is a literal substring of the component ID, canonical title or summary.
Matching ignores case and leading/trailing query whitespace, and combines with
all selected classification filters. Results remain sorted by component ID.
It is neither a regular expression nor relevance ranking. Omit `q` for an
unfiltered text query; blank, whitespace-only and over-160-character values
return `400 invalid_parameters`. An unmatched query returns a normal empty page.
Search text is precomputed in memory with the snapshot, with no filesystem read
per request. The normalized search is part of cursor identity.

Metadata advertises the contract URL/version and search limit. Protocol limits
and the OpenAPI document share the owner
[`component_api_contract.py`](../../src/microcosm_core/component_api_contract.py).
The document can be consumed directly by OpenAPI tools. It specifies supported
client fields while allowing additive response fields. Full index admission
still belongs to `component_index.py`; the public schema is not a replacement
for that stricter validator. Incompatible API changes require a new versioned
route and schema; additive optional queries and fields retain `/api/v1`.

Use a same-origin development proxy for browser requests. The service does not
provide CORS, static frontend assets, authentication, remote execution or hosting.
Keep the default listener on loopback. A successful HTTP read demonstrates
snapshot availability, not the freshness or correctness of its recorded results.

Workflow cores use `/api/v1/cores` (the standard cursor pagination) and
`/api/v1/cores/<core_id>`. Their IDs are `repair`, `compatibility`, `views` and
`replay_admission` when present in the validated index. They remain separate
from component kernels. The overview includes `cores` and the detached
`explorer` extension, including declared doctrine and source provenance.
Older curated indexes can legitimately have no cores or explorer metadata.
Bounded specification excerpts and negative-control changed lines are admitted
only by the index owner's strict hash-binding and size validator. No request
reads a source file, and no route serves a file outside the recorded list.

From 1.10.0 each core has `excerpts`, in the form used for the component
kernels: the exact text of its entry theorems, of each function or predicate
that contains a line changed in an altered copy, and of every function or
predicate those use, directly or through another. Each of its `negative_controls`
has `changed_lines`, `changed_lines_sha256`, `changed_from_ref` (the source file
the copy was compared with), `description` and `description_basis`
(`source_difference`: computed from the two files). An excerpt contains no
datatype definitions.

From 1.10.0 the excerpts of a component kernel also include each declaration
that contains a line changed in an altered copy. `/api/v1/proofs/<proof_id>`
(under `proof`) and `/api/v1/cores/<core_id>` have `source_files`: the whole
Dafny files that were proved, each with `ref`, `sha256`, `lines`,
`availability`, `reason` and `text`. They are read and refused in the same way
as the Python source files below. The overview and the lists do not have them.


Explicit local saved-run evidence is opt-in:

```sh
plectis serve-components --fresh-runs .microcosm/component-replays
plectis serve-components --index /path/to/index.json --fresh-runs /path/to/run-directory --evidence-root /path/to/source-checkout
```

`--fresh-runs` names either a `run-*` directory or a directory of direct `run-*`
children. No local directory is discovered when the option is absent.
`--evidence-root` supplies the registry source for startup admission; it defaults
to the package resource root and requires `--fresh-runs`. Its registry bytes and
component universe must match the served index, so an unrelated checkout cannot
supply policy for a curated index. Startup reads at most 32 runs, at most 2 MiB
per file and 16 MiB overall, rejects symlinks and escaping receipt references,
and rechecks saved admission observations against immutable copies. It executes
no component, replay or prover. Invalid selected evidence rejects startup.

`/api/v1/local-runs` returns the immutable allowlisted summary, also present as
`overview.local_runs`; metadata reports its status and run count. It supports
HEAD and ETag and accepts no query parameters. Enabled saved evidence binds the
snapshot revision; default disabled evidence preserves the index-only revision.
`replace_index` drops the local overlay unless explicitly supplied again.
All requests remain free of filesystem reads. The library snapshot constructor
can also accept `local_run_evidence`; its strict pure validator rejects unknown
fields, host paths, invalid hashes and components absent from the index.

The evidence kind is `explicit_local_saved_run`. Rechecked acceptance concerns
saved host observations, whose authenticity is `trusted_local_files_not_authenticated`.
The server records `fresh_execution.status: not_run_by_server`; current source
binding and input freshness remain unknown, and absent recording times remain
unrecorded. This is not a new execution or a freshness claim. Historical records,
index-time binding and requirements review remain separate.

The explorer's typed relations describe lexical Python imports between registered
runner modules, with source line and hash evidence. They do not establish that
a call occurred. Declared `wires_to` edges remain a separate layer. Receipt
summaries expose only allowlisted recorded scalar fields; dates are taken from
recorded `created_at` values, never inferred from filenames or modification
times. Each summary identifies its artifact hash; absent dates remain unrecorded.

The listener admits at most eight concurrent requests. Additional connections
are closed immediately, so saturation cannot block the accept loop or server
shutdown. Each admitted connection has a five-second absolute request-header
deadline as well as socket inactivity timeouts. Sending header bytes slowly
does not renew that deadline. Incomplete timed-out requests are closed; no
partial request text is reflected in an error or log.

Doctrine graph nodes retain their declared IDs and carry the index owner's
doctrine node record (see [Doctrine](#doctrine)). The graph also traverses the
owner's `rests_on` and `violates` doctrine edges; metadata advertises those
edge kinds. Available receipt summaries are attached as `summary` on receipt
records, consistently across paginated receipts and overview receipt refs.
Component detail exposes requirements-review records and clause coverage as
separate optional fields. Unknown mapped-clause counts remain `null`.

## Doctrine

The index builder writes `explorer.doctrine` with
`schema_version: plectis_explorer_doctrine_v2`. `sources` lists `AXIOMS.md`,
`PRINCIPLES.md`, `ANTI_PRINCIPLES.md`, `core/axiom_organ_routing.json` and
`core/doctrine_enrichment.json` with the SHA-256 of the bytes read at build time. Each node keeps `id`, `kind`,
`title`, `plain` and `source_ref`, and adds `statement`: the rule's own section
of its source file (for a failure mode, its table row under the table header),
at most 4000 bytes, with `statement_sha256`. A longer section fails the build
rather than being cut.

Every node has `reader`, copied from the hand-authored
`core/doctrine_enrichment.json` (`basis: authored_reader_enrichment`): a plain
reading, an analogy with its mapping and limits, why the rule matters, a likely
misreading, what it governs, requires and refuses, an example with the
components it names, a counterexample, `enforced_in_component_ids` and
`does_not_prove`. This is reader content, not support evidence. In particular
`enforced_in_component_ids` is the enrichment author's statement of where the
rule is applied, not a test result or a checked enforcement. Every named
component must be registered and every rule must have a record, or the build
fails.

Only axiom nodes have `axiom`. Its `formal_clause`, `lineage`, `anti_axiom`
and `routing` come from the authored routing registry
(`routing.basis: authored_routing_registry`). `routing.witness_strength` is a
hand-stamped label, not a computed result. Each obligation keeps its declared
status next to `computed_status`, its witness component IDs, surfaces, negative
case codes and the checker's `witness_gaps` IDs. `support` has
`basis: index_time_computed`: the build ran
`microcosm_core.validators.axiom_support_cover` once and records its `checker_id`,
`verdict`, the hand-stamped strength, whether that stamp can be certified, and
up to 16 reasons that block a strong claim. The verdict was computed when the
index was built; the server does not rerun the checker, so it says nothing
about later source changes. Every witness component ID must be a registered
component and a checker error fails the build.

`/api/v1/doctrine` returns `rules`, `edges`, `sources` and `counts` (`axiom`,
`principle`, `anti_principle`, `citations`). Each rule row has `component_ids`:
the sorted components whose `grounded_in_doctrine` edge names that rule, and
`cited_by_count`. `witness_component_ids` is the routing registry's list for an
axiom and empty otherwise. `rests_on` and `violates` list the axioms a principle
or failure mode names; `principles` and `failure_modes` list, for an axiom, the
rules naming it. `support_verdict` is the axiom's index-time verdict and `null`
for other rules. `reader_plain` and `enforced_in_component_ids` repeat the
node's authored `reader.plain` and `reader.enforced_in_component_ids`.
`exposed_component_ids` and `exposed_count` are derived for a failure mode:
the components whose atlas row cites an axiom the failure mode `violates`.
They are empty for axioms and principles. Exposure combines two authored
relations; it is not a check that the component is vulnerable, and it is not
an observed incident. Metadata states this as
`graph.edge_semantics.failure_mode_exposure`.

`/api/v1/doctrine/<rule_id>` returns the full node, the same related lists,
`citations`, and for a failure mode its `exposure`: one entry per exposed
component with `component_id`, `through_axiom_ids` (the violated axioms that
component cites) and `basis: derived_from_violated_axiom_citations`. Each citation has `component_id`, `ref_kind` (`axiom` or
`principle`), `basis: authored_atlas_row` and a `source_ref` such as
`core/organ_atlas.json::organs[<organ_id>].axiom_refs`. A citation means the
component's atlas row lists the rule. It is not a check that the component
enforces the rule; metadata states this as
`graph.edge_semantics.grounded_in_doctrine`. A malformed ID returns
`400 invalid_parameters`, an unknown one `404 unknown_id`. Both routes support
HEAD and ETag. Metadata reports `doctrine_count`, and the overview's
`explorer.doctrine` carries the same v2 record.

Optional authored annotations come from `core/component_claim_annotations.json`
with `schema_version: plectis_component_annotations_v1`. Review records require
a named reviewer, date, evidence and limits; the outcome is
`adequate_for_stated_requirement`, `requires_revision` or `inconclusive`.
No annotation file is shipped merely to fill an unrecorded state: a real named,
dated review must exist first. Clause mappings bind to the SHA-256 of the exact
UTF-8 `claim_ceiling` text. Mapping every declared clause still leaves whole-claim
coverage unknown; a mapping records evidence association, not a proof of the
full claim or its requirements.

## Rattle contracts

Contract version 1.7.0 adds the Rattle proof records; 1.8.0 adds the
`fixture` form of a Python example; 1.9.0 adds `helpers`, `functions`,
`functions_scope`, `checks`, `value_names`, `functions_calling_a_contract` and
`functions_inventoried`; 1.10.0 adds `/api/v1/rattle/texts`, `/api/v1/programs`
with its source route, `source_files`, `generated_python`, and `rattle` and
`rattle_kind` on the component list. All are described
below, and no existing field changes. Rattle proves contracts at
its intermediate representation (MIR) for every value of the declared Boolean
and unsigned 32-bit inputs; Python supplies the observations. The backend calls
877 of them: 824 component rules across all 88 components and 53 shared rules.
No component is proved end to end, and every view says so through
`proved_end_to_end: false`, `components_proved_end_to_end: 0`, `anti_claim` and
`authority_ceiling` (copied from `formal/rattle/verification.json`).

### Where the records come from

`scripts/build/build_code_lens_join_index.py --refresh-rattle` rebuilds only the
top-level `rattle` section of the saved index; a full `--claim-assurance` build
writes it too. The builder
([`component_rattle_index.py`](../../src/microcosm_core/projections/component_rattle_index.py))
reads, once and at build time:

- the rule inventory produced by `scripts/check/check_rattle.py` (`inventory()`),
  which parses every `formal/rattle/**/*.rt` rule with its claim, cases and
  Python caller and checks them against the source, exactly as the proof check does;
- `plectis.rattle.coverage()` and `behavior()` for each component's rules in
  order, its entry point, execution path, open behaviour and the inventory of
  2,978 Python functions. 615 of them call at least one contract and 233 have
  the `plectis.rattle.verified` decorator. No Python function has a proof of
  its own semantics;
- `formal/rattle/verification.json` for the schema, status, theorem hashes,
  `anti_claim` and `authority_ceiling`, and for the results of the proof run;
- `scripts/check/rattle_toolchain.py`, read as syntax and never run, for the
  pinned toolchain, the proof runs and the named wrong implementations. The
  build fails if its SHA-256 differs from the one in the proof record;
- the Python module that calls each shared rule, for names of numbered states;
- three retained evidence files under `formal/rattle/evidence/`, each checked
  against the SHA-256 in `manifest.json`. `Rattle-calculations.csv` is copied
  unchanged from the coverage run; `Rattle-rule-exercise.csv` and
  `Rattle-replay-modes.csv` are extracted from that run's report. They supply
  what the proof records do not hold: whether an ordinary public replay ran each
  component rule and calculation, which four public replays were limited to
  metadata or build-witness tests, and the 1,127 focused tests per backend.

The rule text served for each rule is the exact line range of its `.rt` file,
at most 8 KiB, with the file's SHA-256 and the text's own SHA-256. The
examples are capped at 64 per rule (`case_count` gives the full number); for a
compiled predicate the raw Python examples are capped at 32. In the saved index
each example is stored as `[arguments..., result]` and each examples note once
in the section's `case_notes`, which every rule detail names by position
(`cases_note_ref`, `python_cases_note_ref`); the read view returns them as the
`cases`, `cases_note` and `python_cases_note` fields below.

The validator
([`component_rattle.py`](../../src/microcosm_core/component_rattle.py)) runs when
the index is built and again when a snapshot loads. It recomputes every total
from the records and fails on any disagreement, and on any count other than 88
components, 824 component rules, 53 shared rules, 111 computed values and
kind counts 176, 250, 299 and 99. Requests read the encoded snapshot only.

### Fields

`overview.rattle` (both the full overview and `view=map`) has `schema`,
`status`, `totals`, `kinds`, `shared_kinds`, `proof_domain`, `authority_ceiling`,
`anti_claim`, `open`, `replay_limited`, `shared`, `hashes`, `source_refs` and
`evidence`. `totals` holds `components`, `contracts`, `component_contracts`,
`shared_contracts`, `values`, `value_postconditions`, `arithmetic_helpers`,
`functions_inventoried`, `functions_calling_a_contract`,
`function_bodies`, `bodies_with_contract`, `verified_helpers`,
`components_proved_end_to_end`, `examples`, `tests_per_backend`,
`replays_admitted` and `replays_total`.

`functions_inventoried` is the number of Python functions in the static
inventory, and `functions_calling_a_contract` is the number of them that call at
least one contract. `function_bodies` and `bodies_with_contract` are the older
names of the same two counts. A contract is proved; the Python function that
calls it is not. `verified_helpers` counts the inventoried functions with the
`plectis.rattle.verified` decorator, whose Boolean return expression was
compiled to a Rattle predicate.

| Kind | Coverage groups | Count | Meaning |
|---|---|---|---|
| `decisions` | `decisions`, `behavior` | 176 | A yes-or-no decision the component makes |
| `predicates` | `bodies` | 250 | A Boolean helper body compiled to Rattle |
| `outcomes` | `outcomes` | 299 | A yes-or-no stage result |
| `values` | `values` | 99 | A computed number with an exact equation and named postconditions |

Shared rules have their own kinds in `shared_kinds`: `decisions` 19,
`protocol` 15, `priority` 4, `projection` 2, `packing` 1 and `values` 12.
Each of the ten `shared` hosts has `host_id`, `label`, `contracts`, `values`,
`by_kind`, `sources`, `flow`, `open` and `rule_names`. `flow` and `open` are
empty for `priority`, `projection` and `budget`, which have no host record.

Each overview component row gains `rattle` with `contracts`, `by_kind`,
`postconditions`, `functions_inventoried`, `functions_calling_a_contract`,
`function_bodies`, `bodies_with_contract`,
`verified_helpers`, `replay` (`admitted_both_backends` or
`metadata_or_build_witness_only`), `proved_end_to_end`, `rule_names` and
`rule_kinds`. Rules are listed decisions first, then predicates, outcomes and
values. `/api/v1/components/<organ_id>` adds `entry`, `runner`, `flow`, `open`,
`rules`, `functions` and `functions_scope`.

`functions` lists the component's inventoried Python functions in line order,
from `src/plectis/rattle/_scope.json`. Each has `name` (a nested function is
written `outer.inner`), `line`, `contracts` (the rules it calls),
`verified_helper`, `entry` (true for the component's entry function), `loops`,
`conditionals`, `reads` and `effects`. `reads` counts the places that read
input by category: `field_read`, `index_read`, `attribute_read` and `decode`.
`effects` counts the places that look like an effect by category, such as
`file_read`, `file_write`, `clock` and `process`. The scope checker identifies
these from API names and literal operations and does not confirm that an effect
happens. A category with no such place is absent.

`functions_scope` says what the inventory covers: the entry function and every
function in the same Python file that `scripts/check/rattle_scope.py` reaches
from it by following function names. Functions outside it can also call
contracts, and 84 of the 824 component rules are called only from such
functions, so those rules appear in no `contracts` list.

A rule has `name`, `kind`, `symbol`, `source`, `line`, `inputs` (name to
`bool` or `u32`), `input_order`, `result`, `claim`, `outside`, `proof_source`,
`examples` and `in_ordinary_replay`. Responses sort object keys, so argument
order lives in `input_order`; each case is `{"arguments": [...], "result": ...}`
in that order. Predicates add `expression` and `parameters`; values add
`postconditions`, `shared_implementation` (or `null`) and `arguments` (the
Python argument expressions). `line` is the line of
`source` on which the call that names the contract begins, or the `def` line of
the helper from which a predicate was compiled; a `uses` entry of
`/api/v1/programs` has the same number.
`in_ordinary_replay` is `null` for the 41 shared rules the evidence does not label.

Seven shared rules also have `value_names`: `write_transition`,
`metabolism_queue_write_effect`, `queue_attempt_after_effect`,
`queue_effect_row_count`, `crown_negative_disposition`, `replay_state` and
`json_prefix_encoding`. It maps an input name, or `result`, to
`{number: name}`, for example `{"result": {"3": "_REPLACE_TARGET"}}`. The builder
reads the names from the syntax of the calling module: a module-level constant,
an `IntEnum` member or an entry of a module-level table that the module compares
with, passes as or looks up with that value. The names are written by the
authors of the Python code and no proof covers them. A number with no name in
the source has no entry.

`/api/v1/rattle/rules/<name>` adds `owner` (`{"type": "component", "id": ...}`
or `{"type": "shared", "id": <host_id>}`), `contract_text` (`source`,
`line_start`, `line_end`, `text`, `source_sha256`, `sha256`), `helpers`, `cases`,
`case_count`, `cases_origin` and `cases_note` and, for predicates, `python_cases`,
`python_case_count` and `python_cases_note`. `helpers` has the text of every
other Rattle function that the contract's body calls, in name order, with the
fields of `contract_text` and `name`. 72 value contracts call one of the 13
functions in `formal/rattle/arithmetic.rt`, and `packed_total` calls the contract
`fits_recipe_section`; the list is empty for the other 804 contracts. The saved
index stores each text once in the section's `helpers`, which a rule detail names
in `helper_refs`. `cases_origin` is
`authored_examples` (written by hand in the rule's record file),
`projected_python_examples` (a predicate's hand-written Python examples passed
through the input projection), `exhaustive` (every combination of Boolean inputs,
generated by the checker) or `checker_examples` (listed or generated in
`scripts/check/check_rattle.py`). The proof run proves the stated answer of
every example and the installed backend is checked against each; no example
comes from a replay run. A Python example is `{"arguments": [...], "result": ...}`
in `parameters` order, with the values written in `formal/rattle/bodies.json`.
Two examples take their value from a named negative fixture, which sets an
authority field such as `source_mutation_authorized` to true; the public index
never carries such a field as a JSON `true`. Such an example has `fixture`
(`name`, `source` (the fixture file under `fixtures/first_wave/`), `select`
(the path to the object inside the fixture), `field` and `value_python`, the
field's value as Python source text, for example `True`), and each entry of
its `arguments` is the argument as Python source text, for example
`{'source_mutation_authorized': True}`, to be printed as code.

A predicate also has `input_plan`: how `src/plectis/rattle/_projection.py` turns
the Python arguments into the numbers the contract receives. It has one row per
input, in `input_order`: `input`, `argument` (the Python parameter), `field` (the
dictionary field that is read, or `null` for the argument itself), `operation` and
`constants`. For `tag`, `constants` gives the code of each text that the Python
expression compares with, for example `{"commit": 13, "HEAD": 14}`; for the other
operations it is empty. The operations are:

- `tag`: one code for the type of the value and whether it is empty or zero.

  | Value | Empty, zero or `False` | Any other |
  |---|---|---|
  | `None`, or a field that is missing | 0 | |
  | `bool` | 1 | 7 |
  | `int` | 2 | 8 |
  | `float` | 3 | 9 |
  | `str` | 4 | the code in `constants`, or 12 |
  | `list` | 5 | 10 |
  | `dict` | 6 | 11 |

- `length`: the number of items of a list or dictionary, or of characters of a
  text.
- `number_floor`, `number_ceil`, `number_exact`: a position in the order of
  numbers. A negative number gives 0 and a whole number `n` gives `n + 1`, so 0
  gives 1 and 1 gives 2; `False` and `True` count as 0 and 1. From 4294967294
  upwards the result is 4294967295. A number between `n` and `n + 1` gives
  `n + 1` for `number_floor`, `n + 2` for `number_ceil` and 4294967295 for
  `number_exact`. The compiler chooses the operation that keeps the expression's
  comparison correct.

For the function `budget > 0 and budget <= 10` on an `int` or `float`, the plan
reads `budget` twice, as `tag` and as `number_ceil`: 0 gives 2 and 1, 1 gives 8
and 2, 1.5 gives 9 and 3, and `True` gives 7 and 2. When a value has a type that
its operation does not accept, or is `NaN` for a number operation, the contract
is not called and the Python expression itself gives the answer.

`/api/v1/rattle` also has `rule_index`: one row per
rule (`name`, `kind`, `owner_type`, `owner_id`, `symbol`, `claim`, `question`,
`in_ordinary_replay`), components by ID and then shared hosts, for listing and
search. It is not part of the overview.

Each row of `/api/v1/components` has `rattle`: `contracts`, `by_kind` and
`replay`, with the values of the component's own record. `rattle_kind` selects
the components that call at least one contract of a kind (`decisions`,
`predicates`, `outcomes` or `values`); it combines with the other filters and
with `q`.

`question` is one plain question per contract, for example "Does the
report say a test passed without showing that it did?". It is on every record that has `claim`: `rules[]` of a
component and of a shared host, `rule_index[]` of `/api/v1/rattle`, and the
rule's own route; `/api/v1/rattle/texts` has it too. `does` is one plain
sentence per component, on the rows of `/api/v1/components` and of both
overview views, and on `/api/v1/components/<id>`; `q` on the component list also
searches it. The 16 Dafny computations have a `question` too: at the top level
of `/api/v1/proofs/<proof_id>` and `/api/v1/cores/<core_id>`, on their rows in
the lists and in both overview views (`kernels[]` and `cores[]`), and on
`proofs[]` of a component; an overview component row has `proof_questions`, in
the order of its `proof_ids`. All are written for readers, in
`core/plain_words.json`. They are no part of the proof: the recorded `claim` and
the `ensures` clauses of a contract, and the recorded `statement` and the Dafny
source of a computation, state what was checked. The index builder records the file's SHA-256 and stops when a
contract, component or computation has no entry, when a name is unknown, when a question is
longer than 90 characters or does not end in "?", when a sentence is longer
than 110, or when either has a straight apostrophe or quotation mark. The search
treats `'` and `’` as the same character. An index saved without the file has none of these fields.

`/api/v1/rattle/texts` has `contracts`, keyed by rule name, and `helpers`, which
maps the name of each called Rattle function to its text. Each contract has
`text`, `helpers` (names), `input_order`, `inputs`, `result`, `kind`, `owner` and
`cases` (the first 12 examples of the rule detail, in the same form). The
encoded object is at most 1,000,000 bytes.

`/api/v1/programs` has `files`, `programs` and `shared`:

- `files`: each source file once, with `module` (its dotted name, the ID of the
  source route), `path`, `sha256`, `lines`, `reason` (null when the file was read)
  and `shape`.
  `shape` is base64 of two bytes per line: the column of the first non-blank
  character and the column after the last one, each at most 119. The second byte
  has 128 added when the line is wholly comment or docstring. A blank line is
  0, 0. No source text is in it.
- `programs`: one row per component, with `component_id`, `files` (positions in
  the list above, the runner first), `uses` and `computations`. A use is
  `[file, line, contract name]`; the line holds the call, or the `def` of the
  helper that a compiled predicate was made from. A computation is
  `[file, line of the def, proof ID]`, for the twelve component proofs.
- `shared`: the same three lists for the code that many components use, with the
  four workflow computations.

`/api/v1/programs/source/<module>` has `module`, `path`, `sha256`, `lines`,
`availability`, `reason`, the exact `text` and
`functions`: `[def line, last line, name, listed]` for every definition, nested
ones and methods included; `listed` says whether the component's function
inventory has it. Only the listed files can be requested.

`serve-components` reads these files once, at startup, from the installed code
and compares each with the SHA-256 in the index. It does not serve a file that
is missing, differs, or holds a credential or a path to a person's home
directory: `text` and `shape` are then null, `availability` is `unavailable` and
`reason` is `missing`, `sha256_differs` or `text_not_public`. The index records
hashes and line counts, never the text, so its `source_bodies_exported` stays
`false`. Component detail has `source_files`, the same rows without the shape.
A rule detail has `generated_python`: the function from
`src/plectis/rattle/_generated.py` that the portable implementation runs for the
contract, with its lines and SHA-256, read and refused in the same way.

`/api/v1/rattle` also has `checks`, which records what was run to test the
contracts. Each row has `id`, `statement` (plain sentences), `facts` (the
recorded values) and `sources` (each a file `ref` and the keys, functions or
columns `where` the values are). The server runs none of these checks, and the
builder reads every number from the named files.

| `id` | Recorded facts |
|---|---|
| `preconditions` | No contract, and no shared function a contract calls, has a precondition |
| `constant_boolean_bodies` | The 751 Boolean contracts, each rejected with its body replaced by `true` and by `false` |
| `zero_value_bodies` | The 111 value contracts, each rejected with its body replaced by 0 |
| `wrong_implementations` | Two named wrong implementations that were rejected, with the original and replacement text |
| `axioms` | The proof runs added no axioms |
| `examples` | The examples proved, and run by Rattle's interpreter |
| `native_against_portable` | Input rows on which the native library and the generated Python agreed |
| `body_parity` | Python arguments on which each compiled predicate agreed with its original expression |
| `outputs_before_integration` | Python outputs recorded before Rattle was added, and their commit |
| `toolchain` | The Rattle release, source revision and pinned SHA-256 digests |
| `theorems` | The target and theorem digest of each proof run |
| `tests_per_backend` | The tests recorded for each backend in the coverage run |
| `ordinary_replay` | Component contracts reached on an ordinary replay, and only by tests of their callers |

A
malformed name returns `400 invalid_parameters`, an unknown one
`404 unknown_id`. The Rattle routes support HEAD, gzip and ETag.

`/api/v1/coverage` gains three component-presence facets in the existing metric
shape: `rattle_contracts` (88 of 88, `record_count` 824), `rattle_values`
(components with a computed-value contract, 88 of 88, `record_count` 99) and
`rattle_replay_both_backends` (84 of 88, from the retained run). Whole-claim
coverage stays `not_exhaustively_mapped`.
