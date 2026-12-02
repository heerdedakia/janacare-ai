from datetime import date, timedelta
from typing import Any, Dict, List, Optional, Tuple

from backend.app.database import get_db_connection


def get_admin_analytics() -> Dict[str, Any]:
    conn = get_db_connection()
    try:
        today = date.today()
        today_str = today.isoformat()

        total_users = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        total_hospitals = conn.execute("SELECT COUNT(*) FROM hospitals").fetchone()[0]
        total_appointments = conn.execute("SELECT COUNT(*) FROM appointments").fetchone()[0]
        upcoming_appointments = conn.execute(
            "SELECT COUNT(*) FROM appointments WHERE appointment_date >= ? AND status = 'Confirmed'",
            (today_str,),
        ).fetchone()[0]
        cancelled_appointments = conn.execute(
            "SELECT COUNT(*) FROM appointments WHERE status = 'Cancelled'"
        ).fetchone()[0]
        completed_appointments = conn.execute(
            "SELECT COUNT(*) FROM appointments WHERE status = 'Completed'"
        ).fetchone()[0]
        total_schemes = conn.execute("SELECT COUNT(*) FROM schemes").fetchone()[0]
        total_reminders = conn.execute("SELECT COUNT(*) FROM reminders WHERE status = 'Active'").fetchone()[0]
        total_saved_schemes = conn.execute("SELECT COUNT(*) FROM saved_schemes").fetchone()[0]

        # Department-wise appointment demand
        dept_rows = conn.execute(
            """
            SELECT d.name as department, COUNT(a.id) as bookings
            FROM departments d
            LEFT JOIN appointments a ON a.department_id = d.id
            GROUP BY d.name
            ORDER BY bookings DESC, d.name ASC
            LIMIT 8
            """
        ).fetchall()

        # Daily appointment trends (last 7 days + next 4 days window)
        trend_rows = conn.execute(
            """
            SELECT appointment_date as date,
                   SUM(CASE WHEN status != 'Cancelled' THEN 1 ELSE 0 END) as confirmed,
                   SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) as cancelled
            FROM appointments
            GROUP BY appointment_date
            ORDER BY appointment_date ASC
            """
        ).fetchall()
        trend_map = {r["date"]: {"confirmed": r["confirmed"], "cancelled": r["cancelled"]} for r in trend_rows}
        daily_trends = []
        for offset in range(-5, 5):
            d_str = (today + timedelta(days=offset)).isoformat()
            vals = trend_map.get(d_str, {"confirmed": 0, "cancelled": 0})
            daily_trends.append({
                "date": d_str[5:],
                "full_date": d_str,
                "confirmed": vals["confirmed"],
                "cancelled": vals["cancelled"],
            })

        # Most searched medical services
        searched_rows = conn.execute(
            """
            SELECT label as service, COUNT(*) as searches
            FROM analytics_events
            WHERE event_type = 'search_service'
            GROUP BY label
            ORDER BY searches DESC
            LIMIT 7
            """
        ).fetchall()

        # Most viewed healthcare schemes
        scheme_views = conn.execute(
            """
            SELECT id, name, category, view_count, status
            FROM schemes
            ORDER BY view_count DESC
            LIMIT 6
            """
        ).fetchall()

        # Scheme reminder stats
        scheme_reminder_stats = conn.execute(
            """
            SELECT s.name as scheme,
                   COUNT(DISTINCT ss.id) as saves,
                   COUNT(DISTINCT r.id) as reminders
            FROM schemes s
            LEFT JOIN saved_schemes ss ON ss.scheme_id = s.id
            LEFT JOIN reminders r ON r.scheme_id = s.id
            GROUP BY s.id
            ORDER BY (COUNT(DISTINCT ss.id) + COUNT(DISTINCT r.id)) DESC
            LIMIT 6
            """
        ).fetchall()

        cancellation_rate = (
            round((cancelled_appointments / total_appointments) * 100, 1)
            if total_appointments > 0
            else 0.0
        )

        return {
            "summary": {
                "total_users": total_users,
                "total_hospitals": total_hospitals,
                "total_appointments": total_appointments,
                "upcoming_appointments": upcoming_appointments,
                "cancelled_appointments": cancelled_appointments,
                "completed_appointments": completed_appointments,
                "cancellation_rate_pct": cancellation_rate,
                "total_schemes": total_schemes,
                "active_reminders": total_reminders,
                "total_saved_schemes": total_saved_schemes,
            },
            "department_demand": [dict(r) for r in dept_rows],
            "daily_trends": daily_trends,
            "most_searched_services": [dict(r) for r in searched_rows],
            "most_viewed_schemes": [dict(r) for r in scheme_views],
            "scheme_reminder_stats": [dict(r) for r in scheme_reminder_stats],
        }
    finally:
        conn.close()


def list_all_appointments(
    hospital_id: Optional[int] = None,
    department_name: Optional[str] = None,
    status: Optional[str] = None,
) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        query = """
            SELECT a.*, h.name as hospital_name, d.name as department_name, u.email as user_email
            FROM appointments a
            JOIN hospitals h ON h.id = a.hospital_id
            JOIN departments d ON d.id = a.department_id
            JOIN users u ON u.id = a.user_id
            WHERE 1=1
        """
        params: List[Any] = []
        if hospital_id:
            query += " AND a.hospital_id = ?"
            params.append(hospital_id)
        if department_name:
            query += " AND LOWER(d.name) LIKE ?"
            params.append(f"%{department_name.lower()}%")
        if status:
            query += " AND a.status = ?"
            params.append(status)
        query += " ORDER BY a.appointment_date DESC, a.id DESC"
        rows = conn.execute(query, params).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def update_appointment_status(appt_id: int, new_status: str) -> Tuple[Dict[str, Any], int]:
    if new_status not in ("Confirmed", "Completed", "Cancelled"):
        return {"error": "Invalid appointment status."}, 400
    conn = get_db_connection()
    try:
        row = conn.execute("SELECT * FROM appointments WHERE id = ?", (appt_id,)).fetchone()
        if not row:
            return {"error": "Appointment not found."}, 404
        conn.execute("UPDATE appointments SET status = ? WHERE id = ?", (new_status, appt_id))
        if new_status == "Cancelled":
            conn.execute("UPDATE appointment_slots SET is_booked = 0 WHERE id = ?", (row["slot_id"],))
        conn.commit()
        return {"message": f"Appointment status updated to {new_status}."}, 200
    finally:
        conn.close()


def add_or_toggle_slot(data: Dict[str, Any]) -> Tuple[Dict[str, Any], int]:
    action = data.get("action", "create")
    conn = get_db_connection()
    try:
        if action == "toggle" and data.get("slot_id"):
            slot = conn.execute("SELECT * FROM appointment_slots WHERE id = ?", (data["slot_id"],)).fetchone()
            if not slot:
                return {"error": "Slot not found."}, 404
            new_active = 0 if slot["is_active"] else 1
            conn.execute("UPDATE appointment_slots SET is_active = ? WHERE id = ?", (new_active, slot["id"]))
            conn.commit()
            return {"message": "Slot availability updated.", "is_active": bool(new_active)}, 200

        hospital_id = data.get("hospital_id")
        department_id = data.get("department_id")
        slot_date = data.get("slot_date")
        slot_time = (data.get("slot_time") or "").strip()
        if not hospital_id or not department_id or not slot_date or not slot_time:
            return {"error": "Hospital, department, date, and time are required."}, 400

        conn.execute(
            """
            INSERT OR IGNORE INTO appointment_slots (hospital_id, department_id, slot_date, slot_time, is_booked, is_active)
            VALUES (?, ?, ?, ?, 0, 1)
            """,
            (hospital_id, department_id, slot_date, slot_time),
        )
        conn.commit()
        return {"message": "Slot added successfully."}, 201
    finally:
        conn.close()
