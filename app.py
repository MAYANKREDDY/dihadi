"""Flask application and REST API for Dihadi."""

from __future__ import annotations

import os
from datetime import date
from typing import Any

from flask import Flask, jsonify, request, send_from_directory

import db
from parser import calculate_fair_wage, parse_work_text


def create_app(db_path: str | None = None) -> Flask:
    """Create and configure the Flask application."""
    static_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
    app = Flask(__name__, static_folder=static_dir, static_url_path="/static")

    resolved_db = db_path or db.get_default_db_path()
    app.config["DB_PATH"] = resolved_db
    app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0
    db.init_db(resolved_db)

    @app.after_request
    def add_no_cache_headers(response: Any) -> Any:
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        else:
            response.headers["Cache-Control"] = "no-cache, must-revalidate"
        return response

    @app.get("/")
    def index() -> Any:
        return send_from_directory(static_dir, "index.html")

    @app.post("/api/parse")
    def api_parse() -> Any:
        payload = request.get_json(silent=True) or {}
        text = payload.get("text", "")
        if not isinstance(text, str):
            return jsonify({"error": "Text must be a string."}), 400
        parsed = parse_work_text(text)
        return jsonify(parsed), 200

    @app.get("/api/fair")
    def api_fair() -> Any:
        skill = request.args.get("skill", "")
        try:
            hours = float(request.args.get("hours", "0"))
            amount = float(request.args.get("amount", "0"))
        except ValueError:
            return jsonify({"error": "Hours and amount must be numbers."}), 400
        return jsonify(calculate_fair_wage(skill, hours, amount)), 200

    @app.get("/api/entries")
    def api_list_entries() -> Any:
        employer = request.args.get("employer")
        entries = db.list_entries(app.config["DB_PATH"], employer=employer)
        return jsonify({"entries": entries}), 200

    @app.post("/api/entries")
    def api_create_entry() -> Any:
        payload = request.get_json(silent=True) or {}
        employer = payload.get("employer")
        hours_raw = payload.get("hours")
        amount_raw = payload.get("amount")
        skill = payload.get("skill", "")
        transcript = payload.get("transcript", "")
        day_raw = payload.get("day")
        force = bool(payload.get("force", False))

        if not isinstance(employer, str) or not employer.strip():
            return jsonify({"error": "Employer name is required."}), 400
        if len(employer.strip()) > 120:
            return jsonify({"error": "Employer name is too long."}), 400

        try:
            hours = float(hours_raw)
        except (TypeError, ValueError):
            return jsonify({"error": "Hours must be a valid number."}), 400

        try:
            amount = float(amount_raw)
        except (TypeError, ValueError):
            return jsonify({"error": "Amount must be a valid number."}), 400

        if hours <= 0 or hours > 24:
            return jsonify({"error": "Hours must be greater than 0 and at most 24."}), 400
        if amount <= 0 or amount > 100000:
            return jsonify({"error": "Amount must be greater than 0 and at most 100000."}), 400

        if skill is not None and not isinstance(skill, str):
            return jsonify({"error": "Skill must be a string."}), 400
        if transcript is not None and not isinstance(transcript, str):
            return jsonify({"error": "Transcript must be a string."}), 400

        if day_raw is not None:
            if not isinstance(day_raw, str):
                return jsonify({"error": "Day must be an ISO date string (YYYY-MM-DD)."}), 400
            try:
                day_str = date.fromisoformat(day_raw.strip()).isoformat()
            except ValueError:
                return jsonify({"error": "Day must be a valid YYYY-MM-DD date."}), 400
        else:
            day_str = date.today().isoformat()

        if not force and db.has_duplicate_entry(app.config["DB_PATH"], employer, day_str):
            return (
                jsonify(
                    {
                        "error": "An entry for this employer already exists today.",
                        "duplicate": True,
                    }
                ),
                409,
            )

        entry = db.create_entry(
            app.config["DB_PATH"],
            employer=employer,
            hours=hours,
            amount=amount,
            skill=skill or "",
            transcript=transcript or "",
            day=day_str,
        )
        return jsonify({"entry": entry}), 201

    @app.post("/api/entries/<int:entry_id>/status")
    def api_update_status(entry_id: int) -> Any:
        payload = request.get_json(silent=True) or {}
        new_status = payload.get("status", "")
        if not isinstance(new_status, str) or not new_status.strip():
            return jsonify({"error": "Status is required."}), 400

        updated, err = db.update_entry_status(app.config["DB_PATH"], entry_id, new_status)
        if updated is None and err is None:
            return jsonify({"error": "Entry not found."}), 404
        if err:
            return jsonify({"error": err}), 400
        return jsonify({"entry": updated}), 200

    @app.get("/api/employers")
    def api_employers() -> Any:
        employers = db.list_employers(app.config["DB_PATH"])
        return jsonify({"employers": employers}), 200

    @app.get("/api/stats")
    def api_stats() -> Any:
        stats = db.get_stats(app.config["DB_PATH"])
        return jsonify(stats), 200

    @app.delete("/api/data")
    def api_delete_data() -> Any:
        db.delete_all_data(app.config["DB_PATH"])
        return jsonify({"deleted": True}), 200

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "3000"))
    app.run(host="0.0.0.0", port=port)
