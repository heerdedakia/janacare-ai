from flask import Blueprint, g, jsonify, request
from backend.app.services.auth_service import (
    login_user,
    register_user,
    require_auth,
    update_user_profile,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    res, code = register_user(data)
    return jsonify(res), code


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    res, code = login_user(data.get("email", ""), data.get("password", ""))
    return jsonify(res), code


@auth_bp.get("/me")
@require_auth
def me():
    return jsonify({"user": g.current_user}), 200


@auth_bp.put("/profile")
@require_auth
def update_profile():
    data = request.get_json(silent=True) or {}
    res, code = update_user_profile(g.current_user["id"], data)
    return jsonify(res), code
