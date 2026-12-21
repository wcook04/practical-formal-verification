from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Any

import pytest

from microcosm_core import runtime_shell


MICROCOSM_ROOT = Path(__file__).resolve().parents[1]
TRACKED_RUNTIME_RECEIPTS = (MICROCOSM_ROOT / "receipts/runtime_shell").resolve(
    strict=False
)

# Organ validators import bundled .py modules from examples/**/source_modules;
# without this, every suite run regenerates untracked __pycache__ inside the
# committed export bundles. Suppress bytecode writes for the in-process suite
# and (via inherited env) for every CLI subprocess the tests spawn.
sys.dont_write_bytecode = True
os.environ.setdefault("PYTHONDONTWRITEBYTECODE", "1")


def pytest_configure(config: pytest.Config) -> None:
    basetemp = getattr(config.option, "basetemp", None)
    if basetemp:
        Path(basetemp).parent.mkdir(parents=True, exist_ok=True)


def _is_tracked_runtime_receipt(path: Path) -> bool:
    try:
        path.resolve(strict=False).relative_to(TRACKED_RUNTIME_RECEIPTS)
    except ValueError:
        return False
    return True


@pytest.fixture(autouse=True)
def keep_tracked_runtime_shell_receipts_read_only(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    original_write_json_atomic = runtime_shell.write_json_atomic

    def write_json_atomic(path: Path, payload: dict[str, Any]) -> None:
        if _is_tracked_runtime_receipt(Path(path)):
            return
        original_write_json_atomic(path, payload)

    monkeypatch.setattr(runtime_shell, "write_json_atomic", write_json_atomic)


# A standalone export (`microcosm_core.release_export`) replaces each withheld
# private source body with a short stub. These are the three stub shapes it
# writes; a test that reads one of those bodies cannot run in the export.
WITHHELD_STUB_SCHEMA = "microcosm_withheld_private_source_stub_v1"
WITHHELD_STUB_HEADING = "Public Plectis compatibility stub for a withheld private source module."


def _is_withheld_stub(path: Path) -> bool:
    try:
        text = path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        return False
    if path.suffix == ".py":
        lines = text.splitlines()
        return "PUBLIC_MICROCOSM_STUB = True" in lines and any(
            line.startswith("WITHHELD_PRIVATE_SOURCE_REF = ") for line in lines
        )
    if path.suffix == ".json":
        try:
            import json

            payload = json.loads(text)
        except ValueError:
            return False
        return isinstance(payload, dict) and payload.get("schema_version") == WITHHELD_STUB_SCHEMA
    return text.startswith(WITHHELD_STUB_HEADING + "\n")


def withheld_export_sources(*paths: Path) -> list[str]:
    """Return the given source files (or files under given directories) that are
    absent or are a standalone export's withheld-source stub, relative to the root."""
    found = []
    for path in paths:
        files = sorted(p for p in path.rglob("*") if p.is_file()) if path.is_dir() else [path]
        for file in files:
            if not file.exists() or _is_withheld_stub(file):
                try:
                    found.append(file.relative_to(MICROCOSM_ROOT).as_posix())
                except ValueError:
                    found.append(file.as_posix())
    return found


def skip_if_withheld_in_export(*paths: Path) -> None:
    """Skip only when a file this test reads is withheld from this standalone export."""
    withheld = withheld_export_sources(*paths)
    if withheld:
        pytest.skip(
            "standalone export withholds the source this test reads: "
            + ", ".join(withheld[:3])
            + (f" and {len(withheld) - 3} more" if len(withheld) > 3 else "")
        )
