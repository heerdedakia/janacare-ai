from flask import Blueprint, g, jsonify, request

from backend.app.services.auth_service import require_auth
from backend.app.services.reminder_service import (
    create_reminder,
    delete_reminder,
    list_notifications,
    list_reminders,
    mark_notification_read,
    update_reminder,
)

reminder_bp = Blueprint("reminders", __name__, url_prefix="/api")


@reminder_bp.get("/reminders")
@require_auth
def get_reminders():
    items = list_reminders(g.current_user["id"])
    return jsonify({"reminders": items}), 200


@reminder_bp.post("/reminders")
@require_auth
def add_reminder():
    data = request.get_json(silent=True) or {}
    res, code = create_reminder(g.current_user["id"], data)
    return jsonify(res), code


@reminder_bp.put("/reminders/<int:reminder_id>")
@require_auth
def edit_reminder(reminder_id: int):
    data = request.get_json(silent=True) or {}
    res, code = update_reminder(g.current_user["id"], reminder_id, data)
    return jsonify(res), code


@reminder_bp.delete("/reminders/<int:reminder_id>")
@require_auth
def remove_reminder(reminder_id: int):
    res, code = delete_reminder(g.current_user["id"], reminder_id)
    return jsonify(res), code


@reminder_bp.get("/notifications")
@require_auth
def get_notifications():
    res = list_notifications(g.current_user["id"])
    return jsonify(res), 200


@reminder_bp.post("/notifications/read")
@require_auth
def mark_read():
    data = request.get_json(silent=True) or {}
    res = mark_notification_read(g.current_user["id"], data.get("notification_id"))
    return jsonify(res), 200
