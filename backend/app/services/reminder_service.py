from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from backend.app.database import get_db_connection, sync_mongo_doc


def list_reminders(user_id: int) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        rows = conn.execute(
            """
            SELECT r.*, s.name as scheme_name, s.status as scheme_status,
                   s.start_date as scheme_start_date, s.end_date as scheme_end_date
            FROM reminders r
            LEFT JOIN schemes s ON s.id = r.scheme_id
            WHERE r.user_id = ?
            ORDER BY r.reminder_date ASC, r.reminder_time ASC
            """,
            (user_id,),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def create_reminder(user_id: int, data: Dict[str, Any]) -> Tuple[Dict[str, Any], int]:
    title = (data.get("title") or "").strip()
    reminder_date = (data.get("reminder_date") or "").strip()
    reminder_time = (data.get("reminder_time") or "09:00").strip()
    scheme_id = data.get("scheme_id")
    notes = (data.get("notes") or "").strip()

    if not title or not reminder_date:
        return {"error": "Reminder title and date are required."}, 400

    conn = get_db_connection()
    try:
        if scheme_id:
            sc = conn.execute("SELECT id, name FROM schemes WHERE id = ?", (scheme_id,)).fetchone()
            if not sc:
                return {"error": "Referenced scheme not found."}, 404

        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            """
            INSERT INTO reminders (user_id, scheme_id, title, reminder_date, reminder_time, notes, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'Active', ?)
            """,
            (user_id, scheme_id, title, reminder_date, reminder_time, notes, now),
        )
        rid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        conn.execute(
            """
            INSERT INTO notifications (user_id, title, message, category, link, is_read, created_at)
            VALUES (?, ?, ?, 'reminder', '/reminders', 0, ?)
            """,
            (
                user_id,
                "Reminder Scheduled",
                f"In-app reminder '{title}' scheduled for {reminder_date} at {reminder_time}.",
                now,
            ),
        )
        conn.commit()
        created = conn.execute(
            """
            SELECT r.*, s.name as scheme_name
            FROM reminders r
            LEFT JOIN schemes s ON s.id = r.scheme_id
            WHERE r.id = ?
            """,
            (rid,),
        ).fetchone()
        rem_dict = dict(created)
        sync_mongo_doc("reminders", rem_dict)
        return {"reminder": rem_dict, "message": "Reminder created."}, 201
    finally:
        conn.close()


def update_reminder(user_id: int, reminder_id: int, data: Dict[str, Any]) -> Tuple[Dict[str, Any], int]:
    conn = get_db_connection()
    try:
        row = conn.execute("SELECT * FROM reminders WHERE id = ? AND user_id = ?", (reminder_id, user_id)).fetchone()
        if not row:
            return {"error": "Reminder not found."}, 404

        conn.execute(
            """
            UPDATE reminders
            SET title = ?, reminder_date = ?, reminder_time = ?, notes = ?, status = ?
            WHERE id = ? AND user_id = ?
            """,
            (
                (data.get("title") or row["title"]).strip(),
                (data.get("reminder_date") or row["reminder_date"]).strip(),
                (data.get("reminder_time") or row["reminder_time"]).strip(),
                data.get("notes") if data.get("notes") is not None else row["notes"],
                data.get("status") or row["status"],
                reminder_id,
                user_id,
            ),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM reminders WHERE id = ?", (reminder_id,)).fetchone()
        return {"reminder": dict(updated), "message": "Reminder updated."}, 200
    finally:
        conn.close()


def delete_reminder(user_id: int, reminder_id: int) -> Tuple[Dict[str, Any], int]:
    conn = get_db_connection()
    try:
        res = conn.execute("DELETE FROM reminders WHERE id = ? AND user_id = ?", (reminder_id, user_id))
        conn.commit()
        if res.rowcount == 0:
            return {"error": "Reminder not found."}, 404
        return {"message": "Reminder deleted."}, 200
    finally:
        conn.close()


def sync_deadline_notifications(user_id: int) -> None:
    """
    Evaluate saved schemes and active reminders to generate timely in-app alerts
    without creating duplicate notifications.
    """
    conn = get_db_connection()
    try:
        today = date.today()
        now = datetime.now(timezone.utc).isoformat()
        saved = conn.execute(
            """
            SELECT s.id, s.name, s.start_date, s.end_date, s.is_ongoing
            FROM saved_schemes ss
            JOIN schemes s ON s.id = ss.scheme_id
            WHERE ss.user_id = ? AND s.is_ongoing = 0
            """,
            (user_id,),
        ).fetchall()

        for s in saved:
            alerts = []
            if s["start_date"]:
                try:
                    sd = date.fromisoformat(s["start_date"])
                    diff = (sd - today).days
                    if diff == 7:
                        alerts.append((
                            f"Campaign Starts in 7 Days: {s['name']}",
                            f"Your saved healthcare campaign '{s['name']}' begins in 7 days.",
                        ))
                except ValueError:
                    pass
            if s["end_date"]:
                try:
                    ed = date.fromisoformat(s["end_date"])
                    diff_end = (ed - today).days
                    if diff_end == 2:
                        alerts.append((
                            f"Closing in 2 Days: {s['name']}",
                            f"Registration for your saved scheme '{s['name']}' closes in 2 days.",
                        ))
                    elif diff_end == 0:
                        alerts.append((
                            f"Final Day Today: {s['name']}",
                            f"Today is the final day of this healthcare campaign: '{s['name']}'.",
                        ))
                except ValueError:
                    pass

            for title, msg in alerts:
                exists = conn.execute(
                    "SELECT id FROM notifications WHERE user_id = ? AND title = ?",
                    (user_id, title),
                ).fetchone()
                if not exists:
                    conn.execute(
                        """
                        INSERT INTO notifications (user_id, title, message, category, link, is_read, created_at)
                        VALUES (?, ?, ?, 'deadline', ?, 0, ?)
                        """,
                        (user_id, title, msg, f"/schemes/{s['id']}", now),
                    )
        conn.commit()
    finally:
        conn.close()


def list_notifications(user_id: int) -> Dict[str, Any]:
    sync_deadline_notifications(user_id)
    conn = get_db_connection()
    try:
        rows = conn.execute(
            "SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 40",
            (user_id,),
        ).fetchall()
        unread = sum(1 for r in rows if not r["is_read"])
        return {
            "notifications": [{**dict(r), "is_read": bool(r["is_read"])} for r in rows],
            "unread_count": unread,
        }
    finally:
        conn.close()


def mark_notification_read(user_id: int, notification_id: Optional[int] = None) -> Dict[str, Any]:
    conn = get_db_connection()
    try:
        if notification_id:
            conn.execute(
                "UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?",
                (notification_id, user_id),
            )
        else:
            conn.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ?", (user_id,))
        conn.commit()
        return {"message": "Notifications updated."}
    finally:
        conn.close()
