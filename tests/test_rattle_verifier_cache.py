from importlib import import_module
import json
import os

import pytest

from microcosm_core.organs import verifier_lab_kernel as kernel


def _write(path, payload):
    path.write_text(json.dumps(payload), encoding="utf-8")


def _reject_rule(monkeypatch, module, rule):
    original = module.decide

    def decide(name, *facts):
        result = original(name, *facts)
        return False if name == rule else result

    monkeypatch.setattr(module, "decide", decide)


class CacheMiss(Exception):
    pass


def _stop_at_cache_miss(*args, **kwargs):
    raise CacheMiss


@pytest.mark.parametrize("exported", [False, True], ids=["fixture", "bundle"])
def test_kernel_cache_gate_controls_public_reuse(tmp_path, monkeypatch, exported):
    dependency = tmp_path / "packet.json"
    _write(dependency, {})
    command = "validate public fixture"
    payload = {"command": command, "status": kernel.PASS}
    if exported:
        run = kernel.run_kernel_bundle
        arguments = {"command": command}
        result = tmp_path / kernel.BUNDLE_RESULT_NAME
        mode = "exported_verifier_lab_kernel_bundle"
        rule = "check_verifier_kernel_bundle_cache_identity"
        payload.update(
            schema_version=f"{mode}_validation_result_v1",
            source_open_body_imports={"status": kernel.PASS, "body_material_count": 1},
        )
        monkeypatch.setattr(kernel, "_kernel_bundle_dependency_paths", lambda _: [dependency])
        monkeypatch.setattr(kernel, "validate_source_module_imports", _stop_at_cache_miss)
    else:
        run = kernel.run
        acceptance = tmp_path / "acceptance.json"
        arguments = {"command": command, "acceptance_out": acceptance}
        result = tmp_path / kernel.RESULT_NAME
        mode = "first_wave_fixture"
        rule = "check_verifier_kernel_fixture_cache_identity"
        companions = (
            tmp_path / kernel.BOARD_NAME,
            tmp_path / kernel.VALIDATION_RECEIPT_NAME,
            acceptance,
        )
        for path in companions:
            _write(path, {})
        public_root = kernel._public_root_for_path(tmp_path)
        payload.update(
            schema_version="verifier_lab_kernel_result_receipt_v1",
            receipt_paths=kernel._public_receipt_paths(
                [
                    kernel._display(path, public_root=public_root)
                    for path in (result, *companions)
                ]
            ),
        )
        monkeypatch.setattr(kernel, "_fixture_dependency_paths", lambda _: [dependency])
        monkeypatch.setattr(kernel, "_build_result", _stop_at_cache_miss)

    payload["input_mode"] = mode
    _write(result, payload)
    os.utime(dependency, (100, 100))
    os.utime(result, (200, 200))
    assert run(tmp_path, tmp_path, **arguments)["cache_status"] == "fresh_receipt_reused"

    with pytest.raises(CacheMiss):
        run(tmp_path, tmp_path, **{**arguments, "command": "different public invocation"})

    with monkeypatch.context() as patch:
        _reject_rule(patch, kernel, rule)
        with pytest.raises(CacheMiss):
            run(tmp_path, tmp_path, **arguments)

    os.utime(dependency, (300, 300))
    with pytest.raises(CacheMiss):
        run(tmp_path, tmp_path, **arguments)


@pytest.mark.parametrize(
    ("organ", "cache_function", "fields"),
    [
        (
            "sleeper_memory_poisoning_quarantine_replay",
            "_fresh_quarantine_bundle_receipt",
            ("exported_sleeper_memory_poisoning_bundle", "public review"),
        ),
        ("standards_meta_diagnostics", "_fresh_bundle_receipt", None),
        ("tool_server_pressure_inventory", "_fresh_bundle_receipt", None),
        (
            "undeclared_library_prior_symbol_classifier",
            "_fresh_symbol_classifier_bundle_receipt",
            ("exported_symbol_classifier_bundle", "public symbol review"),
        ),
        (
            "world_model_projection_drift_control_room",
            "_fresh_drift_control_bundle_receipt",
            ("exported_projection_drift_control_bundle", "public drift review"),
        ),
    ],
)
def test_bundle_cache_rejects_changed_or_missing_dependencies(
    tmp_path, monkeypatch, organ, cache_function, fields
):
    module = import_module(f"microcosm_core.organs.{organ}")
    saved = {"freshness_basis": {"basis_digest": "public-input-v1"}}
    kwargs = {}
    if fields:
        mode, command = fields
        saved.update(
            schema_version=f"{mode}_validation_result_v1",
            input_mode=mode,
            organ_id=module.ORGAN_ID,
            status=module.PASS,
            command=command,
        )
        kwargs["command"] = command
    _write(tmp_path / module.BUNDLE_RESULT_NAME, saved)
    current = {"basis_digest": "public-input-v1", "missing_path_count": 0}
    monkeypatch.setattr(module, "_freshness_basis", lambda *args, **kwargs: current)
    cache = getattr(module, cache_function)

    assert cache(tmp_path, tmp_path, **kwargs)["receipt_reused"] is True
    current["basis_digest"] = "public-input-v2"
    assert cache(tmp_path, tmp_path, **kwargs) is None
    current.update(basis_digest="public-input-v1", missing_path_count=1)
    assert cache(tmp_path, tmp_path, **kwargs) is None


def test_kernel_route_gate_checks_component_and_pattern_coverage(monkeypatch):
    component = "public_test_component"
    specs = [{"organ_id": component}]
    submission = {
        "source_sha256": "sha256:" + "0" * 64,
        "component_map": [{"component_organ_id": component}],
        "foundation_route": {
            "route_id": kernel.EXPECTED_PROOF_LAB_ROUTE_ID,
            "available_pattern_ids": sorted(kernel.EXPECTED_ROUTE_PATTERN_IDS),
            "substrate_ref_sample": ["receipts/public-route.json"],
        },
    }

    def check(component_specs):
        return kernel._validate_proof_lab_route(
            submission, component_specs=component_specs, require_route=True
        )

    assert check(specs)["status"] == kernel.PASS
    missing = check([])
    assert missing["status"] == "blocked"
    assert missing["error_codes"] == ["VERIFIER_LAB_PROOF_ROUTE_COMPONENT_MISSING"]
    _reject_rule(monkeypatch, kernel, "admit_verifier_kernel_route")
    rejected = check(specs)
    assert rejected["status"] == "blocked"
    assert not rejected["error_codes"]


def test_kernel_component_stack_uses_result_status(tmp_path, monkeypatch):
    component = "public_test_component"
    status = kernel.PASS

    def fixture_runner(input_path, target, *, acceptance_out, command):
        acceptance_out.parent.mkdir(parents=True, exist_ok=True)
        _write(acceptance_out, {"status": status})
        return {"status": status, "receipt_paths": ["receipts/public-component.json"]}

    monkeypatch.setattr(kernel, "DEFAULT_COMPONENT_INPUTS", [])
    monkeypatch.setattr(kernel, "COMPONENT_RUNNERS", {component: {"fixture": fixture_runner}})
    packet = {"component_inputs": [{"organ_id": component}]}

    def check():
        return kernel._run_component_stack(
            packet, input_dir=tmp_path, out_dir=tmp_path, command="public test"
        )

    assert check()["status"] == kernel.PASS
    status = "blocked"
    assert check()["status"] == "blocked"
    status = kernel.PASS
    _reject_rule(monkeypatch, kernel, "accept_executed_verifier_components")
    assert check()["status"] == "blocked"


@pytest.mark.parametrize(
    ("organ", "mode"),
    [
        ("spatial_world_model_counterfactual_simulation_replay", "exported_spatial_world_model_simulation_bundle"),
        ("tactic_portfolio_availability_probe", "exported_tactic_portfolio_availability_bundle"),
        ("verifier_lab_execution_spine", "exported_verifier_lab_execution_spine_bundle"),
    ],
)
def test_cached_bundle_identity_and_freshness(tmp_path, monkeypatch, organ, mode):
    module = import_module(f"microcosm_core.organs.{organ}")
    dependency = tmp_path / "evidence.json"
    _write(dependency, {})
    os.utime(dependency, (100, 100))
    basis = {"digest": "public-observation"}
    command = "check public bundle"
    receipt = tmp_path / module.BUNDLE_RESULT_NAME
    payload = dict(schema_version=f"{mode}_validation_result_v1", status="pass",
                   command=command, organ_id=organ, input_mode=mode, freshness_basis=basis)
    if organ != "spatial_world_model_counterfactual_simulation_replay":
        monkeypatch.setattr(module, "_input_paths", lambda *args, **kwargs: [dependency])

    def read():
        if organ == "spatial_world_model_counterfactual_simulation_replay":
            return module._fresh_spatial_simulation_bundle_receipt(receipt, basis, command=command)
        if organ == "tactic_portfolio_availability_probe":
            return module._fresh_availability_bundle_receipt(tmp_path, tmp_path, command=command)
        return module._fresh_bundle_receipt(input_dir=tmp_path, result_path=receipt,
                                            public_root=tmp_path, command=command)

    _write(receipt, dict(payload, organ_id="other"))
    assert read() is None
    _write(receipt, payload)
    os.utime(receipt, (200, 200))
    assert read()["organ_id"] == organ
    basis["digest"] = "changed"
    os.utime(dependency, (300, 300))
    assert read() is None
