import json
import sqlite3
import uuid
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from backend.app.database import ensure_slots_for_hospital_dept, get_db_connection, sync_mongo_doc


def get_available_slots(
    hospital_id: int,
    department_id: Optional[int] = None,
    slot_date: Optional[str] = None,
) -> Dict[str, Any]:
    target_date = slot_date or date.today().isoformat()
    conn = get_db_connection()
    try:
        if department_id:
            # Ensure slots exist for the requested date if within normal future window
            ensure_slots_for_hospital_dept(conn, hospital_id, department_id, None, days_ahead=7)
            conn.commit()

        query = """
            SELECT s.id, s.hospital_id, s.department_id, s.doctor_id, s.slot_date, s.slot_time,
                   s.is_booked, s.is_active, d.name as department_name, doc.name as doctor_name
            FROM appointment_slots s
            JOIN departments d ON d.id = s.department_id
            LEFT JOIN doctors doc ON doc.id = s.doctor_id
            WHERE s.hospital_id = ? AND s.slot_date = ? AND s.is_active = 1
        """
        params: List[Any] = [hospital_id, target_date]
        if department_id:
            query += " AND s.department_id = ?"
            params.append(department_id)
        query += " ORDER BY s.id ASC"

        rows = conn.execute(query, params).fetchall()
        return {
            "date": target_date,
            "slots": [
                {
                    **dict(r),
                    "is_booked": bool(r["is_booked"]),
                    "is_active": bool(r["is_active"]),
                }
                for r in rows
            ],
            "prototype_notice": "Demonstration booking system: slots are simulated prototypes and do not connect to live hospital HIS servers.",
        }
    finally:
        conn.close()


def book_appointment(user_id: int, data: Dict[str, Any]) -> Tuple[Dict[str, Any], int]:
    slot_id = data.get("slot_id")
    patient_name = (data.get("patient_name") or "").strip()
    patient_phone = (data.get("patient_phone") or "").strip()
    patient_age = data.get("patient_age")
    reason = (data.get("reason") or "OPD Consultation").strip()

    if not slot_id:
        return {"error": "Please select an appointment time slot."}, 400
    if not patient_name or len(patient_name) < 2:
        return {"error": "Patient name is required."}, 400
    if not patient_phone or len(patient_phone) < 7:
        return {"error": "Valid contact phone number is required."}, 400

    conn = get_db_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        slot = conn.execute(
            """
            SELECT s.*, h.name as hospital_name, h.address as hospital_address,
                   d.name as department_name, doc.name as doctor_name
            FROM appointment_slots s
            JOIN hospitals h ON h.id = s.hospital_id
            JOIN departments d ON d.id = s.department_id
            LEFT JOIN doctors doc ON doc.id = s.doctor_id
            WHERE s.id = ?
            """,
            (slot_id,),
        ).fetchone()

        if not slot or not slot["is_active"]:
            conn.rollback()
            return {"error": "Selected appointment slot does not exist or is inactive."}, 404

        if slot["is_booked"]:
            conn.rollback()
            return {"error": "This appointment slot has already been booked. Please choose another slot."}, 409

        # Atomic conditional update prevents concurrent double booking
        upd = conn.execute(
            "UPDATE appointment_slots SET is_booked = 1 WHERE id = ? AND is_booked = 0 AND is_active = 1",
            (slot_id,),
        )
        if upd.rowcount != 1:
            conn.rollback()
            return {"error": "This slot was just reserved by another patient. Please select a different slot."}, 409

        booking_id = f"JC-{uuid.uuid4().hex[:8].upper()}"
        count_today = conn.execute(
            "SELECT COUNT(*) FROM appointments WHERE hospital_id = ? AND appointment_date = ?",
            (slot["hospital_id"], slot["slot_date"]),
        ).fetchone()[0]
        token_number = f"JC-OPD-{101 + count_today}"
        now = datetime.now(timezone.utc).isoformat()

        qr_payload = json.dumps({
            "booking_id": booking_id,
            "token": token_number,
            "hospital": slot["hospital_name"],
            "department": slot["department_name"],
            "date": slot["slot_date"],
            "time": slot["slot_time"],
            "patient": patient_name,
            "simulated_prototype": True,
        })

        conn.execute(
            """
            INSERT INTO appointments (
                booking_id, token_number, qr_payload, user_id, hospital_id, department_id,
                doctor_id, slot_id, appointment_date, appointment_time, patient_name,
                patient_age, patient_phone, reason, status, is_simulated, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed', 1, ?)
            """,
            (
                booking_id,
                token_number,
                qr_payload,
                user_id,
                slot["hospital_id"],
                slot["department_id"],
                data.get("doctor_id") or slot["doctor_id"],
                slot_id,
                slot["slot_date"],
                slot["slot_time"],
                patient_name,
                int(patient_age) if patient_age not in (None, "") else None,
                patient_phone,
                reason,
                now,
            ),
        )
        appt_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        conn.execute(
            """
            INSERT INTO notifications (user_id, title, message, category, link, is_read, created_at)
            VALUES (?, ?, ?, 'appointment', '/appointments', 0, ?)
            """,
            (
                user_id,
                f"Appointment Confirmed ({token_number})",
                f"Prototype OPD booking confirmed at {slot['hospital_name']} ({slot['department_name']}) on {slot['slot_date']} at {slot['slot_time']}.",
                now,
            ),
        )
        conn.commit()

        created = get_appointment_by_id(appt_id)
        sync_mongo_doc("appointments", created)
        return {"appointment": created, "message": "Appointment booked successfully."}, 201
    except sqlite3.IntegrityError:
        conn.rollback()
        return {"error": "Duplicate booking prevented: this slot is already reserved."}, 409
    finally:
        conn.close()


def get_appointment_by_id(appt_id: int) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        row = conn.execute(
            """
            SELECT a.*, h.name as hospital_name, h.address as hospital_address, h.locality as hospital_locality,
                   d.name as department_name, doc.name as doctor_name
            FROM appointments a
            JOIN hospitals h ON h.id = a.hospital_id
            JOIN departments d ON d.id = a.department_id
            LEFT JOIN doctors doc ON doc.id = a.doctor_id
            WHERE a.id = ?
            """,
            (appt_id,),
        ).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()


def list_user_appointments(user_id: int) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        rows = conn.execute(
            """
            SELECT a.*, h.name as hospital_name, h.address as hospital_address, h.locality as hospital_locality,
                   d.name as department_name, doc.name as doctor_name
            FROM appointments a
            JOIN hospitals h ON h.id = a.hospital_id
            JOIN departments d ON d.id = a.department_id
            LEFT JOIN doctors doc ON doc.id = a.doctor_id
            WHERE a.user_id = ?
            ORDER BY a.appointment_date DESC, a.id DESC
            """,
            (user_id,),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def cancel_appointment(user_id: int, appt_id: int, is_admin: bool = False) -> Tuple[Dict[str, Any], int]:
    conn = get_db_connection()
    try:
        appt = conn.execute("SELECT * FROM appointments WHERE id = ?", (appt_id,)).fetchone()
        if not appt:
            return {"error": "Appointment not found."}, 404
        if not is_admin and appt["user_id"] != user_id:
            return {"error": "Not authorized to cancel this appointment."}, 403
        if appt["status"] == "Cancelled":
            return {"error": "Appointment is already cancelled."}, 400

        conn.execute("UPDATE appointments SET status = 'Cancelled' WHERE id = ?", (appt_id,))
        conn.execute("UPDATE appointment_slots SET is_booked = 0 WHERE id = ?", (appt["slot_id"],))
        conn.execute(
            """
            INSERT INTO notifications (user_id, title, message, category, link, is_read, created_at)
            VALUES (?, ?, ?, 'appointment', '/appointments', 0, ?)
            """,
            (
                appt["user_id"],
                f"Appointment Cancelled ({appt['booking_id']})",
                f"Your appointment token {appt['token_number']} for {appt['appointment_date']} at {appt['appointment_time']} has been cancelled.",
                datetime.now(timezone.utc).isoformat(),
            ),
        )
        conn.commit()
        return {"message": "Appointment cancelled and slot released.", "appointment": get_appointment_by_id(appt_id)}, 200
    finally:
        conn.close()
