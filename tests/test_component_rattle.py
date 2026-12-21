"""Rattle proof records served from the retained component index."""
import copy
import hashlib
import json
import re
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

from microcosm_core import component_http as api, component_index, component_rattle

ROOT = Path(__file__).resolve().parents[1]
KINDS = {"decisions": 176, "predicates": 250, "outcomes": 299, "values": 99}
REPLAY_LIMITED = ["agent_sandbox_policy_escape_replay", "agentic_vulnerability_discovery_patch_proof_replay",
                  "batch7_demo_take_console_capsule", "materials_chemistry_closed_loop_lab_safety_replay"]


@pytest.fixture(scope="module")
def raw():
    return json.loads((ROOT / component_index.INDEX_REF).read_text())


@pytest.fixture(scope="module")
def snapshot(raw):
    return api.ComponentSnapshot(raw)


@pytest.fixture(scope="module")
def schemas():
    return api.component_api_contract.openapi_document()["components"]["schemas"]


def call(snapshot, path, query="", headers=None):
    app = api.ComponentApplication(snapshot)
    result = []
    environ = {"REQUEST_METHOD": "GET", "PATH_INFO": path, "QUERY_STRING": query, **(headers or {})}
    body = b"".join(app(environ, lambda status, items: result.append((int(status[:3]), dict(items)))))
    return result[0][0], result[0][1], body


def data(snapshot, path, query=""):
    status, _, body = call(snapshot, path, query)
    assert status == 200, body[:300]
    return json.loads(body)["data"]


def validate(schemas, name, payload):
    Draft202012Validator({**schemas[name], "components": {"schemas": schemas}}).validate(payload)


def test_overview_totals_kinds_and_shared_hosts(snapshot, schemas):
    for query in ("", "view=map"):
        payload = data(snapshot, "/api/v1/overview", query)
        rattle = payload["rattle"]
        totals = rattle["totals"]
        assert totals == {"components": 88, "contracts": 877, "component_contracts": 824, "shared_contracts": 53,
                          "values": 111, "value_postconditions": 428, "arithmetic_helpers": 13,
                          "function_bodies": 2978, "bodies_with_contract": 615, "verified_helpers": 233,
                          "functions_inventoried": 2978, "functions_calling_a_contract": 615,
                          "components_proved_end_to_end": 0, "examples": 4816, "tests_per_backend": 1127,
                          "replays_admitted": 84, "replays_total": 88}
        assert {row["id"]: row["count"] for row in rattle["kinds"]} == KINDS
        assert [row["id"] for row in rattle["kinds"]] == list(KINDS)
        assert all(row["label"] and row["description"] and "\u2014" not in row["description"] for row in rattle["kinds"])
        assert sum(host["contracts"] for host in rattle["shared"]) == 53
        assert sum(host["values"] for host in rattle["shared"]) == 12
        assert all("rules" not in host and len(host["rule_names"]) == host["contracts"] for host in rattle["shared"])
        assert sum(row["count"] for row in rattle["shared_kinds"]) == 53
        assert rattle["replay_limited"] == REPLAY_LIMITED
        assert rattle["schema"] == "plectis.rattle.decisions.v5" and rattle["status"] == "pass"
        assert "No proof of the Python callers" in rattle["anti_claim"]
        assert set(rattle["hashes"]) == {"scope_sha256", "predicate_sha256", "linux_theorem", "macos_theorem",
                                         "library_theorem"}
        assert rattle["hashes"]["linux_theorem"] == rattle["hashes"]["macos_theorem"]
        assert rattle["open"] and all(line.endswith(".") for line in rattle["open"])
        rows = payload["components"]
        assert len(rows) == 88
        for row in rows:
            summary = row["rattle"]
            assert summary["contracts"] == len(summary["rule_names"]) == len(summary["rule_kinds"])
            assert 6 <= summary["contracts"] <= 20 and summary["proved_end_to_end"] is False
            assert summary["rule_kinds"] == sorted(summary["rule_kinds"], key=list(KINDS).index)
            assert summary["by_kind"] == {kind: summary["rule_kinds"].count(kind) for kind in KINDS}
            assert summary["replay"] == ("metadata_or_build_witness_only" if row["organ_id"] in REPLAY_LIMITED
                                         else "admitted_both_backends")
            assert "rules" not in summary and "flow" not in summary
            assert summary["functions_inventoried"] == summary["function_bodies"]
            assert summary["functions_calling_a_contract"] == summary["bodies_with_contract"]
        assert sum(row["rattle"]["contracts"] for row in rows) == 824
        assert sum(row["rattle"]["function_bodies"] for row in rows) == 2978
        shared_postconditions = sum(len(rule.get("postconditions", []))
                                    for host in data(snapshot, "/api/v1/rattle")["shared"] for rule in host["rules"])
        assert sum(row["rattle"]["postconditions"] for row in rows) + shared_postconditions == 428
    validate(schemas, "OverviewSelectionResponse", json.loads(snapshot.overview))
    validate(schemas, "OverviewSelectionResponse", json.loads(snapshot.map_overview))


def test_map_view_stays_small_and_carries_no_rule_text(snapshot):
    payload = json.loads(snapshot.map_overview)["data"]
    encoded = json.dumps(payload["rattle"]) + json.dumps([row["rattle"] for row in payload["components"]])
    assert len(encoded) < 160 * 1024
    assert '"claim":' not in encoded and "contract_text" not in encoded and '"outside":' not in encoded
    assert len(snapshot.overview) <= api.MAX_OVERVIEW_BYTES


def test_component_detail_lists_rules_in_map_order(snapshot, schemas):
    status, _, body = call(snapshot, "/api/v1/components/agent_benchmark_integrity_anti_gaming_replay")
    assert status == 200
    validate(schemas, "ComponentResponse", json.loads(body))
    rattle = json.loads(body)["data"]["rattle"]
    assert rattle["contracts"] == 8 and rattle["by_kind"] == {"decisions": 2, "predicates": 3, "outcomes": 2,
                                                              "values": 1}
    assert rattle["postconditions"] == 4 and rattle["function_bodies"] == 46 and rattle["bodies_with_contract"] == 8
    assert [rule["name"] for rule in rattle["rules"]] == rattle["rule_names"]
    assert rattle["entry"] and rattle["flow"] and rattle["open"]
    for rule in rattle["rules"]:
        assert sorted(rule["input_order"]) == sorted(rule["inputs"])
        assert ("expression" in rule) == (rule["kind"] == "predicates")
        assert ("postconditions" in rule) == (rule["kind"] == "values")
        assert type(rule["in_ordinary_replay"]) is bool
        assert rule["proof_source"].startswith("formal/rattle/") and rule["line"] > 0


def test_rattle_route_adds_shared_rules(snapshot, schemas):
    status, headers, body = call(snapshot, "/api/v1/rattle")
    assert status == 200 and headers["ETag"]
    validate(schemas, "RattleResponse", json.loads(body))
    listing = json.loads(body)["data"]
    hosts = {host["host_id"]: host for host in listing["shared"]}
    assert {key: host["contracts"] for key, host in hosts.items()} == {
        "crown": 14, "replay": 10, "priority": 4, "worker": 11, "writes": 2, "queue": 3, "json": 3,
        "projection": 3, "trace": 2, "budget": 1}
    for host in hosts.values():
        assert [rule["name"] for rule in host["rules"]] == host["rule_names"]
        assert all(rule["kind"] in component_rattle.SHARED_KINDS for rule in host["rules"])
    assert call(snapshot, "/api/v1/rattle", headers={"HTTP_IF_NONE_MATCH": headers["ETag"]})[0] == 304
    assert call(snapshot, "/api/v1/rattle", "x=1")[0] == 400
    status, gzip_headers, _ = call(snapshot, "/api/v1/rattle", headers={"HTTP_ACCEPT_ENCODING": "gzip"})
    assert status == 200 and gzip_headers["Content-Encoding"] == "gzip" and gzip_headers["ETag"] != headers["ETag"]


@pytest.mark.parametrize("name,owner,kind", [
    ("crown_drift_count_step", {"type": "shared", "id": "crown"}, "values"),
    ("benchmark_citations_ok", {"type": "component", "id": "agent_benchmark_integrity_anti_gaming_replay"}, "decisions"),
    ("body_agent_benchmark_integrity_anti_gaming_replay_cached_bundle_schema_matches",
     {"type": "component", "id": "agent_benchmark_integrity_anti_gaming_replay"}, "predicates"),
    ("replay_producer", {"type": "shared", "id": "priority"}, "priority"),
    ("packed_total", {"type": "shared", "id": "budget"}, "packing"),
])
def test_rule_detail_binds_contract_text_and_cases(snapshot, schemas, name, owner, kind):
    status, headers, body = call(snapshot, "/api/v1/rattle/rules/" + name)
    assert status == 200 and len(body) <= component_rattle.MAX_RULE_BYTES
    validate(schemas, "RattleRuleDetailResponse", json.loads(body))
    rule = json.loads(body)["data"]
    assert rule["name"] == name and rule["owner"] == owner and rule["kind"] == kind
    text = rule["contract_text"]
    source = (ROOT / text["source"]).read_text(encoding="utf-8")
    assert hashlib.sha256(source.encode()).hexdigest() == text["source_sha256"]
    assert "".join(source.splitlines(keepends=True)[text["line_start"] - 1:text["line_end"]]) == text["text"]
    assert hashlib.sha256(text["text"].encode()).hexdigest() == text["sha256"]
    assert f"fn {name}(" in text["text"]
    assert rule["case_count"] == rule["examples"] and len(rule["cases"]) == min(64, rule["examples"])
    assert all(len(case["arguments"]) == len(rule["input_order"]) for case in rule["cases"])
    assert call(snapshot, "/api/v1/rattle/rules/" + name, headers={"HTTP_IF_NONE_MATCH": headers["ETag"]})[0] == 304
    if kind == "predicates":
        assert rule["python_case_count"] >= 2 and rule["expression"]
    if kind == "values":
        assert rule["postconditions"][0] == "exact" and rule["in_ordinary_replay"] is True


def test_helpers_carry_the_exact_text_of_every_called_function(raw, snapshot, schemas):
    details = raw["rattle"]["rule_details"]
    calling = {name: detail["helper_refs"] for name, detail in details.items() if "helper_refs" in detail}
    assert len(calling) == 73 and calling["packed_total"] == ["fits_recipe_section"]
    shared = {name for refs in calling.values() for name in refs} - {"fits_recipe_section"}
    assert len(shared) == 13 and set(raw["rattle"]["helpers"]) == shared | {"fits_recipe_section"}
    for name, refs in calling.items():
        rule = data(snapshot, "/api/v1/rattle/rules/" + name)
        assert "helper_refs" not in rule and [helper["name"] for helper in rule["helpers"]] == refs
        for helper in rule["helpers"]:
            source = (ROOT / helper["source"]).read_text(encoding="utf-8")
            assert hashlib.sha256(source.encode()).hexdigest() == helper["source_sha256"]
            lines = source.splitlines(keepends=True)[helper["line_start"] - 1:helper["line_end"]]
            assert "".join(lines) == helper["text"] and helper["text"].endswith("}\n")
            assert hashlib.sha256(helper["text"].encode()).hexdigest() == helper["sha256"]
            assert f"fn {helper['name']}(" in helper["text"] and helper["name"] + "(" in rule["contract_text"]["text"]
    budget = data(snapshot, "/api/v1/rattle/rules/packed_total")["helpers"][0]
    assert {"name": "fits_recipe_section",
            **data(snapshot, "/api/v1/rattle/rules/fits_recipe_section")["contract_text"]} == budget
    assert data(snapshot, "/api/v1/rattle/rules/benchmark_citations_ok")["helpers"] == []


def test_component_functions_match_the_scope_inventory(snapshot, schemas):
    scope = json.loads((ROOT / "src/plectis/rattle/_scope.json").read_text())["components"]
    rules = {row["name"] for row in data(snapshot, "/api/v1/rattle")["rule_index"]}
    total = 0
    for organ, packet in scope.items():
        status, _, body = call(snapshot, "/api/v1/components/" + organ)
        rattle = json.loads(body)["data"]["rattle"]
        functions = rattle["functions"]
        total += len(functions)
        assert [row["line"] for row in functions] == sorted(row["line"] for row in functions)
        assert [row["name"] for row in functions if row["entry"]] == [packet["entry"]]
        assert len(functions) == rattle["function_bodies"]
        assert sum(bool(row["contracts"]) for row in functions) == rattle["bodies_with_contract"]
        for row in functions:
            item = packet["functions"][row["name"]]
            assert row == {
                "name": row["name"], "line": item["line"], "contracts": item["rattle_calls"],
                "verified_helper": item["verified_helper"], "entry": row["name"] == packet["entry"],
                "loops": item["loop_sites"], "conditionals": item["conditional_sites"],
                "reads": {key: value["count"] for key, value in item["input_sites"].items()},
                "effects": {key: len(value) for key, value in item["effect_sites"].items()}}
            assert set(row["contracts"]) <= rules
        assert "scripts/check/rattle_scope.py" in rattle["functions_scope"]
    assert total == 2978
    validate(schemas, "ComponentResponse", json.loads(body))
    for text in (snapshot.overview, snapshot.map_overview):
        assert b"functions_scope" not in text and b'"functions":' not in text


def test_checks_repeat_the_proof_record_and_the_retained_evidence(snapshot):
    checks = {row["id"]: row for row in data(snapshot, "/api/v1/rattle")["checks"]}
    assert tuple(checks) == component_rattle.CHECK_IDS
    facts = {key: row["facts"] for key, row in checks.items()}
    record = json.loads((ROOT / "formal/rattle/verification.json").read_text())
    results = record["results"]
    assert facts["constant_boolean_bodies"] == {
        "contracts": 751, "rejected_with_body_true": results["rejected_constant_returns"]["true"],
        "rejected_with_body_false": results["rejected_constant_returns"]["false"]}
    assert facts["zero_value_bodies"]["rejected_with_body_zero"] == results["rejected_value_returns"] == 111
    texts = "".join(path.read_text(encoding="utf-8") for path in (ROOT / "formal/rattle").rglob("*.rt"))
    assert not re.search(r"^\s*requires\b", texts, re.M)
    assert facts["preconditions"]["contracts_with_a_precondition"] == 0
    mutants = facts["wrong_implementations"]["rejected"]
    assert [row["contract"] for row in mutants] == ["fits_recipe_section", "replay_state"]
    for row in mutants:
        assert results[row["record"].removeprefix("results.")] is True
        assert row["original"] in texts and row["replacement"] != row["original"]
    assert facts["native_against_portable"]["comparisons"] == results["native_comparisons"]
    assert facts["body_parity"]["comparisons"] == results["body_parity"]["comparisons"]
    assert facts["outputs_before_integration"]["python_outputs"] == sum(results["python_comparisons"].values()) == 547
    assert facts["toolchain"]["source_revision"] == record["toolchain"]["source_revision"]
    assert facts["toolchain"]["release"] in (ROOT / "formal/rattle/README.md").read_text()
    assert [row["target"] for row in facts["theorems"]["runs"]] == ["x86_64-linux", "arm64-macos", "arm64-macos"]
    assert facts["ordinary_replay"] == {"component_contracts": 824, "reached_on_an_ordinary_replay": 662,
                                        "reached_only_by_caller_tests": 162}
    for row in checks.values():
        assert row["statement"].endswith(".") and "\u2014" not in row["statement"]
        assert all((ROOT / source["ref"]).is_file() for source in row["sources"])
    assert b'"checks":' not in snapshot.map_overview and b'"checks":' not in snapshot.overview


def test_value_names_come_from_the_calling_module(raw, snapshot):
    from microcosm_core import receipts
    from microcosm_core.organs._crown_jewel_common import _NegativeDisposition
    from microcosm_core.engine_room import metabolism_runtime as queue
    rules = {rule["name"]: rule for host in data(snapshot, "/api/v1/rattle")["shared"] for rule in host["rules"]}
    named = {name: rule["value_names"] for name, rule in rules.items() if "value_names" in rule}
    assert set(named) == {"write_transition", "metabolism_queue_write_effect", "queue_attempt_after_effect",
                          "queue_effect_row_count", "crown_negative_disposition", "replay_state", "json_prefix_encoding"}
    assert not any("value_names" in rule for item in raw["rattle"]["components"].values() for rule in item["rules"])
    for slot in ("phase", "result"):
        assert len(named["write_transition"][slot]) == 11
        assert all(getattr(receipts, name) == int(number) for number, name in named["write_transition"][slot].items())
    effects = named["metabolism_queue_write_effect"]
    assert all(getattr(queue, name) == int(number) for slot in ("operation", "result")
               for number, name in effects[slot].items())
    assert {name: int(number) for number, name in effects["state"].items()} == queue._JOB_STATE_CODES
    assert named["crown_negative_disposition"]["result"] == {str(int(item)): item.name for item in _NegativeDisposition}
    assert named["replay_state"]["result"]["0"] == "pass" and len(named["replay_state"]["result"]) == 10
    assert data(snapshot, "/api/v1/rattle/rules/write_transition")["value_names"] == named["write_transition"]


def test_component_list_has_contract_counts_and_a_kind_filter(snapshot, schemas, raw):
    def listed(query=""):
        items, cursor = [], ""
        while cursor is not None:
            page = data(snapshot, "/api/v1/components", "limit=50" + query + (f"&cursor={cursor}" if cursor else ""))
            items, cursor = items + page["items"], page["next_cursor"]
        return items
    components = raw["rattle"]["components"]
    rows = listed()
    validate(schemas, "ComponentSummary", rows[0])
    assert {row["organ_id"]: row["rattle"] for row in rows} == {
        organ: {key: item[key] for key in ("contracts", "by_kind", "replay")} for organ, item in components.items()}
    for kind in KINDS:
        assert [row["organ_id"] for row in listed("&rattle_kind=" + kind)] == sorted(
            organ for organ, item in components.items() if item["by_kind"][kind])
    assert call(snapshot, "/api/v1/components", "rattle_kind=protocol")[0] == 400
    first = data(snapshot, "/api/v1/components", "limit=5&rattle_kind=values")["next_cursor"]
    assert call(snapshot, "/api/v1/components", "limit=5&rattle_kind=decisions&cursor=" + first)[0] == 400


def test_every_compiled_predicate_has_a_complete_input_plan(snapshot, schemas):
    """The plan served is the plan that runs, and it turns each Python example into inputs with the recorded result."""
    from plectis.rattle import decide
    from plectis.rattle._generated import BODY_PLANS
    from plectis.rattle._projection import project

    running = dict(BODY_PLANS.values())
    seen = 0
    for name, encoded in snapshot.rattle_rules.items():
        rule = json.loads(encoded)
        assert ("input_plan" in rule) == (rule["kind"] == "predicates") == (name in running)
        if name not in running:
            continue
        validate(schemas, "RattleRuleDetail", rule)
        rows, (columns, literals) = rule["input_plan"], running[name]
        assert [row["input"] for row in rows] == rule["input_order"]
        assert [(rule["parameters"].index(row["argument"]), row["field"], row["operation"]) for row in rows] == list(columns)
        assert all(row["constants"] == (literals if row["operation"] == "tag" else {}) for row in rows)
        for case in rule["python_cases"]:
            if "fixture" not in case:
                facts = project((columns, literals), case["arguments"], decide)
                assert facts is None or decide(name, *facts) is case["result"]
                seen += 1
    assert len(running) == 250 and seen > 250


def test_input_operations_give_the_codes_in_the_reference():
    from plectis.rattle import decide
    from plectis.rattle._projection import project

    def run(operation, *values, field=None):
        return [(facts and facts[0]) for value in values
                for facts in [project((((0, field, operation),), {"commit": 13}), (value,), decide)]]

    assert run("tag", None, False, 0, 0.0, "", [], {}) == [0, 1, 2, 3, 4, 5, 6]
    assert run("tag", True, 1, 1.5, "other", "commit", [0], {"a": 0}) == [7, 8, 9, 12, 13, 10, 11]
    assert run("tag", {}, {"a": None}, {"a": 1}, field="a") == [0, 0, 8]
    assert run("length", [], [0, 0], {"a": 1}, "abc") == [0, 2, 1, 3]
    for operation in ("number_floor", "number_ceil", "number_exact"):
        assert run(operation, -1, -0.5, 0, False, 1, True, 1.0, 2) == [0, 0, 1, 1, 2, 2, 2, 3]
        assert run(operation, 4294967293, 4294967294, 2 ** 40, 1e300) == [4294967294] + [4294967295] * 3
        assert run(operation, None, "1", [], float("nan")) == [None] * 4
    assert run("number_floor", 1.5) == [2] and run("number_ceil", 1.5) == [3] and run("number_exact", 1.5) == [4294967295]
    plan = (((0, None, "tag"), (0, None, "number_ceil")), {})
    assert [project(plan, (value,), decide) for value in (0, 1, 1.5, True)] == [(2, 1), (8, 2), (9, 3), (7, 2)]


def test_texts_repeat_every_rule_detail_in_one_response(snapshot, schemas):
    status, headers, body = call(snapshot, "/api/v1/rattle/texts")
    assert status == 200 and headers["ETag"] and len(body) < component_rattle.MAX_TEXTS_BYTES + 300
    validate(schemas, "RattleTextsResponse", json.loads(body))
    texts = json.loads(body)["data"]
    assert set(texts) == {"contracts", "helpers"} and len(texts["contracts"]) == 877 and len(texts["helpers"]) == 14
    for name, row in texts["contracts"].items():
        rule = json.loads(snapshot.rattle_rules[name])
        assert row == {**{key: rule[key] for key in ("input_order", "inputs", "result", "kind", "owner", "question")},
                       "text": rule["contract_text"]["text"], "cases": rule["cases"][:12],
                       "helpers": [helper["name"] for helper in rule["helpers"]]}
        assert all(texts["helpers"][helper["name"]] == helper["text"] for helper in rule["helpers"])
    assert call(snapshot, "/api/v1/rattle/texts", headers={"HTTP_IF_NONE_MATCH": headers["ETag"]})[0] == 304
    assert call(snapshot, "/api/v1/rattle/texts", "x=1")[0] == 400


def test_rule_detail_cases_are_bounded(snapshot):
    rule = data(snapshot, "/api/v1/rattle/rules/replay_producer")
    assert rule["case_count"] == 128 and len(rule["cases"]) == 64


@pytest.mark.parametrize("path,status", [("/api/v1/rattle/rules/no_such_rule", 404),
                                         ("/api/v1/rattle/rules/Bad-Name", 400),
                                         ("/api/v1/rattle/rules/", 400),
                                         ("/api/v1/rattle/extra", 404)])
def test_unknown_rule_uses_the_usual_error_body(snapshot, path, status):
    code, headers, body = call(snapshot, path)
    payload = json.loads(body)
    assert code == status and headers["Cache-Control"] == "no-store"
    assert set(payload) == {"schema_version", "snapshot_revision", "error"}


def test_coverage_gains_three_rattle_facets(snapshot, schemas):
    status, _, body = call(snapshot, "/api/v1/coverage")
    validate(schemas, "CoverageResponse", json.loads(body))
    presence = json.loads(body)["data"]["component_presence"]
    assert presence["rattle_contracts"]["numerator"] == 88 and presence["rattle_contracts"]["record_count"] == 824
    assert presence["rattle_values"]["numerator"] == 88 and presence["rattle_values"]["record_count"] == 99
    both = presence["rattle_replay_both_backends"]
    assert (both["numerator"], both["denominator"]) == (84, 88)
    assert not set(REPLAY_LIMITED) & set(both["component_ids"])
    assert json.loads(body)["data"]["whole_claim_coverage"]["status"] == "not_exhaustively_mapped"
    assert json.loads(snapshot.overview)["data"]["coverage"] == json.loads(body)["data"]


@pytest.mark.parametrize("attack", ["count", "kind_count", "text", "owner", "replay", "end_to_end", "extra",
                                    "check_fact", "check_missing", "value_name",
                                    "helper_text", "helper_missing", "function_count", "function_rule"])
def test_altered_rattle_section_fails_closed(raw, attack):
    index = copy.deepcopy(raw)
    section = index["rattle"]
    component = section["components"]["agent_benchmark_integrity_anti_gaming_replay"]
    if attack == "count":
        section["totals"]["component_contracts"] += 1
    elif attack == "kind_count":
        section["kinds"][0]["count"] = 175
    elif attack == "text":
        detail = section["rule_details"]["benchmark_citations_ok"]["contract_text"]
        detail["text"] = detail["text"].replace("leb 3", "leb 2")
    elif attack == "owner":
        section["rule_details"]["benchmark_citations_ok"]["owner"]["id"] = "agent_closeout_faithfulness_audit"
    elif attack == "replay":
        section["replay_limited"] = section["replay_limited"][:3]
    elif attack == "end_to_end":
        component["proved_end_to_end"] = True
    elif attack == "check_fact":
        section["checks"][1]["facts"]["rejected_with_body_true"] = 750
    elif attack == "check_missing":
        section["checks"].pop()
    elif attack == "value_name":
        section["shared"][0]["rules"][0]["value_names"] = {"body_scan_clear": {"0": "NO", "1": "YES"}}
    elif attack == "helper_text":
        helper = section["helpers"]["saturating_add"]
        helper["text"] = helper["text"].replace("base + added\n", "base\n")
    elif attack == "helper_missing":
        section["rule_details"]["packed_total"].pop("helper_refs")
    elif attack == "function_count":
        component["functions"].pop()
    elif attack == "function_rule":
        next(row for row in component["functions"] if "contracts" in row)["contracts"] = ["no_such_rule"]
    else:
        section["score"] = 1
    with pytest.raises(ValueError):
        api.ComponentSnapshot(index)


def test_index_without_rattle_still_serves(raw):
    index = copy.deepcopy(raw)
    index.pop("rattle")
    snapshot = api.ComponentSnapshot(index)
    assert "rattle" not in json.loads(snapshot.overview)["data"]
    assert call(snapshot, "/api/v1/rattle")[0] == 404
    assert call(snapshot, "/api/v1/rattle/texts")[0] == 404


def test_builder_reproduces_the_retained_section(raw):
    from microcosm_core.projections.component_rattle_index import build_rattle_section
    assert json.loads(json.dumps(build_rattle_section(ROOT), sort_keys=True)) == raw["rattle"]


def test_rule_index_lists_every_rule_with_its_claim(snapshot):
    listing = data(snapshot, "/api/v1/rattle")
    rows = listing["rule_index"]
    assert len(rows) == 877 and len({row["name"] for row in rows}) == 877
    assert all(set(row) == {"name", "kind", "owner_type", "owner_id", "symbol", "claim", "in_ordinary_replay", "question"}
               for row in rows)
    components = [row["owner_id"] for row in rows if row["owner_type"] == "component"]
    assert components == sorted(components) and len(components) == 824
    assert rows[824:] and all(row["owner_type"] == "shared" for row in rows[824:])
    assert [row["owner_id"] for row in rows[824:]] == [host["host_id"] for host in listing["shared"]
                                                      for _ in host["rule_names"]]
    hits = [row["name"] for row in rows if "token estimate" in (row["claim"] + " " + (row["symbol"] or "")).lower()]
    assert "recipe_round_up_token_groups" in hits
    detail = data(snapshot, "/api/v1/components/provider_context_recipe_budget_policy")["rattle"]["rules"]
    assert all(rule["claim"] and "symbol" in rule for rule in detail)
    assert "rule_index" not in json.loads(snapshot.map_overview)["data"]["rattle"]
    assert "rule_index" not in json.loads(snapshot.overview)["data"]["rattle"]


def test_cases_origin_says_where_examples_come_from(snapshot):
    producer = data(snapshot, "/api/v1/rattle/rules/replay_producer")
    assert producer["cases_origin"] == "exhaustive" and "128 rows" in producer["cases_note"]
    value = data(snapshot, "/api/v1/rattle/rules/recipe_round_up_token_groups")
    assert value["cases_origin"] == "authored_examples" and "formal/rattle/values.json" in value["cases_note"]
    assert "replay run" in value["cases_note"]
    predicate = data(snapshot, "/api/v1/rattle/rules/"
                     "body_agent_benchmark_integrity_anti_gaming_replay_cached_bundle_schema_matches")
    assert predicate["cases_origin"] == "projected_python_examples"
    assert "Python examples listed for this contract" in predicate["cases_note"]
    assert "python_cases" not in predicate["cases_note"]
    assert "formal/rattle/bodies.json" in predicate["python_cases_note"]
    assert data(snapshot, "/api/v1/rattle/rules/packed_total")["cases_origin"] == "checker_examples"
    rows = data(snapshot, "/api/v1/rattle")["rule_index"]
    for row in rows[::40]:
        detail = data(snapshot, "/api/v1/rattle/rules/" + row["name"])
        assert detail["cases_note"].endswith(".") and "\u2014" not in detail["cases_note"]
        assert ("python_cases_note" in detail) == (detail["kind"] == "predicates")


def test_fixture_examples_are_python_text_and_no_authority_field_is_true(raw, snapshot, schemas):
    """A fixture that sets an authority field to true reaches the index only as Python text."""
    name = "body_certificate_kernel_execution_lab_evolve_reports_source_mutation"
    status, _, body = call(snapshot, "/api/v1/rattle/rules/" + name)
    assert status == 200
    validate(schemas, "RattleRuleDetailResponse", json.loads(body))
    cases = json.loads(body)["data"]["python_cases"]
    fixture = [case for case in cases if "fixture" in case]
    assert fixture == [{"arguments": ["{'source_mutation_authorized': True}"], "result": True, "fixture": {
        "name": "evolve_certificate_mutates_source", "select": [], "field": "source_mutation_authorized",
        "value_python": "True",
        "source": "fixtures/first_wave/certificate_kernel_execution_lab/input/evolve_certificate_mutates_source.json"}}]
    fixture_rules = sorted(rule for rule, detail in raw["rattle"]["rule_details"].items()
                           if any("fixture" in case for case in detail.get("python_cases", [])))
    assert fixture_rules == [name, "body_provider_context_recipe_budget_policy_recipe_claims_provider_calls"]
    encoded = json.dumps(raw["rattle"], indent=2)
    for field in component_rattle.AUTHORITY_FIELDS:
        assert f'"{field}": true' not in encoded
    index = copy.deepcopy(raw)
    detail = index["rattle"]["rule_details"][name]
    detail["python_cases"] = [{"arguments": [{"source_mutation_authorized": True}], "result": True}
                              if "fixture" in case else case for case in detail["python_cases"]]
    with pytest.raises(ValueError, match="authority field"):
        api.ComponentSnapshot(index)
