from datetime import datetime, timedelta, timezone
from functools import wraps
from typing import Any, Dict, Optional, Tuple

import jwt
from flask import g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from backend.app.database import get_db_connection, sync_mongo_doc
from backend.app.utils.validators import validate_email
from backend.config.settings import Config


def _serialize_user(row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "phone": row["phone"],
        "role": row["role"],
        "preferred_language": row["preferred_language"],
        "locality": row["locality"],
        "age": row["age"],
        "gender": row["gender"],
        "created_at": row["created_at"],
    }


def _create_token(user_id: int, role: str, email: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "role": role,
        "email": email,
        "iat": now,
        "exp": now + timedelta(hours=Config.JWT_EXPIRY_HOURS),
    }
    return jwt.encode(payload, Config.JWT_SECRET_KEY, algorithm="HS256")


def decode_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        return jwt.decode(token, Config.JWT_SECRET_KEY, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None


def register_user(data: Dict[str, Any]) -> Tuple[Dict[str, Any], int]:
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    phone = (data.get("phone") or "").strip()
    locality = (data.get("locality") or "Jayanagar").strip()
    preferred_language = data.get("preferred_language") or "en"
    age = data.get("age")
    gender = data.get("gender")

    if not full_name or len(full_name) < 2:
        return {"error": "Full name must be at least 2 characters."}, 400
    if not validate_email(email):
        return {"error": "Please enter a valid email address."}, 400
    if len(password) < 6:
        return {"error": "Password must be at least 6 characters long."}, 400

    conn = get_db_connection()
    try:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
        if existing:
            return {"error": "An account with this email already exists."}, 409

        now = datetime.now(timezone.utc).isoformat()
        pw_hash = generate_password_hash(password)
        # Public registration always creates 'citizen' role for security
        conn.execute(
            """
            INSERT INTO users (full_name, email, phone, password_hash, role, preferred_language, locality, age, gender, created_at)
            VALUES (?, ?, ?, ?, 'citizen', ?, ?, ?, ?, ?)
            """,
            (full_name, email, phone, pw_hash, preferred_language, locality, age, gender, now),
        )
        uid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        conn.execute(
            """
            INSERT INTO notifications (user_id, title, message, category, link, is_read, created_at)
            VALUES (?, ?, ?, 'system', '/dashboard', 0, ?)
            """,
            (
                uid,
                "Welcome to JanaCare AI",
                "Explore nearby Bengaluru government hospitals, AI recommendations, and government healthcare schemes.",
                now,
            ),
        )
        conn.commit()
        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        user_dict = _serialize_user(user_row)
        sync_mongo_doc("users", user_dict)
        token = _create_token(uid, user_dict["role"], user_dict["email"])
        return {"token": token, "user": user_dict}, 201
    finally:
        conn.close()


def login_user(email: str, password: str) -> Tuple[Dict[str, Any], int]:
    email_clean = (email or "").strip().lower()
    if not email_clean or not password:
        return {"error": "Email and password are required."}, 400

    conn = get_db_connection()
    try:
        user_row = conn.execute("SELECT * FROM users WHERE email = ?", (email_clean,)).fetchone()
        if not user_row or not check_password_hash(user_row["password_hash"], password):
            return {"error": "Invalid email or password."}, 401
        user_dict = _serialize_user(user_row)
        token = _create_token(user_row["id"], user_row["role"], user_row["email"])
        return {"token": token, "user": user_dict}, 200
    finally:
        conn.close()


def get_user_by_id(user_id: int) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return _serialize_user(row) if row else None
    finally:
        conn.close()


def update_user_profile(user_id: int, data: Dict[str, Any]) -> Tuple[Dict[str, Any], int]:
    conn = get_db_connection()
    try:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not row:
            return {"error": "User not found."}, 404

        full_name = (data.get("full_name") or row["full_name"]).strip()
        phone = (data.get("phone") if data.get("phone") is not None else row["phone"])
        locality = (data.get("locality") or row["locality"]).strip()
        preferred_language = data.get("preferred_language") or row["preferred_language"]
        age = data.get("age") if data.get("age") != "" else row["age"]
        gender = data.get("gender") if data.get("gender") is not None else row["gender"]

        conn.execute(
            """
            UPDATE users
            SET full_name = ?, phone = ?, locality = ?, preferred_language = ?, age = ?, gender = ?
            WHERE id = ?
            """,
            (full_name, phone, locality, preferred_language, age, gender, user_id),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        user_dict = _serialize_user(updated)
        sync_mongo_doc("users", user_dict)
        return {"user": user_dict}, 200
    finally:
        conn.close()


def _extract_optional_user() -> Optional[Dict[str, Any]]:
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None
    token = auth_header.split(" ", 1)[1].strip()
    payload = decode_token(token)
    if not payload:
        return None
    try:
        user_id = int(payload["sub"])
    except (KeyError, ValueError, TypeError):
        return None
    return get_user_by_id(user_id)


def optional_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        g.current_user = _extract_optional_user()
        return fn(*args, **kwargs)

    return wrapper


def require_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = _extract_optional_user()
        if not user:
            return jsonify({"error": "Authentication required."}), 401
        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def require_admin(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = _extract_optional_user()
        if not user:
            return jsonify({"error": "Authentication required."}), 401
        if user.get("role") != "admin":
            return jsonify({"error": "Administrator access required."}), 403
        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper
