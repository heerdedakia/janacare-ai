from flask import Blueprint, g, jsonify, request

from backend.app.services.auth_service import optional_auth, require_auth
from backend.app.services.scheme_service import (
    get_saved_schemes,
    get_scheme_detail,
    list_schemes,
    toggle_save_scheme,
)

scheme_bp = Blueprint("schemes", __name__, url_prefix="/api/schemes")


@scheme_bp.get("")
@optional_auth
def get_schemes():
    uid = g.current_user["id"] if g.current_user else None
    free_only = request.args.get("free_only", "false").lower() == "true"
    res = list_schemes(
        search=request.args.get("search", ""),
        category=request.args.get("category", ""),
        status=request.args.get("status", ""),
        location=request.args.get("location", ""),
        eligibility=request.args.get("eligibility", ""),
        free_only=free_only,
        user_id=uid,
    )
    return jsonify(res), 200


@scheme_bp.get("/saved")
@require_auth
def my_saved_schemes():
    items = get_saved_schemes(g.current_user["id"])
    return jsonify({"schemes": items}), 200


@scheme_bp.get("/<int:scheme_id>")
@optional_auth
def scheme_detail(scheme_id: int):
    uid = g.current_user["id"] if g.current_user else None
    detail = get_scheme_detail(scheme_id, user_id=uid)
    if not detail:
        return jsonify({"error": "Scheme not found."}), 404
    return jsonify({"scheme": detail}), 200


@scheme_bp.post("/<int:scheme_id>/save")
@require_auth
def save_or_unsave(scheme_id: int):
    res, code = toggle_save_scheme(g.current_user["id"], scheme_id)
    return jsonify(res), code
