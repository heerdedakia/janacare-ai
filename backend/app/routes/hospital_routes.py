from flask import Blueprint, g, jsonify, request

from backend.app.ai.recommendation_engine import recommend_hospitals
from backend.app.ai.wait_time_model import wait_time_predictor
from backend.app.services.auth_service import optional_auth, require_auth
from backend.app.services.hospital_service import (
    add_hospital_review,
    get_hospital_detail,
    list_hospitals,
    toggle_favourite_hospital,
)
from backend.app.utils.validators import safe_float

hospital_bp = Blueprint("hospitals", __name__, url_prefix="/api/hospitals")


@hospital_bp.get("")
def get_hospitals():
    user_lat = safe_float(request.args.get("lat"))
    user_lng = safe_float(request.args.get("lng"))
    available_only = request.args.get("available_only", "false").lower() == "true"

    data = list_hospitals(
        search=request.args.get("search", ""),
        department=request.args.get("department", ""),
        facility=request.args.get("facility", ""),
        category=request.args.get("category", ""),
        locality=request.args.get("locality", ""),
        user_lat=user_lat,
        user_lng=user_lng,
        sort_by=request.args.get("sort_by", "nearest"),
        available_only=available_only,
    )
    return jsonify(data), 200


@hospital_bp.get("/<int:hospital_id>")
@optional_auth
def hospital_detail(hospital_id: int):
    user_lat = safe_float(request.args.get("lat"))
    user_lng = safe_float(request.args.get("lng"))
    uid = g.current_user["id"] if g.current_user else None
    detail = get_hospital_detail(hospital_id, user_lat=user_lat, user_lng=user_lng, user_id=uid)
    if not detail:
        return jsonify({"error": "Hospital not found."}), 404
    return jsonify({"hospital": detail}), 200


@hospital_bp.post("/recommend")
def ai_recommend():
    data = request.get_json(silent=True) or {}
    query = (data.get("query") or "").strip()
    user_lat = safe_float(data.get("lat"))
    user_lng = safe_float(data.get("lng"))
    required_service = data.get("service")
    limit = min(int(data.get("limit", 6)), 12)

    result = recommend_hospitals(
        query=query,
        user_lat=user_lat,
        user_lng=user_lng,
        required_service=required_service,
        limit=limit,
    )
    return jsonify(result), 200


@hospital_bp.post("/wait-time/predict")
def predict_wait_time():
    data = request.get_json(silent=True) or {}
    pred = wait_time_predictor.predict(
        hospital_category=data.get("hospital_category", "General Hospital"),
        department_name=data.get("department", "General Medicine"),
        day_of_week=data.get("day_of_week"),
        hour_of_day=data.get("hour_of_day"),
        booked_count=int(data.get("booked_count", 18)),
        daily_capacity=int(data.get("daily_capacity", 80)),
    )
    return jsonify(pred), 200


@hospital_bp.post("/<int:hospital_id>/favourite")
@require_auth
def toggle_favourite(hospital_id: int):
    res, code = toggle_favourite_hospital(g.current_user["id"], hospital_id)
    return jsonify(res), code


@hospital_bp.post("/<int:hospital_id>/reviews")
@require_auth
def create_review(hospital_id: int):
    data = request.get_json(silent=True) or {}
    rating = data.get("rating")
    try:
        rating_int = int(rating)
    except (TypeError, ValueError):
        return jsonify({"error": "Rating must be an integer from 1 to 5."}), 400
    res, code = add_hospital_review(g.current_user["id"], hospital_id, rating_int, data.get("comment", ""))
    return jsonify(res), code
