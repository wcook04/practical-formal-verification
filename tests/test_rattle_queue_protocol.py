from __future__ import annotations

from contextlib import closing
from pathlib import Path
import sqlite3

import pytest

from microcosm_core.engine_room import metabolism_runtime as queue


NOW = "2026-12-21T12:00:00+00:00"
PAST = "2026-12-21T11:59:59+00:00"
FUTURE = "2026-12-21T12:00:01+00:00"


def _job(conn: sqlite3.Connection, key: str, **fields) -> dict:
    job, inserted = queue.enqueue_job(
        conn, kind="fixture", idempotency_key=key, now=PAST, **fields
    )
    assert inserted
    return job


def test_claim_applies_priority_readiness_and_all_lease_effects(tmp_path: Path) -> None:
    with closing(queue.connect(tmp_path / "claims.sqlite")) as conn:
        waiting = _job(conn, "waiting", priority=0, not_before=FUTURE)
        queued = _job(conn, "queued", priority=10)
        recoverable = _job(conn, "recoverable", priority=9, not_before=NOW)
        queue.update_job_state(conn, recoverable["id"], state=queue.JOB_RECOVERABLE)

        claimed = queue.claim_next_job(conn, owner="worker", lease_seconds=-1, now=NOW)

        assert claimed["id"] == recoverable["id"]
        assert claimed["state"] == queue.JOB_CLAIMED
        assert claimed["claim_owner"] == "worker"
        assert claimed["claim_expires_at"] == PAST
        assert claimed["attempts"] == 1
        assert claimed["updated_at"] == NOW
        assert queue.claim_next_job(conn, owner="other", now=NOW)["id"] == queued["id"]
        assert queue.claim_next_job(conn, owner="other", now=NOW) == {}
        assert queue.fetch_job(conn, waiting["id"])["state"] == queue.JOB_QUEUED


@pytest.mark.parametrize(
    ("finalize", "code", "state"),
    [
        (False, -5, queue.JOB_RUNNING),
        (True, 0, queue.JOB_COMPLETED),
        (True, -(2**63), queue.JOB_FAILED),
        (True, "0", queue.JOB_FAILED),
    ],
)
def test_launch_and_completion_apply_the_selected_writes(
    tmp_path: Path, finalize: bool, code: int | str, state: str
) -> None:
    with closing(queue.connect(tmp_path / "completion.sqlite")) as conn:
        job = _job(conn, "task")
        queue.claim_next_job(conn, owner="worker", now=NOW)
        run = queue.start_run(conn, job["id"], log_path="logs/fixture.log", now=NOW)
        assert run["started_at"] == NOW
        assert run["log_path"] == "logs/fixture.log"
        assert queue.fetch_job(conn, job["id"])["state"] == queue.JOB_RUNNING
        assert queue.complete_run(conn, "missing", returncode=0, finalize_job=True) == {}

        completed = queue.complete_run(
            conn, run["id"], returncode=code, finalize_job=finalize, now=FUTURE
        )

        assert completed["completed_at"] == FUTURE
        assert completed["returncode"] == int(code)
        assert queue.fetch_job(conn, job["id"])["state"] == state
        assert queue.latest_run_for_job(conn, job["id"]) == completed


def test_wrong_decision_can_withhold_claim_launch_and_finalization_writes(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    real = queue.decide
    with closing(queue.connect(tmp_path / "wrong.sqlite")) as conn:
        job = _job(conn, "task")
        monkeypatch.setattr(queue, "decide", lambda *args: 0)
        assert queue.claim_next_job(conn, owner="worker", now=NOW) == {}
        assert queue.fetch_job(conn, job["id"]) == job
        assert queue.start_run(conn, job["id"], now=NOW) == {}
        assert queue.latest_run_for_job(conn, job["id"]) == {}

        monkeypatch.setattr(queue, "decide", real)
        run = queue.start_run(conn, job["id"], now=NOW)
        monkeypatch.setattr(queue, "decide", lambda *args: 1)
        completed = queue.complete_run(
            conn, run["id"], returncode=0, finalize_job=True, now=FUTURE
        )
        assert completed["completed_at"] == FUTURE
        assert queue.fetch_job(conn, job["id"])["state"] == queue.JOB_RUNNING


def test_run_writes_rollback_on_failure_without_ending_the_caller_transaction(
    tmp_path: Path,
) -> None:
    with closing(queue.connect(tmp_path / "rollback.sqlite")) as conn:
        job = _job(conn, "task")
        conn.execute(
            """
            CREATE TRIGGER block_running BEFORE UPDATE OF state ON jobs
            WHEN NEW.state = 'running'
            BEGIN
                SELECT RAISE(ABORT, 'start rejected');
            END
            """
        )
        conn.execute("BEGIN")
        queue.update_job_state(conn, job["id"], state=queue.JOB_CLAIMED, now=NOW)

        with pytest.raises(sqlite3.IntegrityError, match="start rejected"):
            queue.start_run(conn, job["id"], now=NOW)
        assert conn.in_transaction
        assert queue.latest_run_for_job(conn, job["id"]) == {}
        assert queue.fetch_job(conn, job["id"])["state"] == queue.JOB_CLAIMED
        conn.rollback()
        assert queue.fetch_job(conn, job["id"])["state"] == queue.JOB_QUEUED

        conn.execute("DROP TRIGGER block_running")
        run = queue.start_run(conn, job["id"], now=NOW)
        conn.execute(
            """
            CREATE TRIGGER block_completion BEFORE UPDATE OF state ON jobs
            WHEN NEW.state = 'completed'
            BEGIN
                SELECT RAISE(ABORT, 'completion rejected');
            END
            """
        )
        with pytest.raises(sqlite3.IntegrityError, match="completion rejected"):
            queue.complete_run(conn, run["id"], returncode=0, finalize_job=True, now=FUTURE)
        assert queue.latest_run_for_job(conn, job["id"]) == run
        assert queue.fetch_job(conn, job["id"])["state"] == queue.JOB_RUNNING


def test_concurrent_claim_keeps_the_new_owner_and_attempt_count(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    db = tmp_path / "competing.sqlite"
    with closing(queue.connect(db)) as conn, closing(queue.connect(db)) as competing:
        job = _job(conn, "task")
        real = queue.decide

        def competing_claim(name: str, *facts: bool | int):
            competing.execute(
                """
                UPDATE jobs SET state = ?, claim_owner = ?, claim_expires_at = ?, attempts = 1
                WHERE id = ?
                """,
                (queue.JOB_CLAIMED, "other-worker", FUTURE, job["id"]),
            )
            return real(name, *facts)

        monkeypatch.setattr(queue, "decide", competing_claim)
        with pytest.raises(sqlite3.OperationalError) as exc:
            queue.claim_next_job(conn, owner="worker", now=NOW)
        assert exc.value.sqlite_errorcode == sqlite3.SQLITE_BUSY_SNAPSHOT
        assert not conn.in_transaction
        current = queue.fetch_job(conn, job["id"])
        assert (current["state"], current["claim_owner"], current["attempts"]) == (
            queue.JOB_CLAIMED, "other-worker", 1
        )


def test_start_preserves_sqlite_foreign_keys_and_legacy_state_path(tmp_path: Path) -> None:
    with closing(queue.connect(tmp_path / "legacy.sqlite")) as conn:
        with pytest.raises(sqlite3.IntegrityError, match="FOREIGN KEY"):
            queue.start_run(conn, "missing-job", now=NOW)
        assert conn.execute("SELECT count(*) FROM runs").fetchone()[0] == 0

        job = _job(conn, "extension")
        queue.update_job_state(conn, job["id"], state="extension-state", now=NOW)
        assert queue.start_run(conn, job["id"], now=NOW)["job_id"] == job["id"]
        assert queue.fetch_job(conn, job["id"])["state"] == queue.JOB_RUNNING


@pytest.mark.parametrize("isolation", ["", "DEFERRED", "IMMEDIATE", "EXCLUSIVE"])
def test_legacy_implicit_writes_remain_owned_by_the_caller(
    tmp_path: Path, isolation: str
) -> None:
    db = tmp_path / "legacy-transaction.sqlite"
    with closing(queue.connect(db)) as observer, closing(
        sqlite3.connect(db, isolation_level=isolation)
    ) as conn:
        conn.row_factory = sqlite3.Row
        job = _job(observer, "task")
        job_id = job["id"]

        assert queue.claim_next_job(conn, owner="worker", now=NOW)["state"] == queue.JOB_CLAIMED
        assert conn.in_transaction
        assert queue.fetch_job(observer, job_id) == job
        conn.rollback()
        assert queue.fetch_job(conn, job_id) == job

        run = queue.start_run(conn, job_id, now=NOW)
        assert conn.in_transaction
        assert queue.latest_run_for_job(observer, job_id) == {}
        conn.rollback()
        assert queue.latest_run_for_job(conn, job_id) == {}
        assert queue.fetch_job(conn, job_id) == job

        pending = queue.start_run(observer, job_id, now=NOW)
        assert queue.complete_run(
            conn, pending["id"], returncode=0, finalize_job=True, now=FUTURE
        )["completed_at"] == FUTURE
        assert conn.in_transaction
        assert queue.latest_run_for_job(observer, job_id) == pending
        conn.rollback()
        assert queue.latest_run_for_job(conn, job_id) == pending
        assert queue.fetch_job(conn, job_id)["state"] == queue.JOB_RUNNING
        assert run["id"] != pending["id"]


def test_legacy_noop_and_failed_write_leave_no_transaction(tmp_path: Path) -> None:
    db = tmp_path / "legacy-noop.sqlite"
    with closing(queue.connect(db)) as observer, closing(sqlite3.connect(db)) as conn:
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        waiting = _job(observer, "waiting", not_before=FUTURE)

        assert queue.claim_next_job(conn, owner="worker", now=NOW) == {}
        assert not conn.in_transaction
        assert queue.complete_run(conn, "missing", returncode=0, now=NOW) == {}
        assert not conn.in_transaction
        with pytest.raises(sqlite3.IntegrityError, match="FOREIGN KEY"):
            queue.start_run(conn, "missing-job", now=NOW)
        assert not conn.in_transaction
        assert queue.fetch_job(conn, waiting["id"]) == waiting


@pytest.mark.skipif(
    not hasattr(sqlite3, "LEGACY_TRANSACTION_CONTROL"),
    reason="Explicit sqlite3 autocommit control requires Python 3.12",
)
def test_explicit_autocommit_with_legacy_isolation_setting_commits_write(tmp_path: Path) -> None:
    db = tmp_path / "explicit-autocommit.sqlite"
    with closing(queue.connect(db)) as observer, closing(
        sqlite3.connect(db, autocommit=True, isolation_level="IMMEDIATE")
    ) as conn:
        conn.row_factory = sqlite3.Row
        job = _job(observer, "task")

        assert queue.claim_next_job(conn, owner="worker", now=NOW)["state"] == queue.JOB_CLAIMED
        assert not conn.in_transaction
        conn.rollback()
        assert queue.fetch_job(observer, job["id"])["state"] == queue.JOB_CLAIMED
