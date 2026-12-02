from flask import Blueprint, jsonify, request

from backend.app.ai.assistant_service import handle_assistant_query
from backend.app.utils.validators import safe_float

assistant_bp = Blueprint("assistant", __name__, url_prefix="/api/assistant")


@assistant_bp.post("/chat")
def chat():
    data = request.get_json(silent=True) or {}
    message = (data.get("message") or "").strip()
    if not message:
        return jsonify({"error": "Please enter a message or question."}), 400

    language = data.get("language")
    user_lat = safe_float(data.get("lat"))
    user_lng = safe_float(data.get("lng"))

    res = handle_assistant_query(
        message=message,
        language=language,
        user_lat=user_lat,
        user_lng=user_lng,
    )
    return jsonify(res), 200
