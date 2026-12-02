import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from backend.app.database import get_db_connection, sync_mongo_doc


def _serialize_scheme(row, eligibility_rows=None, is_saved: bool = False) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "category": row["category"],
        "short_description": row["short_description"],
        "about": row["about"],
        "benefits": row["benefits"],
        "eligibility": row["eligibility"],
        "eligibility_criteria": [e["criterion"] for e in eligibility_rows] if eligibility_rows is not None else [],
        "start_date": row["start_date"],
        "end_date": row["end_date"],
        "is_ongoing": bool(row["is_ongoing"]),
        "status": row["status"],
        "location": row["location"],
        "cost_info": row["cost_info"],
        "registration_procedure": row["registration_procedure"],
        "required_documents": json.loads(row["required_documents_json"] or "[]"),
        "official_source": row["official_source"],
        "participating_hospitals": json.loads(row["participating_hospitals_json"] or "[]"),
        "is_sample_data": bool(row["is_sample_data"]),
        "view_count": row["view_count"],
        "updated_at": row["updated_at"],
        "is_saved": is_saved,
    }


def list_schemes(
    search: str = "",
    category: str = "",
    status: str = "",
    location: str = "",
    eligibility: str = "",
    free_only: bool = False,
    user_id: Optional[int] = None,
) -> Dict[str, Any]:
    conn = get_db_connection()
    try:
        rows = conn.execute("SELECT * FROM schemes ORDER BY is_sample_data ASC, id ASC").fetchall()
        saved_ids = set()
        if user_id:
            s_rows = conn.execute("SELECT scheme_id FROM saved_schemes WHERE user_id = ?", (user_id,)).fetchall()
            saved_ids = {r["scheme_id"] for r in s_rows}

        q = (search or "").strip().lower()
        cat_f = (category or "").strip().lower()
        stat_f = (status or "").strip().lower()
        loc_f = (location or "").strip().lower()
        elig_f = (eligibility or "").strip().lower()

        results = []
        for r in rows:
            el_rows = conn.execute("SELECT criterion FROM scheme_eligibility WHERE scheme_id = ?", (r["id"],)).fetchall()
            if cat_f and cat_f not in r["category"].lower():
                continue
            if stat_f and stat_f != r["status"].lower():
                continue
            if loc_f and loc_f not in r["location"].lower():
                continue
            if elig_f and elig_f not in r["eligibility"].lower() and not any(elig_f in e["criterion"].lower() for e in el_rows):
                continue
            if free_only and "free" not in r["cost_info"].lower():
                continue
            if q:
                hay = " ".join([r["name"], r["category"], r["short_description"], r["benefits"], r["eligibility"], r["location"]]).lower()
                if q not in hay:
                    continue
            results.append(_serialize_scheme(r, el_rows, r["id"] in saved_ids))

        return {"schemes": results, "total": len(results)}
    finally:
        conn.close()


def get_scheme_detail(scheme_id: int, user_id: Optional[int] = None) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        row = conn.execute("SELECT * FROM schemes WHERE id = ?", (scheme_id,)).fetchone()
        if not row:
            return None
        conn.execute("UPDATE schemes SET view_count = view_count + 1 WHERE id = ?", (scheme_id,))
        conn.commit()
        row = conn.execute("SELECT * FROM schemes WHERE id = ?", (scheme_id,)).fetchone()
        el_rows = conn.execute("SELECT criterion FROM scheme_eligibility WHERE scheme_id = ?", (scheme_id,)).fetchall()
        is_saved = False
        user_reminders = []
        if user_id:
            saved = conn.execute(
                "SELECT id FROM saved_schemes WHERE user_id = ? AND scheme_id = ?",
                (user_id, scheme_id),
            ).fetchone()
            is_saved = saved is not None
            rem_rows = conn.execute(
                "SELECT * FROM reminders WHERE user_id = ? AND scheme_id = ? ORDER BY reminder_date ASC",
                (user_id, scheme_id),
            ).fetchall()
            user_reminders = [dict(rm) for rm in rem_rows]

        detail = _serialize_scheme(row, el_rows, is_saved)
        detail["user_reminders"] = user_reminders
        return detail
    finally:
        conn.close()


def toggle_save_scheme(user_id: int, scheme_id: int) -> Tuple[Dict[str, Any], int]:
    conn = get_db_connection()
    try:
        scheme = conn.execute("SELECT id, name FROM schemes WHERE id = ?", (scheme_id,)).fetchone()
        if not scheme:
            return {"error": "Scheme not found."}, 404

        existing = conn.execute(
            "SELECT id FROM saved_schemes WHERE user_id = ? AND scheme_id = ?",
            (user_id, scheme_id),
        ).fetchone()
        if existing:
            conn.execute("DELETE FROM saved_schemes WHERE id = ?", (existing["id"],))
            conn.commit()
            return {"is_saved": False, "message": f"Removed '{scheme['name']}' from saved schemes."}, 200

        conn.execute(
            "INSERT INTO saved_schemes (user_id, scheme_id, saved_at) VALUES (?, ?, ?)",
            (user_id, scheme_id, datetime.now(timezone.utc).isoformat()),
        )
        conn.commit()
        return {"is_saved": True, "message": f"Saved '{scheme['name']}' to your dashboard."}, 201
    finally:
        conn.close()


def get_saved_schemes(user_id: int) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        rows = conn.execute(
            """
            SELECT s.*, ss.saved_at
            FROM saved_schemes ss
            JOIN schemes s ON s.id = ss.scheme_id
            WHERE ss.user_id = ?
            ORDER BY ss.id DESC
            """,
            (user_id,),
        ).fetchall()
        results = []
        for r in rows:
            el_rows = conn.execute("SELECT criterion FROM scheme_eligibility WHERE scheme_id = ?", (r["id"],)).fetchall()
            item = _serialize_scheme(r, el_rows, True)
            item["saved_at"] = r["saved_at"]
            results.append(item)
        return results
    finally:
        conn.close()


def create_scheme(data: Dict[str, Any]) -> Tuple[Dict[str, Any], int]:
    name = (data.get("name") or "").strip()
    category = (data.get("category") or "Preventive Healthcare Campaigns").strip()
    short_description = (data.get("short_description") or "").strip()
    benefits = (data.get("benefits") or "").strip()
    eligibility = (data.get("eligibility") or "").strip()
    official_source = (data.get("official_source") or "").strip()

    if not name or not short_description or not benefits or not eligibility or not official_source:
        return {"error": "Name, description, benefits, eligibility, and official source are required."}, 400

    conn = get_db_connection()
    try:
        if conn.execute("SELECT id FROM schemes WHERE name = ?", (name,)).fetchone():
            return {"error": "A scheme with this name already exists."}, 409

        now = datetime.now(timezone.utc).isoformat()
        docs = data.get("required_documents") or ["Aadhaar Card"]
        if isinstance(docs, str):
            docs = [d.strip() for d in docs.split(",") if d.strip()]
        hosps = data.get("participating_hospitals") or ["Victoria Hospital (BMCRI)"]
        if isinstance(hosps, str):
            hosps = [h.strip() for h in hosps.split(",") if h.strip()]

        is_ongoing = bool(data.get("is_ongoing", False))
        status = data.get("status") or ("Ongoing Scheme" if is_ongoing else "Active")

        conn.execute(
            """
            INSERT INTO schemes (
                name, category, short_description, about, benefits, eligibility,
                start_date, end_date, is_ongoing, status, location, cost_info,
                registration_procedure, required_documents_json, official_source,
                participating_hospitals_json, is_sample_data, view_count, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
            """,
            (
                name,
                category,
                short_description,
                (data.get("about") or short_description).strip(),
                benefits,
                eligibility,
                data.get("start_date") or None,
                None if is_ongoing else (data.get("end_date") or None),
                1 if is_ongoing else 0,
                status,
                (data.get("location") or "Bengaluru Govt Hospitals").strip(),
                (data.get("cost_info") or "Free / Subsidized").strip(),
                (data.get("registration_procedure") or "Visit the nearest participating Government Hospital helpdesk.").strip(),
                json.dumps(docs),
                official_source,
                json.dumps(hosps),
                1 if data.get("is_sample_data", True) else 0,
                now,
            ),
        )
        sid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        conn.commit()
        detail = get_scheme_detail(sid)
        sync_mongo_doc("schemes", detail)
        return {"scheme": detail, "message": "Healthcare scheme created."}, 201
    finally:
        conn.close()


def update_scheme(scheme_id: int, data: Dict[str, Any]) -> Tuple[Dict[str, Any], int]:
    conn = get_db_connection()
    try:
        row = conn.execute("SELECT * FROM schemes WHERE id = ?", (scheme_id,)).fetchone()
        if not row:
            return {"error": "Scheme not found."}, 404

        new_start = data.get("start_date", row["start_date"])
        new_end = data.get("end_date", row["end_date"])
        new_status = data.get("status", row["status"])
        dates_changed = (new_start != row["start_date"]) or (new_end != row["end_date"]) or (new_status != row["status"])

        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            """
            UPDATE schemes
            SET name = ?, category = ?, short_description = ?, about = ?, benefits = ?,
                eligibility = ?, start_date = ?, end_date = ?, status = ?, location = ?,
                cost_info = ?, official_source = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                (data.get("name") or row["name"]).strip(),
                (data.get("category") or row["category"]).strip(),
                (data.get("short_description") or row["short_description"]).strip(),
                (data.get("about") or row["about"]).strip(),
                (data.get("benefits") or row["benefits"]).strip(),
                (data.get("eligibility") or row["eligibility"]).strip(),
                new_start,
                new_end,
                new_status,
                (data.get("location") or row["location"]).strip(),
                (data.get("cost_info") or row["cost_info"]).strip(),
                (data.get("official_source") or row["official_source"]).strip(),
                now,
                scheme_id,
            ),
        )

        # Notify users who saved this scheme when official dates or status change
        if dates_changed:
            saved_users = conn.execute(
                "SELECT user_id FROM saved_schemes WHERE scheme_id = ?",
                (scheme_id,),
            ).fetchall()
            scheme_name = (data.get("name") or row["name"]).strip()
            for su in saved_users:
                conn.execute(
                    """
                    INSERT INTO notifications (user_id, title, message, category, link, is_read, created_at)
                    VALUES (?, ?, ?, 'scheme_update', ?, 0, ?)
                    """,
                    (
                        su["user_id"],
                        "Saved Scheme Schedule Updated",
                        f"Schedule/status updated for '{scheme_name}' (Status: {new_status}"
                        + (f", End Date: {new_end}" if new_end else "")
                        + ").",
                        f"/schemes/{scheme_id}",
                        now,
                    ),
                )

        conn.commit()
        return {"scheme": get_scheme_detail(scheme_id), "message": "Scheme updated."}, 200
    finally:
        conn.close()


def delete_scheme(scheme_id: int) -> Tuple[Dict[str, Any], int]:
    conn = get_db_connection()
    try:
        res = conn.execute("DELETE FROM schemes WHERE id = ?", (scheme_id,))
        conn.commit()
        if res.rowcount == 0:
            return {"error": "Scheme not found."}, 404
        return {"message": "Scheme deleted."}, 200
    finally:
        conn.close()
