from flask import Blueprint, jsonify, request

from backend.app.services.admin_service import (
    add_or_toggle_slot,
    get_admin_analytics,
    list_all_appointments,
    update_appointment_status,
)
from backend.app.services.auth_service import require_admin
from backend.app.services.hospital_service import (
    create_hospital,
    delete_hospital,
    update_hospital,
)
from backend.app.services.scheme_service import (
    create_scheme,
    delete_scheme,
    update_scheme,
)

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.get("/analytics")
@require_admin
def analytics():
    return jsonify(get_admin_analytics()), 200


@admin_bp.post("/hospitals")
@require_admin
def admin_create_hospital():
    data = request.get_json(silent=True) or {}
    res, code = create_hospital(data)
    return jsonify(res), code


@admin_bp.put("/hospitals/<int:hospital_id>")
@require_admin
def admin_update_hospital(hospital_id: int):
    data = request.get_json(silent=True) or {}
    res, code = update_hospital(hospital_id, data)
    return jsonify(res), code


@admin_bp.delete("/hospitals/<int:hospital_id>")
@require_admin
def admin_delete_hospital(hospital_id: int):
    res, code = delete_hospital(hospital_id)
    return jsonify(res), code


@admin_bp.post("/schemes")
@require_admin
def admin_create_scheme():
    data = request.get_json(silent=True) or {}
    res, code = create_scheme(data)
    return jsonify(res), code


@admin_bp.put("/schemes/<int:scheme_id>")
@require_admin
def admin_update_scheme(scheme_id: int):
    data = request.get_json(silent=True) or {}
    res, code = update_scheme(scheme_id, data)
    return jsonify(res), code


@admin_bp.delete("/schemes/<int:scheme_id>")
@require_admin
def admin_delete_scheme(scheme_id: int):
    res, code = delete_scheme(scheme_id)
    return jsonify(res), code


@admin_bp.get("/appointments")
@require_admin
def admin_appointments():
    hospital_id = request.args.get("hospital_id", type=int)
    department = request.args.get("department")
    status = request.args.get("status")
    items = list_all_appointments(hospital_id=hospital_id, department_name=department, status=status)
    return jsonify({"appointments": items}), 200


@admin_bp.put("/appointments/<int:appt_id>/status")
@require_admin
def admin_update_appt_status(appt_id: int):
    data = request.get_json(silent=True) or {}
    res, code = update_appointment_status(appt_id, data.get("status", ""))
    return jsonify(res), code


@admin_bp.post("/slots")
@require_admin
def admin_manage_slots():
    data = request.get_json(silent=True) or {}
    res, code = add_or_toggle_slot(data)
    return jsonify(res), code
