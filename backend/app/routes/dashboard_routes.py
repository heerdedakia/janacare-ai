from datetime import date
from flask import Blueprint, g, jsonify

from backend.app.ai.recommendation_engine import recommend_hospitals
from backend.app.database import get_db_connection
from backend.app.services.appointment_service import list_user_appointments
from backend.app.services.auth_service import require_auth
from backend.app.services.reminder_service import list_notifications, list_reminders
from backend.app.services.scheme_service import get_saved_schemes, list_schemes
from backend.app.utils.geo import resolve_locality

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dashboard_bp.get("/citizen")
@require_auth
def citizen_dashboard():
    user = g.current_user
    uid = user["id"]
    today_str = date.today().isoformat()

    appointments = list_user_appointments(uid)
    upcoming_appts = [a for a in appointments if a["status"] == "Confirmed" and a["appointment_date"] >= today_str]
    past_appts = [a for a in appointments if a["status"] != "Confirmed" or a["appointment_date"] < today_str]

    saved_schemes = get_saved_schemes(uid)
    reminders = list_reminders(uid)
    notifs_data = list_notifications(uid)

    all_schemes = list_schemes(user_id=uid)["schemes"]
    active_campaigns = [
        s for s in all_schemes if s["status"] in ("Active", "Upcoming", "Registration Closing Soon")
    ]

    loc = resolve_locality(user.get("locality") or "Bengaluru")
    lat, lng = (loc[1], loc[2]) if loc else (None, None)
    rec = recommend_hospitals(query="", user_lat=lat, user_lng=lng, limit=4)

    conn = get_db_connection()
    try:
        fav_rows = conn.execute(
            """
            SELECT h.id, h.name, h.category, h.locality, h.address, h.phone
            FROM favourite_hospitals fh
            JOIN hospitals h ON h.id = fh.hospital_id
            WHERE fh.user_id = ?
            """,
            (uid,),
        ).fetchall()
        favourites = [dict(r) for r in fav_rows]
    finally:
        conn.close()

    return jsonify({
        "user": user,
        "upcoming_appointments": upcoming_appts,
        "previous_appointments": past_appts,
        "saved_schemes": saved_schemes,
        "reminders": reminders,
        "notifications": notifs_data["notifications"],
        "unread_notifications": notifs_data["unread_count"],
        "active_campaigns": active_campaigns,
        "recommended_hospitals": rec["recommendations"],
        "favourite_hospitals": favourites,
    }), 200


@dashboard_bp.get("/public-stats")
def public_stats():
    conn = get_db_connection()
    try:
        hospitals_cnt = conn.execute("SELECT COUNT(*) FROM hospitals").fetchone()[0]
        schemes_cnt = conn.execute("SELECT COUNT(*) FROM schemes").fetchone()[0]
        depts_cnt = conn.execute("SELECT COUNT(DISTINCT name) FROM departments").fetchone()[0]
        bookings_cnt = conn.execute("SELECT COUNT(*) FROM appointments").fetchone()[0]
        return jsonify({
            "hospitals_listed": hospitals_cnt,
            "schemes_tracked": schemes_cnt,
            "specialties_covered": depts_cnt,
            "prototype_bookings": bookings_cnt,
        }), 200
    finally:
        conn.close()
