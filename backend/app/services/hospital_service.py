import json
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from backend.app.ai.wait_time_model import wait_time_predictor
from backend.app.database import ensure_slots_for_hospital_dept, get_db_connection, sync_mongo_doc
from backend.app.utils.geo import BENGALURU_CENTER, haversine_km, resolve_locality


def _log_search_event(conn, label: str) -> None:
    if not label:
        return
    try:
        conn.execute(
            "INSERT INTO analytics_events (event_type, label, metadata_json, created_at) VALUES (?, ?, ?, ?)",
            ("search_service", label.strip()[:60], json.dumps({"source": "hospital_search"}), datetime.now(timezone.utc).isoformat()),
        )
        conn.commit()
    except Exception:
        pass


def list_hospitals(
    search: str = "",
    department: str = "",
    facility: str = "",
    category: str = "",
    locality: str = "",
    user_lat: Optional[float] = None,
    user_lng: Optional[float] = None,
    sort_by: str = "nearest",
    available_only: bool = False,
) -> Dict[str, Any]:
    ref_lat, ref_lng = BENGALURU_CENTER
    ref_label = "Bengaluru City Center"

    if locality:
        loc_match = resolve_locality(locality)
        if loc_match:
            ref_label, ref_lat, ref_lng = loc_match
    if user_lat is not None and user_lng is not None:
        ref_lat, ref_lng = float(user_lat), float(user_lng)
        ref_label = "Your Location"

    conn = get_db_connection()
    try:
        if department:
            _log_search_event(conn, department)
        elif facility:
            _log_search_event(conn, facility)
        elif search:
            _log_search_event(conn, search)

        hospitals = conn.execute("SELECT * FROM hospitals ORDER BY id ASC").fetchall()
        today_str = date.today().isoformat()
        results: List[Dict[str, Any]] = []

        q = (search or "").strip().lower()
        dept_f = (department or "").strip().lower()
        fac_f = (facility or "").strip().lower()
        cat_f = (category or "").strip().lower()
        loc_f = (locality or "").strip().lower()

        for h in hospitals:
            depts = conn.execute(
                "SELECT id, name, head_doctor, daily_capacity FROM departments WHERE hospital_id = ?",
                (h["id"],),
            ).fetchall()
            facs = conn.execute(
                "SELECT id, name, category, cost_info, is_available FROM facilities WHERE hospital_id = ?",
                (h["id"],),
            ).fetchall()
            open_slots = conn.execute(
                """
                SELECT COUNT(*) FROM appointment_slots
                WHERE hospital_id = ? AND slot_date >= ? AND is_booked = 0 AND is_active = 1
                """,
                (h["id"], today_str),
            ).fetchone()[0]

            dept_names = [d["name"] for d in depts]
            fac_names = [f["name"] for f in facs if f["is_available"]]

            if dept_f and not any(dept_f in dn.lower() for dn in dept_names):
                continue
            if fac_f and not any(fac_f in fn.lower() for fn in fac_names):
                continue
            if cat_f and cat_f not in h["category"].lower():
                continue
            if available_only and open_slots == 0:
                continue

            if q:
                haystack = " ".join(
                    [h["name"], h["address"], h["locality"], h["category"], h["description"] or ""]
                    + dept_names
                    + fac_names
                ).lower()
                if q not in haystack:
                    continue

            if loc_f and not (user_lat is not None and user_lng is not None):
                # Also allow direct locality string filtering when coordinates weren't explicitly prioritized,
                # or keep all sorted by distance from that locality. We sort by distance from resolved locality!
                pass

            dist_km = haversine_km(ref_lat, ref_lng, h["latitude"], h["longitude"])
            primary_dept = depts[0]["name"] if depts else "General Medicine"
            wait_pred = wait_time_predictor.predict(h["category"], primary_dept)

            avg_rating_row = conn.execute(
                "SELECT AVG(rating) as avg_r, COUNT(*) as cnt FROM reviews WHERE hospital_id = ?",
                (h["id"],),
            ).fetchone()

            results.append({
                "id": h["id"],
                "name": h["name"],
                "category": h["category"],
                "address": h["address"],
                "locality": h["locality"],
                "latitude": h["latitude"],
                "longitude": h["longitude"],
                "distance_km": dist_km,
                "phone": h["phone"],
                "email": h["email"],
                "operating_hours": h["operating_hours"],
                "emergency_services": bool(h["emergency_services"]),
                "pharmacy_info": h["pharmacy_info"],
                "description": h["description"],
                "is_demo_record": bool(h["is_demo_record"]),
                "availability_note": h["availability_note"],
                "departments": [dict(d) for d in depts],
                "facilities": [dict(f) for f in facs],
                "open_demo_slots": open_slots,
                "estimated_wait": wait_pred,
                "rating": round(float(avg_rating_row["avg_r"]), 1) if avg_rating_row["avg_r"] else 4.3,
                "review_count": avg_rating_row["cnt"],
            })

        if sort_by == "wait_time":
            results.sort(key=lambda x: x["estimated_wait"]["estimated_minutes"])
        elif sort_by == "name":
            results.sort(key=lambda x: x["name"])
        elif sort_by == "slots":
            results.sort(key=lambda x: x["open_demo_slots"], reverse=True)
        else:
            results.sort(key=lambda x: x["distance_km"])

        return {
            "hospitals": results,
            "total": len(results),
            "reference_location": {"label": ref_label, "latitude": ref_lat, "longitude": ref_lng},
        }
    finally:
        conn.close()


def get_hospital_detail(
    hospital_id: int,
    user_lat: Optional[float] = None,
    user_lng: Optional[float] = None,
    user_id: Optional[int] = None,
) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        h = conn.execute("SELECT * FROM hospitals WHERE id = ?", (hospital_id,)).fetchone()
        if not h:
            return None

        depts = conn.execute(
            "SELECT id, name, head_doctor, daily_capacity FROM departments WHERE hospital_id = ?",
            (hospital_id,),
        ).fetchall()
        facs = conn.execute(
            "SELECT id, name, category, cost_info, is_available FROM facilities WHERE hospital_id = ?",
            (hospital_id,),
        ).fetchall()
        doctors = conn.execute(
            """
            SELECT doc.id, doc.name, doc.qualification, doc.consultation_days, doc.department_id, dept.name as department_name
            FROM doctors doc
            JOIN departments dept ON dept.id = doc.department_id
            WHERE doc.hospital_id = ?
            """,
            (hospital_id,),
        ).fetchall()

        reviews = conn.execute(
            """
            SELECT r.id, r.rating, r.comment, r.created_at, u.full_name as reviewer_name
            FROM reviews r
            JOIN users u ON u.id = r.user_id
            WHERE r.hospital_id = ?
            ORDER BY r.id DESC
            """,
            (hospital_id,),
        ).fetchall()

        today_str = date.today().isoformat()
        dept_list = []
        for d in depts:
            open_cnt = conn.execute(
                """
                SELECT COUNT(*) FROM appointment_slots
                WHERE hospital_id = ? AND department_id = ? AND slot_date >= ? AND is_booked = 0 AND is_active = 1
                """,
                (hospital_id, d["id"], today_str),
            ).fetchone()[0]
            booked_today = conn.execute(
                """
                SELECT COUNT(*) FROM appointment_slots
                WHERE hospital_id = ? AND department_id = ? AND slot_date = ? AND is_booked = 1
                """,
                (hospital_id, d["id"], today_str),
            ).fetchone()[0]
            wait_pred = wait_time_predictor.predict(
                h["category"], d["name"], booked_count=max(8, booked_today * 5), daily_capacity=d["daily_capacity"]
            )
            dept_list.append({
                **dict(d),
                "open_demo_slots": open_cnt,
                "estimated_wait": wait_pred,
            })

        ref_lat = float(user_lat) if user_lat is not None else BENGALURU_CENTER[0]
        ref_lng = float(user_lng) if user_lng is not None else BENGALURU_CENTER[1]
        dist_km = haversine_km(ref_lat, ref_lng, h["latitude"], h["longitude"])

        is_fav = False
        if user_id:
            fav = conn.execute(
                "SELECT id FROM favourite_hospitals WHERE user_id = ? AND hospital_id = ?",
                (user_id, hospital_id),
            ).fetchone()
            is_fav = fav is not None

        return {
            "id": h["id"],
            "name": h["name"],
            "category": h["category"],
            "address": h["address"],
            "locality": h["locality"],
            "latitude": h["latitude"],
            "longitude": h["longitude"],
            "distance_km": dist_km,
            "phone": h["phone"],
            "email": h["email"],
            "operating_hours": h["operating_hours"],
            "emergency_services": bool(h["emergency_services"]),
            "pharmacy_info": h["pharmacy_info"],
            "description": h["description"],
            "is_demo_record": bool(h["is_demo_record"]),
            "availability_note": h["availability_note"],
            "departments": dept_list,
            "facilities": [dict(f) for f in facs],
            "doctors": [dict(doc) for doc in doctors],
            "reviews": [dict(r) for r in reviews],
            "is_favourite": is_fav,
        }
    finally:
        conn.close()


def toggle_favourite_hospital(user_id: int, hospital_id: int) -> Tuple[Dict[str, Any], int]:
    conn = get_db_connection()
    try:
        hosp = conn.execute("SELECT id FROM hospitals WHERE id = ?", (hospital_id,)).fetchone()
        if not hosp:
            return {"error": "Hospital not found."}, 404
        existing = conn.execute(
            "SELECT id FROM favourite_hospitals WHERE user_id = ? AND hospital_id = ?",
            (user_id, hospital_id),
        ).fetchone()
        if existing:
            conn.execute("DELETE FROM favourite_hospitals WHERE id = ?", (existing["id"],))
            conn.commit()
            return {"is_favourite": False, "message": "Removed from favourite hospitals."}, 200
        conn.execute(
            "INSERT INTO favourite_hospitals (user_id, hospital_id, created_at) VALUES (?, ?, ?)",
            (user_id, hospital_id, datetime.now(timezone.utc).isoformat()),
        )
        conn.commit()
        return {"is_favourite": True, "message": "Added to favourite hospitals."}, 201
    finally:
        conn.close()


def add_hospital_review(user_id: int, hospital_id: int, rating: int, comment: str) -> Tuple[Dict[str, Any], int]:
    if not isinstance(rating, int) or rating < 1 or rating > 5:
        return {"error": "Rating must be between 1 and 5."}, 400
    conn = get_db_connection()
    try:
        hosp = conn.execute("SELECT id FROM hospitals WHERE id = ?", (hospital_id,)).fetchone()
        if not hosp:
            return {"error": "Hospital not found."}, 404
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "INSERT INTO reviews (hospital_id, user_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?)",
            (hospital_id, user_id, rating, (comment or "").strip(), now),
        )
        conn.commit()
        return {"message": "Thank you for your feedback."}, 201
    finally:
        conn.close()


def create_hospital(data: Dict[str, Any]) -> Tuple[Dict[str, Any], int]:
    name = (data.get("name") or "").strip()
    category = (data.get("category") or "General Hospital").strip()
    address = (data.get("address") or "").strip()
    locality = (data.get("locality") or "Bengaluru").strip()
    phone = (data.get("phone") or "").strip()
    operating_hours = (data.get("operating_hours") or "OPD: 9:00 AM - 4:00 PM").strip()

    try:
        lat = float(data.get("latitude"))
        lng = float(data.get("longitude"))
    except (TypeError, ValueError):
        return {"error": "Valid latitude and longitude are required."}, 400

    if not name or not address or not phone:
        return {"error": "Name, address, and phone are required."}, 400

    conn = get_db_connection()
    try:
        existing = conn.execute("SELECT id FROM hospitals WHERE name = ?", (name,)).fetchone()
        if existing:
            return {"error": "A hospital with this name already exists."}, 409

        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            """
            INSERT INTO hospitals (
                name, category, address, locality, latitude, longitude, phone, email,
                operating_hours, emergency_services, pharmacy_info, description,
                is_demo_record, availability_note, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                name,
                category,
                address,
                locality,
                lat,
                lng,
                phone,
                (data.get("email") or "").strip(),
                operating_hours,
                1 if data.get("emergency_services", True) else 0,
                (data.get("pharmacy_info") or "Hospital Dispensary (Demo)").strip(),
                (data.get("description") or "").strip(),
                1 if data.get("is_demo_record", True) else 0,
                "Added via JanaCare Admin Portal (demonstration record).",
                now,
            ),
        )
        hid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        departments = data.get("departments") or ["General Medicine"]
        if isinstance(departments, str):
            departments = [d.strip() for d in departments.split(",") if d.strip()]
        for d_name in departments:
            conn.execute(
                "INSERT OR IGNORE INTO departments (hospital_id, name, head_doctor, daily_capacity) VALUES (?, ?, ?, 60)",
                (hid, d_name, "Duty Medical Officer (Demo)"),
            )
            did = conn.execute(
                "SELECT id FROM departments WHERE hospital_id = ? AND name = ?",
                (hid, d_name),
            ).fetchone()["id"]
            ensure_slots_for_hospital_dept(conn, hid, did, None, days_ahead=7)

        facilities = data.get("facilities") or ["Blood Tests"]
        if isinstance(facilities, str):
            facilities = [f.strip() for f in facilities.split(",") if f.strip()]
        for f_name in facilities:
            conn.execute(
                "INSERT OR IGNORE INTO facilities (hospital_id, name, category, cost_info, is_available) VALUES (?, ?, 'Diagnostic', 'Subsidized / Free (Demo)', 1)",
                (hid, f_name),
            )

        conn.commit()
        detail = get_hospital_detail(hid)
        sync_mongo_doc("hospitals", detail)
        return {"hospital": detail, "message": "Hospital added successfully."}, 201
    finally:
        conn.close()


def update_hospital(hospital_id: int, data: Dict[str, Any]) -> Tuple[Dict[str, Any], int]:
    conn = get_db_connection()
    try:
        h = conn.execute("SELECT * FROM hospitals WHERE id = ?", (hospital_id,)).fetchone()
        if not h:
            return {"error": "Hospital not found."}, 404

        conn.execute(
            """
            UPDATE hospitals
            SET name = ?, category = ?, address = ?, locality = ?, phone = ?,
                operating_hours = ?, emergency_services = ?, pharmacy_info = ?, description = ?
            WHERE id = ?
            """,
            (
                (data.get("name") or h["name"]).strip(),
                (data.get("category") or h["category"]).strip(),
                (data.get("address") or h["address"]).strip(),
                (data.get("locality") or h["locality"]).strip(),
                (data.get("phone") or h["phone"]).strip(),
                (data.get("operating_hours") or h["operating_hours"]).strip(),
                1 if data.get("emergency_services", bool(h["emergency_services"])) else 0,
                (data.get("pharmacy_info") if data.get("pharmacy_info") is not None else h["pharmacy_info"]),
                (data.get("description") if data.get("description") is not None else h["description"]),
                hospital_id,
            ),
        )

        if "departments" in data and isinstance(data["departments"], list):
            for d_name in data["departments"]:
                d_clean = str(d_name).strip()
                if d_clean:
                    conn.execute(
                        "INSERT OR IGNORE INTO departments (hospital_id, name, head_doctor, daily_capacity) VALUES (?, ?, 'Duty Medical Officer', 60)",
                        (hospital_id, d_clean),
                    )
                    did = conn.execute(
                        "SELECT id FROM departments WHERE hospital_id = ? AND name = ?",
                        (hospital_id, d_clean),
                    ).fetchone()["id"]
                    ensure_slots_for_hospital_dept(conn, hospital_id, did, None, days_ahead=7)

        if "facilities" in data and isinstance(data["facilities"], list):
            for f_name in data["facilities"]:
                f_clean = str(f_name).strip()
                if f_clean:
                    conn.execute(
                        "INSERT OR IGNORE INTO facilities (hospital_id, name, category, cost_info, is_available) VALUES (?, ?, 'Diagnostic', 'Govt Rate (Demo)', 1)",
                        (hospital_id, f_clean),
                    )

        conn.commit()
        return {"hospital": get_hospital_detail(hospital_id), "message": "Hospital updated."}, 200
    finally:
        conn.close()


def delete_hospital(hospital_id: int) -> Tuple[Dict[str, Any], int]:
    conn = get_db_connection()
    try:
        res = conn.execute("DELETE FROM hospitals WHERE id = ?", (hospital_id,))
        conn.commit()
        if res.rowcount == 0:
            return {"error": "Hospital not found."}, 404
        return {"message": "Hospital deleted."}, 200
    finally:
        conn.close()
