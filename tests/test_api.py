"""API smoke and edge-case tests for Dihadi."""

import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import create_app


@pytest.fixture()
def client(tmp_path):
    db_file = tmp_path / "test_dihadi.db"
    flask_app = create_app(str(db_file))
    flask_app.config["TESTING"] = True
    with flask_app.test_client() as test_client:
        yield test_client


def test_index_serves_html(client):
    res = client.get("/")
    assert res.status_code == 200
    assert b"Dihadi" in res.data


def test_seeded_demo_entries_and_stats(client):
    entries_res = client.get("/api/entries")
    assert entries_res.status_code == 200
    entries = entries_res.get_json()["entries"]
    assert len(entries) == 3

    sharma_res = client.get("/api/entries?employer=sharma")
    assert sharma_res.status_code == 200
    assert len(sharma_res.get_json()["entries"]) == 1
    assert sharma_res.get_json()["entries"][0]["employer"] == "Sharma"

    stats_res = client.get("/api/stats")
    assert stats_res.status_code == 200
    stats = stats_res.get_json()
    assert stats["days_logged"] == 3
    assert stats["confirmed_count"] == 2
    assert stats["unpaid_total"] == 600
    assert stats["score"] == 22


def test_parse_and_fair_routes(client):
    parse_res = client.post(
        "/api/parse",
        json={"text": "Today I worked 8 hours for Sharma, 600 rupees"},
    )
    assert parse_res.status_code == 200
    assert parse_res.get_json()["employer"] == "Sharma"

    fair_res = client.get("/api/fair?skill=painter&hours=8&amount=600")
    assert fair_res.status_code == 200
    fair = fair_res.get_json()
    assert fair["below_range"] is True
    assert fair["low"] == 700


def test_create_entry_validation_and_duplicate_force(client):
    bad_empty = client.post("/api/entries", json={"employer": "", "hours": 8, "amount": 600})
    assert bad_empty.status_code == 400

    bad_hours = client.post("/api/entries", json={"employer": "Mehta", "hours": 25, "amount": 600})
    assert bad_hours.status_code == 400

    bad_amount = client.post("/api/entries", json={"employer": "Mehta", "hours": 8, "amount": 0})
    assert bad_amount.status_code == 400

    ok_res = client.post(
        "/api/entries",
        json={"employer": "Mehta", "hours": 8, "amount": 750, "skill": "painter"},
    )
    assert ok_res.status_code == 201
    assert ok_res.get_json()["entry"]["status"] == "pending"

    dup_res = client.post(
        "/api/entries",
        json={"employer": "mehta", "hours": 4, "amount": 350},
    )
    assert dup_res.status_code == 409

    force_res = client.post(
        "/api/entries",
        json={"employer": "Mehta", "hours": 4, "amount": 350, "force": True},
    )
    assert force_res.status_code == 201


def test_status_transitions_and_employers(client):
    # Create fresh pending entry
    create_res = client.post(
        "/api/entries",
        json={"employer": "Kapoor", "hours": 8, "amount": 800},
    )
    entry_id = create_res.get_json()["entry"]["id"]

    # Illegal pending -> paid
    bad = client.post(f"/api/entries/{entry_id}/status", json={"status": "paid"})
    assert bad.status_code == 400

    # pending -> disputed -> pending -> confirmed -> paid
    assert client.post(f"/api/entries/{entry_id}/status", json={"status": "disputed"}).status_code == 200
    assert client.post(f"/api/entries/{entry_id}/status", json={"status": "pending"}).status_code == 200
    assert client.post(f"/api/entries/{entry_id}/status", json={"status": "confirmed"}).status_code == 200

    employers_res = client.get("/api/employers")
    names = [e["employer"] for e in employers_res.get_json()["employers"]]
    assert "Kapoor" in names

    assert client.post(f"/api/entries/{entry_id}/status", json={"status": "paid"}).status_code == 200

    # Illegal paid -> pending
    assert client.post(f"/api/entries/{entry_id}/status", json={"status": "pending"}).status_code == 400

    # Missing entry -> 404
    assert client.post("/api/entries/999999/status", json={"status": "confirmed"}).status_code == 404


def test_score_updates_on_confirm_and_new_day(client):
    initial = client.get("/api/stats").get_json()
    assert initial["score"] == 22

    # Confirm the seeded pending entry (Gupta)
    entries = client.get("/api/entries").get_json()["entries"]
    gupta = next(e for e in entries if e["employer"] == "Gupta")
    assert client.post(f"/api/entries/{gupta['id']}/status", json={"status": "confirmed"}).status_code == 200

    after_confirm = client.get("/api/stats").get_json()
    assert after_confirm["confirmed_count"] == 3
    assert after_confirm["unpaid_total"] == 1300
    assert after_confirm["score"] == 30

    # Mark paid keeps score at 30 and lowers unpaid_total
    assert client.post(f"/api/entries/{gupta['id']}/status", json={"status": "paid"}).status_code == 200
    after_paid = client.get("/api/stats").get_json()
    assert after_paid["score"] == 30
    assert after_paid["unpaid_total"] == 600

    # Adding a pending entry on a new day increases days_logged and score by 2
    res_new = client.post(
        "/api/entries",
        json={"employer": "Mehta", "hours": 8, "amount": 700, "day": "2026-11-20"},
    )
    assert res_new.status_code == 201
    after_new_day = client.get("/api/stats").get_json()
    assert after_new_day["days_logged"] == 4
    assert after_new_day["score"] == 32


def test_delete_all_data(client):
    del_res = client.delete("/api/data")
    assert del_res.status_code == 200
    assert del_res.get_json()["deleted"] is True

    entries_res = client.get("/api/entries")
    assert entries_res.get_json()["entries"] == []

    stats = client.get("/api/stats").get_json()
    assert stats == {"days_logged": 0, "confirmed_count": 0, "unpaid_total": 0, "score": 0}
