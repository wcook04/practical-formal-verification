from __future__ import annotations

import sqlite3
from contextlib import closing
from pathlib import Path

import pytest

from microcosm_core.engine_room import metabolism_runtime as queue


NOW = "2026-12-21T12:00:00+00:00"
PAST = "2026-12-21T11:59:59+00:00"
FUTURE = "2026-12-21T12:00:01+00:00"


def _job(conn: sqlite3.Connection, ident: str, state: str, expiry: object) -> str:
    job, inserted = queue.enqueue_job(conn, kind="fixture", idempotency_key=ident, now=PAST)
    assert inserted
    conn.execute(
        "UPDATE jobs SET state = ?, claim_owner = ?, claim_expires_at = ? WHERE id = ?",
        (state, "fixture-worker", expiry, job["id"]),
    )
    return job["id"]


def _rows(conn: sqlite3.Connection) -> dict[str, dict]:
    return {row["id"]: dict(row) for row in conn.execute("SELECT * FROM jobs")}


def test_recovery_uses_sqlite_ranks_and_preserves_noneligible_jobs(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    with closing(queue.connect(tmp_path / "metabolism.sqlite")) as conn:
        claimed_past = _job(conn, "past", queue.JOB_CLAIMED, PAST)
        running_past = _job(conn, "running past", queue.JOB_RUNNING, PAST)
        malformed_past = _job(conn, "malformed past", queue.JOB_CLAIMED, "!")
        _job(conn, "equal", queue.JOB_CLAIMED, NOW)
        _job(conn, "future", queue.JOB_CLAIMED, FUTURE)
        _job(conn, "missing", queue.JOB_RUNNING, None)
        _job(conn, "inactive", queue.JOB_COMPLETED, PAST)
        _job(conn, "malformed future", queue.JOB_RUNNING, "not a timestamp")
        _job(conn, "blob", queue.JOB_RUNNING, sqlite3.Binary(b"!"))
        before = _rows(conn)

        original_decide = queue.decide
        decisions = []

        def record(name: str, active: bool, has_expiry: bool, expiry_rank: int, clock_rank: int):
            result = original_decide(name, active, has_expiry, expiry_rank, clock_rank)
            assert name == "queue_lease_expired"
            decisions.append((active, has_expiry, expiry_rank, clock_rank, result))
            return result

        monkeypatch.setattr(queue, "decide", record)
        assert queue.requeue_expired_jobs(conn, now=NOW, message="lease recovered") == 3
        assert len(decisions) == len(before)
        assert any(active is False and result is False for active, _, _, _, result in decisions)
        assert any(missing is False and result is False for _, missing, _, _, result in decisions)
        assert any(expiry == clock and result is False for _, _, expiry, clock, result in decisions)
        for ident in (claimed_past, running_past, malformed_past):
            before[ident].update(
                state=queue.JOB_RECOVERABLE,
                claim_owner=None,
                claim_expires_at=None,
                last_error="lease recovered",
                updated_at=NOW,
            )
        assert _rows(conn) == before
        assert queue.requeue_expired_jobs(conn, now=NOW) == 0


@pytest.mark.parametrize("forced", [False, True])
def test_lease_decision_disagreement_aborts_recovery(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, forced: bool
) -> None:
    with closing(queue.connect(tmp_path / "metabolism.sqlite")) as conn:
        _job(conn, "past", queue.JOB_CLAIMED, PAST)
        _job(conn, "equal", queue.JOB_RUNNING, NOW)
        before = _rows(conn)
        monkeypatch.setattr(queue, "decide", lambda name, *facts: forced)

        with pytest.raises(RuntimeError, match="lease decision disagrees"):
            queue.requeue_expired_jobs(conn, now=NOW)

        assert _rows(conn) == before
        assert not conn.in_transaction


def test_recovery_rechecks_eligibility_after_trigger_renews_other_lease(tmp_path: Path) -> None:
    with closing(queue.connect(tmp_path / "metabolism.sqlite")) as conn:
        _job(conn, "first", queue.JOB_CLAIMED, PAST)
        _job(conn, "second", queue.JOB_RUNNING, PAST)
        conn.execute(
            """
            CREATE TRIGGER renew_other_lease AFTER UPDATE OF state ON jobs
            WHEN NEW.state = 'recoverable'
            BEGIN
                UPDATE jobs SET claim_expires_at = '2026-12-21T12:00:01+00:00'
                WHERE state IN ('claimed', 'running');
            END
            """
        )

        assert queue.requeue_expired_jobs(conn, now=NOW) == 1
        remaining = [row for row in _rows(conn).values() if row["state"] != queue.JOB_RECOVERABLE]
        assert [row["claim_expires_at"] for row in remaining] == [FUTURE]


def test_recovery_rolls_back_partial_updates_without_ending_caller_transaction(tmp_path: Path) -> None:
    with closing(queue.connect(tmp_path / "metabolism.sqlite")) as conn:
        first = _job(conn, "first", queue.JOB_CLAIMED, PAST)
        _job(conn, "second", queue.JOB_RUNNING, PAST)
        conn.execute(
            """
            CREATE TRIGGER reject_second_recovery BEFORE UPDATE OF state ON jobs
            WHEN NEW.state = 'recoverable'
              AND EXISTS (SELECT 1 FROM jobs WHERE state = 'recoverable')
            BEGIN
                SELECT RAISE(ABORT, 'second recovery declined');
            END
            """
        )
        conn.execute("BEGIN")
        conn.execute("UPDATE jobs SET last_error = 'caller edit' WHERE id = ?", (first,))
        before = _rows(conn)

        with pytest.raises(sqlite3.IntegrityError, match="second recovery declined"):
            queue.requeue_expired_jobs(conn, now=NOW)

        assert conn.in_transaction
        assert _rows(conn) == before
        conn.rollback()
        assert _rows(conn)[first]["last_error"] is None


def test_recovery_cannot_overwrite_a_concurrent_lease_renewal(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    db = tmp_path / "metabolism.sqlite"
    with closing(queue.connect(db)) as conn, closing(queue.connect(db)) as writer:
        ident = _job(conn, "renewed", queue.JOB_RUNNING, PAST)
        original_decide = queue.decide

        def renew_during_snapshot(name: str, *facts: bool | int):
            writer.execute("UPDATE jobs SET claim_expires_at = ? WHERE id = ?", (FUTURE, ident))
            return original_decide(name, *facts)

        monkeypatch.setattr(queue, "decide", renew_during_snapshot)
        with pytest.raises(sqlite3.OperationalError) as exc:
            queue.requeue_expired_jobs(conn, now=NOW)
        assert exc.value.sqlite_errorcode == sqlite3.SQLITE_BUSY_SNAPSHOT
        assert not conn.in_transaction
        monkeypatch.setattr(queue, "decide", original_decide)
        assert queue.requeue_expired_jobs(conn, now=NOW) == 0
        assert _rows(conn)[ident]["claim_expires_at"] == FUTURE
        assert _rows(conn)[ident]["state"] == queue.JOB_RUNNING
