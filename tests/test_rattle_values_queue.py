from __future__ import annotations

import sqlite3
from contextlib import closing
from pathlib import Path

import pytest

from microcosm_core.engine_room import metabolism_runtime as queue


NOW = "2026-12-21T12:00:00+00:00"
PAST = "2026-12-21T11:59:59+00:00"
FUTURE = "2026-12-21T12:00:01+00:00"


def _job(conn: sqlite3.Connection, key: str = "fixture") -> dict:
    job, inserted = queue.enqueue_job(conn, kind="fixture", idempotency_key=key, now=PAST)
    assert inserted
    return job


@pytest.mark.parametrize(
    ("prior", "expected"),
    [
        (0, 1),
        (2**32 - 2, 2**32 - 1),
        (2**32 - 1, 2**32),
        (-4, -3),
        (2**63 - 1, float(2**63)),
        ("legacy", 1),
    ],
)
def test_claim_verifies_the_persisted_attempt_with_sqlite_wide_fallback(
    tmp_path: Path, prior: int | str, expected: int | float
) -> None:
    with closing(queue.connect(tmp_path / "queue.sqlite")) as conn:
        job = _job(conn)
        conn.execute("UPDATE jobs SET attempts = ? WHERE id = ?", (prior, job["id"]))
        conn.execute("PRAGMA count_changes = ON")

        claimed = queue.claim_next_job(conn, owner=123, lease_seconds=1, now=NOW)

        assert claimed["claim_owner"] == "123"
        assert claimed["claim_expires_at"] == FUTURE
        assert claimed["attempts"] == expected
        assert type(claimed["attempts"]) is type(expected)
        assert queue.fetch_job(conn, job["id"]) == claimed


def test_wrong_proved_attempt_count_cannot_commit_a_claim(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    with closing(queue.connect(tmp_path / "queue.sqlite")) as conn:
        job = _job(conn)
        real = queue.decide

        def wrong_expected_attempts(name: str, *facts: bool | int):
            return 99 if name == "queue_attempt_after_effect" else real(name, *facts)

        monkeypatch.setattr(queue, "decide", wrong_expected_attempts)
        with pytest.raises(RuntimeError, match="Persisted queue effect.*jobs"):
            queue.claim_next_job(conn, owner="worker", now=NOW)

        assert queue.fetch_job(conn, job["id"]) == job
        assert not conn.in_transaction


def test_claim_rejects_a_trigger_that_rewrites_the_persisted_lease(tmp_path: Path) -> None:
    with closing(queue.connect(tmp_path / "queue.sqlite")) as conn:
        job = _job(conn)
        conn.execute(
            """
            CREATE TRIGGER rewrite_claim AFTER UPDATE OF state ON jobs
            WHEN NEW.state = 'claimed'
            BEGIN
                UPDATE jobs SET claim_owner = 'other' WHERE id = NEW.id;
            END
            """
        )

        with pytest.raises(RuntimeError, match="Persisted queue effect.*jobs"):
            queue.claim_next_job(conn, owner="worker", now=NOW)

        assert queue.fetch_job(conn, job["id"]) == job


@pytest.mark.parametrize("operation", ["claim", "start", "complete", "recover"])
def test_a_suppressed_job_write_rolls_back_its_entire_effect(
    tmp_path: Path, operation: str
) -> None:
    with closing(queue.connect(tmp_path / "queue.sqlite")) as conn:
        job_id = _job(conn)["id"]
        if operation == "complete":
            run = queue.start_run(conn, job_id, now=NOW)
        elif operation == "recover":
            queue.claim_next_job(conn, owner="worker", lease_seconds=-1, now=NOW)
        before_job = queue.fetch_job(conn, job_id)
        before_run = queue.latest_run_for_job(conn, job_id)
        conn.execute(
            "CREATE TRIGGER suppress_job BEFORE UPDATE OF state ON jobs "
            "BEGIN SELECT RAISE(IGNORE); END"
        )

        with pytest.raises(RuntimeError, match="unexpected number of rows"):
            if operation == "claim":
                queue.claim_next_job(conn, owner="worker", now=NOW)
            elif operation == "start":
                queue.start_run(conn, job_id, now=NOW)
            elif operation == "complete":
                queue.complete_run(conn, run["id"], returncode=-5, finalize_job=True, now=FUTURE)
            else:
                queue.requeue_expired_jobs(conn, now=NOW)

        assert queue.fetch_job(conn, job_id) == before_job
        assert queue.latest_run_for_job(conn, job_id) == before_run
        assert not conn.in_transaction


def test_launch_rolls_back_with_a_modified_persisted_run(tmp_path: Path) -> None:
    with closing(queue.connect(tmp_path / "queue.sqlite")) as conn:
        job = _job(conn)
        conn.execute(
            """
            CREATE TRIGGER modify_run AFTER INSERT ON runs
            BEGIN
                UPDATE runs SET summary_json = '{"unplanned":true}' WHERE id = NEW.id;
            END
            """
        )
        with pytest.raises(RuntimeError, match="Persisted queue effect.*runs"):
            queue.start_run(conn, job["id"], now=NOW)

        assert queue.fetch_job(conn, job["id"]) == job
        assert queue.latest_run_for_job(conn, job["id"]) == {}


def test_run_only_completion_rejects_unplanned_linked_job_change(tmp_path: Path) -> None:
    with closing(queue.connect(tmp_path / "queue.sqlite")) as conn:
        job_id = _job(conn)["id"]
        run = queue.start_run(conn, job_id, now=NOW)
        before = queue.fetch_job(conn, job_id)
        conn.execute(
            """
            CREATE TRIGGER modify_linked_job AFTER UPDATE OF completed_at ON runs
            BEGIN
                UPDATE jobs SET priority = priority + 1 WHERE id = NEW.job_id;
            END
            """
        )
        with pytest.raises(RuntimeError, match="Persisted queue effect.*jobs"):
            queue.complete_run(conn, run["id"], returncode=-5, now=FUTURE)

        assert queue.latest_run_for_job(conn, job_id) == run
        assert queue.fetch_job(conn, job_id) == before


def test_later_recovery_cannot_corrupt_a_previously_recovered_row(tmp_path: Path) -> None:
    with closing(queue.connect(tmp_path / "queue.sqlite")) as conn:
        first = _job(conn, "first")
        second = _job(conn, "second")
        for _ in range(2):
            queue.claim_next_job(conn, owner="worker", lease_seconds=-1, now=NOW)
        before = {job["id"]: queue.fetch_job(conn, job["id"]) for job in (first, second)}
        conn.execute(
            """
            CREATE TRIGGER rewrite_recovered_lease AFTER UPDATE OF state ON jobs
            WHEN NEW.state = 'recoverable'
            BEGIN
                UPDATE jobs SET claim_owner = 'other'
                WHERE state = 'recoverable' AND id != NEW.id;
            END
            """
        )
        with pytest.raises(RuntimeError, match="Persisted queue effect.*jobs"):
            queue.requeue_expired_jobs(conn, now=NOW)

        assert {job_id: queue.fetch_job(conn, job_id) for job_id in before} == before


def test_legacy_orphan_run_allows_one_direct_write_per_effect(tmp_path: Path) -> None:
    with closing(queue.connect(tmp_path / "queue.sqlite")) as conn:
        conn.execute("PRAGMA foreign_keys = OFF")
        run = queue.start_run(conn, "missing-job", log_path="log", now=NOW)
        assert run["job_id"] == "missing-job"

        completed = queue.complete_run(conn, run["id"], returncode=-(2**63), now=FUTURE, finalize_job=True)

        assert completed["returncode"] == -(2**63)
        assert completed["completed_at"] == FUTURE
        assert queue.fetch_job(conn, "missing-job") == {}


def test_bad_completion_readback_rolls_back_the_terminal_job_update(tmp_path: Path) -> None:
    with closing(queue.connect(tmp_path / "queue.sqlite")) as conn:
        job_id = _job(conn)["id"]
        run = queue.start_run(conn, job_id, now=NOW)
        before = queue.fetch_job(conn, job_id)
        conn.execute(
            """
            CREATE TRIGGER rewrite_exit_code AFTER UPDATE OF completed_at ON runs
            BEGIN
                UPDATE runs SET returncode = 0 WHERE id = NEW.id;
            END
            """
        )
        with pytest.raises(RuntimeError, match="Persisted queue effect.*runs"):
            queue.complete_run(conn, run["id"], returncode=-7, now=FUTURE, finalize_job=True)

        assert queue.latest_run_for_job(conn, job_id) == run
        assert queue.fetch_job(conn, job_id) == before


def test_wrong_proved_write_count_cannot_publish_a_run_start(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    with closing(queue.connect(tmp_path / "queue.sqlite")) as conn:
        job = _job(conn)
        real = queue.decide

        def wrong_expected_count(name: str, *facts: bool | int):
            return 1 if name == "queue_effect_row_count" else real(name, *facts)

        monkeypatch.setattr(queue, "decide", wrong_expected_count)
        with pytest.raises(RuntimeError, match="unexpected number of rows"):
            queue.start_run(conn, job["id"], now=NOW)

        assert queue.fetch_job(conn, job["id"]) == job
        assert queue.latest_run_for_job(conn, job["id"]) == {}


def test_competing_writer_cannot_change_uncommitted_completion_during_readback(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    db = tmp_path / "queue.sqlite"
    with closing(queue.connect(db)) as conn, closing(queue.connect(db)) as competing:
        job_id = _job(conn)["id"]
        pending = queue.start_run(conn, job_id, now=NOW)
        competing.execute("PRAGMA busy_timeout = 0")
        real = queue.decide
        contention = []

        def compete_after_writes(name: str, *facts: bool | int):
            if name == "queue_effect_row_count":
                assert queue.latest_run_for_job(competing, job_id) == pending
                assert queue.fetch_job(competing, job_id)["state"] == queue.JOB_RUNNING
                with pytest.raises(sqlite3.OperationalError) as exc:
                    competing.execute(
                        "UPDATE runs SET returncode = 0 WHERE id = ?", (pending["id"],)
                    )
                contention.append(exc.value.sqlite_errorcode)
            return real(name, *facts)

        monkeypatch.setattr(queue, "decide", compete_after_writes)
        completed = queue.complete_run(
            conn, pending["id"], returncode=-7, now=FUTURE, finalize_job=True
        )

        assert contention == [sqlite3.SQLITE_BUSY]
        assert completed["completed_at"] == FUTURE
        assert completed["returncode"] == -7
        assert queue.latest_run_for_job(competing, job_id) == completed
        assert queue.fetch_job(competing, job_id)["state"] == queue.JOB_FAILED


def test_direct_row_count_preserves_append_only_audit_triggers(tmp_path: Path) -> None:
    with closing(queue.connect(tmp_path / "queue.sqlite")) as conn:
        job = _job(conn)
        conn.execute("CREATE TABLE job_audit (job_id TEXT, state TEXT)")
        conn.execute(
            """
            CREATE TRIGGER note_job_state AFTER UPDATE OF state ON jobs
            BEGIN
                INSERT INTO job_audit VALUES (NEW.id, NEW.state);
            END
            """
        )

        claimed = queue.claim_next_job(conn, owner="worker", now=NOW)

        assert claimed["state"] == queue.JOB_CLAIMED
        assert [tuple(row) for row in conn.execute("SELECT job_id, state FROM job_audit")] == [
            (job["id"], queue.JOB_CLAIMED)
        ]


def test_checked_lease_recovery_commits_only_without_a_caller_transaction(
    tmp_path: Path,
) -> None:
    db = tmp_path / "queue.sqlite"
    with closing(queue.connect(db)) as observer, closing(sqlite3.connect(db)) as conn:
        conn.row_factory = sqlite3.Row
        job = _job(observer)
        queue.claim_next_job(observer, owner="worker", lease_seconds=-1, now=NOW)

        assert queue.requeue_expired_jobs(conn, now=NOW) == 1
        assert not conn.in_transaction
        assert queue.fetch_job(observer, job["id"])["state"] == queue.JOB_RECOVERABLE

        before = queue.claim_next_job(observer, owner="worker", lease_seconds=-1, now=NOW)
        conn.execute("BEGIN")
        assert queue.requeue_expired_jobs(conn, now=NOW) == 1
        assert conn.in_transaction
        assert queue.fetch_job(observer, job["id"]) == before
        conn.rollback()
        assert queue.fetch_job(conn, job["id"]) == before
