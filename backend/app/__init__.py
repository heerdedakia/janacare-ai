from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

from backend.app.database import get_db_mode, init_db
from backend.app.routes.admin_routes import admin_bp
from backend.app.routes.appointment_routes import appointment_bp
from backend.app.routes.assistant_routes import assistant_bp
from backend.app.routes.auth_routes import auth_bp
from backend.app.routes.dashboard_routes import dashboard_bp
from backend.app.routes.hospital_routes import hospital_bp
from backend.app.routes.reminder_routes import reminder_bp
from backend.app.routes.scheme_routes import scheme_bp
from backend.config.settings import Config


def create_app() -> Flask:
    dist_dir = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
    app = Flask(__name__, static_folder=str(dist_dir) if dist_dir.exists() else None, static_url_path="/")
    app.config.from_object(Config)
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    init_db()

    app.register_blueprint(auth_bp)
    app.register_blueprint(hospital_bp)
    app.register_blueprint(appointment_bp)
    app.register_blueprint(scheme_bp)
    app.register_blueprint(reminder_bp)
    app.register_blueprint(assistant_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(dashboard_bp)

    @app.get("/api/health")
    def health():
        return jsonify({
            "status": "ok",
            "service": "JanaCare AI API",
            "database_mode": get_db_mode(),
            "region": "Bengaluru, Karnataka",
        }), 200

    if dist_dir.exists():
        @app.get("/", defaults={"path": ""})
        @app.get("/<path:path>")
        def serve_spa(path: str):
            if path.startswith("api/"):
                return jsonify({"error": "Requested resource not found."}), 404
            target = dist_dir / path
            if path and target.exists() and target.is_file():
                return send_from_directory(str(dist_dir), path)
            return send_from_directory(str(dist_dir), "index.html")

    @app.errorhandler(404)
    def not_found(_err):
        if dist_dir.exists() and not request.path.startswith("/api/"):
            return send_from_directory(str(dist_dir), "index.html")
        return jsonify({"error": "Requested resource not found."}), 404

    @app.errorhandler(500)
    def server_error(_err):
        return jsonify({"error": "Internal server error."}), 500

    return app
