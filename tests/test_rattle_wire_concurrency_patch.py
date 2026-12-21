"""The preserved source bodies must agree with the live Rattle decisions."""

from pathlib import Path

from microcosm_core.organs import batch6_unsurfaced_primitives_capsule as batch6
from microcosm_core.organs import batch8_tools_tail_primitives_capsule as batch8


ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "fixtures" / "first_wave"


def test_concurrency_exercise_blocks_when_the_path_rule_disagrees(monkeypatch):
    fixtures = FIXTURES / batch6.ORGAN_ID / "input"
    source_manifest = batch6.validate_source_manifest(fixtures, batch6.SPEC, public_root=ROOT)
    modules = batch6._module_rows(source_manifest, public_root=ROOT)
    real_decide = batch6.decide
    calls = []

    def record(name, *args):
        answer = real_decide(name, *args)
        if name == "scoped_paths_overlap":
            calls.append((args, answer))
        return answer

    monkeypatch.setattr(batch6, "decide", record)
    exercise = "idea_microcosm_concurrency_guard"
    correct = batch6._run_source_exercise(exercise, modules, ROOT)
    assert correct["status"] == "pass"
    assert correct["parent_child_overlap"] is True
    assert correct["sibling_overlap"] is False
    assert correct["normalized_path_count"] == 1
    assert calls == [
        ((False, False, True), True), ((False, False, False), False),
        ((False, True, False), True), ((True, False, False), True),
        ((False, False, False), False),
    ]

    def admit_siblings(name, *args):
        if name == "scoped_paths_overlap" and not any(args):
            return True
        return real_decide(name, *args)

    monkeypatch.setattr(batch6, "decide", admit_siblings)
    wrong = batch6._run_source_exercise(exercise, modules, ROOT)
    assert wrong == {**correct, "status": "blocked"}


def test_json_patch_exercise_blocks_when_the_root_rule_disagrees(monkeypatch):
    fixtures = FIXTURES / batch8.ORGAN_ID / "input"
    modules = batch8._source_rows(fixtures, ROOT)
    real_decide = batch8.decide
    calls = []

    def record(name, *args):
        answer = real_decide(name, *args)
        if name == "accept_root_patch":
            calls.append((args, answer))
        return answer

    monkeypatch.setattr(batch8, "decide", record)
    correct = batch8._exercise_version_committer(modules, ROOT)
    assert correct["status"] == "pass"
    assert correct["patched_document"] == {
        "profile": {"name": "Microcosm", "meta": {"kind": "fixture"}},
        "events": [{"id": "E1"}],
    }
    assert correct["scalar_traversal_refused"] is True
    assert calls == [
        ((True, True), True), ((True, False), False),
        ((False, True), False), ((False, False), False),
    ]

    def admit_array_merge(name, *args):
        if name == "accept_root_patch" and args == (True, False):
            return True
        return real_decide(name, *args)

    monkeypatch.setattr(batch8, "decide", admit_array_merge)
    wrong = batch8._exercise_version_committer(modules, ROOT)
    assert wrong == {**correct, "status": "blocked"}
