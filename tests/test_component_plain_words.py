"""The reader questions and sentences: how they are read, checked, served and searched."""
from __future__ import annotations

import copy
import hashlib
import json
from pathlib import Path

import pytest

from microcosm_core import component_api_contract, component_http, component_rattle
from microcosm_core.projections.component_rattle_index import plain_words
from test_component_rattle import call, data, validate

ROOT = Path(__file__).resolve().parents[1]


def rules_of(section):
    return [row for item in [*section["components"].values(), *section["shared"]] for row in item["rules"]]


@pytest.fixture(scope="module")
def worded():
    """The saved index with a made-up question per contract and sentence per component."""
    index = json.loads((ROOT / "receipts/code_lens/code_lens_join_index_v0.json").read_text(encoding="utf-8"))
    section = index["rattle"]
    for number, row in enumerate(rules_of(section)):
        row["question"] = f"Is this made-up question number {number}?"
    for number, item in enumerate(section["components"].values()):
        item["does"] = f"Made-up sentence\u2019s number {number}."
    section["source_sha256"][component_rattle.PLAIN_WORDS] = "0" * 64
    return index


@pytest.fixture(scope="module")
def snapshot(worded):
    return component_http.ComponentSnapshot(worded)


def test_the_saved_index_has_the_words_of_the_file():
    index = json.loads((ROOT / "receipts/code_lens/code_lens_join_index_v0.json").read_text(encoding="utf-8"))
    source = (ROOT / component_rattle.PLAIN_WORDS).read_bytes()
    words, section = json.loads(source), index["rattle"]
    assert section["source_sha256"][component_rattle.PLAIN_WORDS] == hashlib.sha256(source).hexdigest()
    assert {row["name"]: row["question"] for row in rules_of(section)} == words["contracts"]
    assert {organ: item["does"] for organ, item in section["components"].items()} == words["components"]
    assert section["computations"] == words["computations"] and len(words["computations"]) == 16


def test_every_view_that_has_a_claim_has_the_question(worded, snapshot):
    schemas = component_api_contract.openapi_document()["components"]["schemas"]
    section = worded["rattle"]
    questions = {row["name"]: row["question"] for row in rules_of(section)}
    assert len(questions) == 877
    listing = data(snapshot, "/api/v1/rattle")
    assert {row["name"]: row["question"] for row in listing["rule_index"]} == questions
    assert all(row["question"] == questions[row["name"]] for host in listing["shared"] for row in host["rules"])
    texts = data(snapshot, "/api/v1/rattle/texts")["contracts"]
    assert {name: row["question"] for name, row in texts.items()} == questions
    for name in ("affinity_clock_distance", "write_transition", "accept_audio_clamp_reference"):
        rule = data(snapshot, "/api/v1/rattle/rules/" + name)
        assert rule["question"] == questions[name] and rule["claim"]
    for organ, item in section["components"].items():
        detail = json.loads(snapshot.components[organ])
        assert detail["does"] == item["does"]
        assert [row["question"] for row in detail["rattle"]["rules"]] == [row["question"] for row in item["rules"]]
    validate(schemas, "RattleRule", section["components"]["agent_route_observability_runtime"]["rules"][0])


def test_sentences_are_on_the_component_rows_and_searchable(worded, snapshot):
    components = worded["rattle"]["components"]
    for query in ("", "view=map"):
        rows = data(snapshot, "/api/v1/overview", query)["components"]
        assert {row["organ_id"]: row["does"] for row in rows} == {organ: item["does"] for organ, item in components.items()}
    # A straight and a typographic apostrophe find the same text.
    for apostrophe in ("%27", "%E2%80%99"):
        found = data(snapshot, "/api/v1/components", f"q=made-up+sentence{apostrophe}s+number+7.")["items"]
        assert [row["organ_id"] for row in found] == [list(components)[7]]
        assert found[0]["does"] == "Made-up sentence\u2019s number 7."


def test_each_dafny_computation_has_its_question_wherever_it_is_a_record(worded, snapshot):
    schemas = component_http.component_api_contract.openapi_document()["components"]["schemas"]
    questions = worded["rattle"]["computations"]
    proofs = {row["proof_id"]: questions[row["proof_id"].split("::")[-1]] for row in worded["nodes"]["proof"]}
    cores = {row["core_id"]: questions[row["core_id"]] for row in worded["explorer"]["cores"]}
    assert len(proofs) == 12 and len(cores) == 4
    for query in ("", "view=map"):
        overview = data(snapshot, "/api/v1/overview", query)
        assert {row["proof"]["proof_id"]: row["question"] for row in overview["kernels"]} == proofs
        assert {row["core_id"]: row["question"] for row in overview["cores"]} == cores
        assert all(row["proof_questions"] == [proofs[key] for key in row["proof_ids"]] for row in overview["components"])
        assert sum(len(row["proof_questions"]) for row in overview["components"]) >= 12
    for path, schema, expected in (("proofs", "Proof", proofs), ("cores", "Core", cores)):
        assert [row["question"] for row in data(snapshot, "/api/v1/" + path, "limit=50")["items"]] == [
            expected[key] for key in sorted(expected)]
        for key, question in expected.items():
            detail = data(snapshot, f"/api/v1/{path}/{key}")
            assert detail["question"] == question
            validate(schemas, schema, detail)
    for encoded in snapshot.components.values():
        assert all(row["question"] == proofs[row["proof"]["proof_id"]] for row in json.loads(encoded)["proofs"])


def test_an_index_needs_all_the_words_or_none(worded):
    validate_index = component_rattle.validate_index_rattle
    validate_index(worded)
    first = next(iter(worded["rattle"]["components"]))

    def changed(change):
        index = {**worded, "rattle": copy.deepcopy(worded["rattle"])}
        change(index["rattle"])
        return index

    def bare(section):
        del section["source_sha256"][component_rattle.PLAIN_WORDS], section["computations"]
        for row in rules_of(section):
            del row["question"]
        for item in section["components"].values():
            del item["does"]

    validate_index(changed(bare))
    for change in (lambda s: s["components"][first].pop("does"), lambda s: s["shared"][0]["rules"][0].pop("question"),
                   lambda s: s["source_sha256"].pop(component_rattle.PLAIN_WORDS),
                   lambda s: s["components"][first].update(does="x" * 111),
                   lambda s: s.pop("computations"), lambda s: s["computations"].pop("repair"),
                   lambda s: s["computations"].update(repair="No question mark"),
                   lambda s: s["shared"][0]["rules"][0].update(question="No question mark")):
        with pytest.raises(ValueError):
            validate_index(changed(change))


def test_the_builder_stops_on_a_wrong_words_file(tmp_path):
    (tmp_path / "core").mkdir()
    good = {"schema_version": component_rattle.PLAIN_WORDS_SCHEMA, "contracts": {"a": "Is it?"}, "components": {"b": "It is."},
            "computations": {"c": "Is it?"}}

    def read(value):
        text = value if isinstance(value, str) else json.dumps(value)
        (tmp_path / component_rattle.PLAIN_WORDS).write_text(text, encoding="utf-8")
        return plain_words(tmp_path, ["a"], ["b"], ["c"])

    with pytest.raises(ValueError, match="missing Rattle record: core/plain_words.json"):
        plain_words(tmp_path, ["a"], ["b"], ["c"])
    assert read(good) == good
    for problem, value in {
            "missing: a": {**good, "contracts": {}}, "missing: b": {**good, "components": {}},
            "computations missing: c": {**good, "computations": {}},
            "computations not one line": {**good, "computations": {"c": "It is."}},
            "computations unknown: z": {**good, "computations": {"c": "Is it?", "z": "Is it?"}},
            "contracts unknown: z": {**good, "contracts": {"a": "Is it?", "z": "Is it?"}},
            "at most 90": {**good, "contracts": {"a": "x" * 90 + "?"}},
            "ends in": {**good, "contracts": {"a": "It is."}},
            "at most 110": {**good, "components": {"b": "x" * 111}},
            "no straight quotation mark: a": {**good, "contracts": {"a": "Isn't it?"}},
            "no straight quotation mark: b": {**good, "components": {"b": 'It is "it".'}},
            "schema_version": {**good, "schema_version": "v2"},
            "duplicate name": '{"contracts": {"a": "Is it?", "a": "Is it so?"}}'}.items():
        with pytest.raises(ValueError, match=problem):
            read(value)
