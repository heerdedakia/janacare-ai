from flask import Blueprint, g, jsonify, request

from backend.app.services.appointment_service import (
    book_appointment,
    cancel_appointment,
    get_available_slots,
    list_user_appointments,
)
from backend.app.services.auth_service import require_auth

appointment_bp = Blueprint("appointments", __name__, url_prefix="/api/appointments")


@appointment_bp.get("/slots")
def get_slots():
    hospital_id = request.args.get("hospital_id", type=int)
    department_id = request.args.get("department_id", type=int)
    slot_date = request.args.get("date")
    if not hospital_id:
        return jsonify({"error": "hospital_id is required."}), 400
    res = get_available_slots(hospital_id, department_id, slot_date)
    return jsonify(res), 200


@appointment_bp.post("")
@require_auth
def create_booking():
    data = request.get_json(silent=True) or {}
    res, code = book_appointment(g.current_user["id"], data)
    return jsonify(res), code


@appointment_bp.get("/my")
@require_auth
def my_appointments():
    items = list_user_appointments(g.current_user["id"])
    return jsonify({"appointments": items}), 200


@appointment_bp.post("/<int:appt_id>/cancel")
@require_auth
def cancel_my_appointment(appt_id: int):
    res, code = cancel_appointment(
        g.current_user["id"],
        appt_id,
        is_admin=(g.current_user.get("role") == "admin"),
    )
    return jsonify(res), code
