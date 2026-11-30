"""SQLite storage, seeding, and entry operations for Dihadi."""

from __future__ import annotations

import os
import sqlite3
from datetime import date, timedelta
from typing import Any

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "pending": {"confirmed", "disputed"},
    "disputed": {"pending"},
    "confirmed": {"paid"},
    "paid": set(),
}

VALID_STATUSES = {"pending", "confirmed", "disputed", "paid"}


def get_default_db_path() -> str:
    """Return the configured DB_PATH or a local SQLite path."""
    env_path = os.environ.get("DB_PATH", "").strip()
    if env_path:
        return env_path
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), "dihadi.db")


def get_connection(db_path: str) -> sqlite3.Connection:
    """Open a SQLite connection with row factory enabled."""
    parent = os.path.dirname(os.path.abspath(db_path))
    if parent:
        os.makedirs(parent, exist_ok=True)
    conn = sqlite3.connect(db_path, timeout=10.0)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: str) -> None:
    """Create tables if missing and seed demo data on first launch."""
    with get_connection(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS entries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                employer TEXT NOT NULL,
                hours REAL NOT NULL,
                amount REAL NOT NULL,
                skill TEXT NOT NULL DEFAULT '',
                transcript TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'pending',
                day TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS app_meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """
        )

        seeded = conn.execute(
            "SELECT value FROM app_meta WHERE key = 'seeded'"
        ).fetchone()
        if not seeded:
            today = date.today()
            demo_rows = [
                (
                    "Gupta",
                    8,
                    700,
                    "painter",
                    "Worked 8 hours for Gupta as a painter, 700 rupees",
                    "pending",
                    today.isoformat(),
                ),
                (
                    "Sharma",
                    8,
                    600,
                    "painter",
                    "Worked 8 hours for Sharma as a painter, 600 rupees",
                    "confirmed",
                    (today - timedelta(days=1)).isoformat(),
                ),
                (
                    "Verma",
                    6,
                    500,
                    "labourer",
                    "Worked 6 hours for Verma as a labourer, 500 rupees",
                    "paid",
                    (today - timedelta(days=2)).isoformat(),
                ),
            ]
            conn.executemany(
                """
                INSERT INTO entries (employer, hours, amount, skill, transcript, status, day)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                demo_rows,
            )
            conn.execute(
                "INSERT INTO app_meta (key, value) VALUES ('seeded', '1')"
            )
        conn.commit()


def _row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "employer": row["employer"],
        "hours": int(row["hours"]) if float(row["hours"]).is_integer() else round(float(row["hours"]), 2),
        "amount": int(row["amount"]) if float(row["amount"]).is_integer() else round(float(row["amount"]), 2),
        "skill": row["skill"],
        "transcript": row["transcript"],
        "status": row["status"],
        "day": row["day"],
    }


def list_entries(db_path: str, employer: str | None = None) -> list[dict[str, Any]]:
    """Return entries ordered newest first, optionally filtered by employer."""
    with get_connection(db_path) as conn:
        if employer and employer.strip():
            rows = conn.execute(
                """
                SELECT id, employer, hours, amount, skill, transcript, status, day
                FROM entries
                WHERE LOWER(employer) = LOWER(?)
                ORDER BY day DESC, id DESC
                """,
                (employer.strip(),),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT id, employer, hours, amount, skill, transcript, status, day
                FROM entries
                ORDER BY day DESC, id DESC
                """
            ).fetchall()
    return [_row_to_dict(r) for r in rows]


def has_duplicate_entry(db_path: str, employer: str, day: str) -> bool:
    """Check whether an entry already exists for the same employer on the same day."""
    with get_connection(db_path) as conn:
        row = conn.execute(
            """
            SELECT 1 FROM entries
            WHERE LOWER(employer) = LOWER(?) AND day = ?
            LIMIT 1
            """,
            (employer.strip(), day),
        ).fetchone()
    return row is not None


def create_entry(
    db_path: str,
    employer: str,
    hours: float,
    amount: float,
    skill: str = "",
    transcript: str = "",
    day: str | None = None,
) -> dict[str, Any]:
    """Insert a new pending work entry and return it."""
    entry_day = day or date.today().isoformat()
    clean_transcript = (transcript or "")[:500]
    clean_skill = (skill or "").strip().lower()
    with get_connection(db_path) as conn:
        cur = conn.execute(
            """
            INSERT INTO entries (employer, hours, amount, skill, transcript, status, day)
            VALUES (?, ?, ?, ?, ?, 'pending', ?)
            """,
            (employer.strip(), hours, amount, clean_skill, clean_transcript, entry_day),
        )
        entry_id = cur.lastrowid
        conn.commit()
        row = conn.execute(
            """
            SELECT id, employer, hours, amount, skill, transcript, status, day
            FROM entries WHERE id = ?
            """,
            (entry_id,),
        ).fetchone()
    return _row_to_dict(row)


def update_entry_status(db_path: str, entry_id: int, new_status: str) -> tuple[dict[str, Any] | None, str | None]:
    """Transition an entry status following section 7 rules.

    Returns (updated_entry, error_message). If entry does not exist, returns (None, None).
    """
    target = (new_status or "").strip().lower()
    if target not in VALID_STATUSES:
        return None, f"Invalid status '{new_status}'."

    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT id, employer, hours, amount, skill, transcript, status, day FROM entries WHERE id = ?",
            (entry_id,),
        ).fetchone()
        if not row:
            return None, None

        current = row["status"]
        allowed = ALLOWED_TRANSITIONS.get(current, set())
        if target not in allowed:
            return (
                _row_to_dict(row),
                f"Cannot change status from '{current}' to '{target}'.",
            )

        conn.execute(
            "UPDATE entries SET status = ? WHERE id = ?",
            (target, entry_id),
        )
        conn.commit()
        updated = conn.execute(
            "SELECT id, employer, hours, amount, skill, transcript, status, day FROM entries WHERE id = ?",
            (entry_id,),
        ).fetchone()
    return _row_to_dict(updated), None


def list_employers(db_path: str) -> list[dict[str, Any]]:
    """List employers who currently have pending or confirmed entries."""
    with get_connection(db_path) as conn:
        rows = conn.execute(
            """
            SELECT
                MIN(employer) AS employer,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
                SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed_count
            FROM entries
            WHERE status IN ('pending', 'confirmed')
            GROUP BY LOWER(employer)
            ORDER BY pending_count DESC, employer ASC
            """
        ).fetchall()
    return [
        {
            "employer": r["employer"],
            "pending_count": int(r["pending_count"]),
            "confirmed_count": int(r["confirmed_count"]),
        }
        for r in rows
    ]


def get_stats(db_path: str) -> dict[str, Any]:
    """Compute days_logged, confirmed_count, unpaid_total, and Dihadi score."""
    with get_connection(db_path) as conn:
        row = conn.execute(
            """
            SELECT
                COUNT(DISTINCT day) AS days_logged,
                SUM(CASE WHEN status IN ('confirmed', 'paid') THEN 1 ELSE 0 END) AS confirmed_count,
                COALESCE(SUM(CASE WHEN status = 'confirmed' THEN amount ELSE 0 END), 0) AS unpaid_total
            FROM entries
            """
        ).fetchone()
    days_logged = int(row["days_logged"] or 0)
    confirmed_count = int(row["confirmed_count"] or 0)
    unpaid_raw = float(row["unpaid_total"] or 0)
    unpaid_total = int(unpaid_raw) if unpaid_raw.is_integer() else round(unpaid_raw, 2)
    score = min(100, days_logged * 2 + confirmed_count * 8)
    return {
        "days_logged": days_logged,
        "confirmed_count": confirmed_count,
        "unpaid_total": unpaid_total,
        "score": score,
    }


def delete_all_data(db_path: str) -> None:
    """Erase all work entries from the database."""
    with get_connection(db_path) as conn:
        conn.execute("DELETE FROM entries")
        conn.commit()
