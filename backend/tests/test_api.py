import os
import sys
from pathlib import Path

import pytest

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))


@pytest.fixture()
def client(tmp_path):
    db_file = tmp_path / "test_janacare.db"
    os.environ["SQLITE_DB_PATH"] = str(db_file)
    os.environ["MONGODB_URI"] = ""

    from backend.config.settings import Config
    Config.SQLITE_DB_PATH = str(db_file)
    Config.MONGODB_URI = ""

    from backend.app import create_app
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as test_client:
        yield test_client


def _auth_header(client, email, password):
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200
    token = resp.get_json()["token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_and_public_stats(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.get_json()["status"] == "ok"

    stats = client.get("/api/dashboard/public-stats")
    assert stats.status_code == 200
    assert stats.get_json()["hospitals_listed"] >= 10


def test_auth_and_rbac(client):
    # Register new citizen
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Kiran Test",
            "email": "kiran.test@janacare.in",
            "password": "Password123",
            "locality": "Malleswaram",
        },
    )
    assert reg.status_code == 201
    c_headers = {"Authorization": f"Bearer {reg.get_json()['token']}"}

    # Citizen cannot access admin analytics
    forbidden = client.get("/api/admin/analytics", headers=c_headers)
    assert forbidden.status_code == 403

    # Admin can access admin analytics
    a_headers = _auth_header(client, "admin@janacare.in", "Admin@123")
    ok = client.get("/api/admin/analytics", headers=a_headers)
    assert ok.status_code == 200
    assert "summary" in ok.get_json()


def test_hospital_search_and_ai_recommendation(client):
    h_res = client.get("/api/hospitals?department=Ophthalmology&lat=12.9250&lng=77.5938")
    assert h_res.status_code == 200
    hospitals = h_res.get_json()["hospitals"]
    assert len(hospitals) >= 2

    rec = client.post(
        "/api/hospitals/recommend",
        json={"query": "I need an eye checkup near Jayanagar"},
    )
    assert rec.status_code == 200
    body = rec.get_json()
    assert body["nlp_analysis"]["required_service"] == "Ophthalmology"
    assert "Jayanagar" in body["nlp_analysis"]["reference_location"]
    assert len(body["recommendations"]) > 0
    assert body["recommendations"][0]["wait_prediction"]["is_demo_prediction"] is True


def test_appointment_booking_and_duplicate_prevention(client):
    c_headers = _auth_header(client, "citizen@janacare.in", "Citizen@123")

    h_list = client.get("/api/hospitals").get_json()["hospitals"]
    hosp = h_list[0]
    dept_id = hosp["departments"][0]["id"]

    slots_res = client.get(f"/api/appointments/slots?hospital_id={hosp['id']}&department_id={dept_id}")
    assert slots_res.status_code == 200
    open_slot = next(s for s in slots_res.get_json()["slots"] if not s["is_booked"])

    # First booking succeeds
    b1 = client.post(
        "/api/appointments",
        headers=c_headers,
        json={
            "slot_id": open_slot["id"],
            "patient_name": "Ananya Sharma",
            "patient_phone": "+91-9845011223",
            "reason": "General Checkup",
        },
    )
    assert b1.status_code == 201
    appt_id = b1.get_json()["appointment"]["id"]

    # Second booking on same slot MUST fail with 409 Conflict
    b2 = client.post(
        "/api/appointments",
        headers=c_headers,
        json={
            "slot_id": open_slot["id"],
            "patient_name": "Another Citizen",
            "patient_phone": "+91-9900011122",
        },
    )
    assert b2.status_code == 409

    # Cancel releases slot
    cancel = client.post(f"/api/appointments/{appt_id}/cancel", headers=c_headers)
    assert cancel.status_code == 200


def test_schemes_reminders_and_multilingual_assistant(client):
    c_headers = _auth_header(client, "citizen@janacare.in", "Citizen@123")

    schemes = client.get("/api/schemes?free_only=true").get_json()["schemes"]
    assert len(schemes) >= 5
    sid = schemes[0]["id"]

    save_res = client.post(f"/api/schemes/{sid}/save", headers=c_headers)
    assert save_res.status_code in (200, 201)

    rem_res = client.post(
        "/api/reminders",
        headers=c_headers,
        json={"scheme_id": sid, "title": "Check documents", "reminder_date": "2026-12-20", "reminder_time": "09:30"},
    )
    assert rem_res.status_code == 201

    # Multilingual Assistant (English, Kannada, Hindi)
    for lang, msg in [
        ("en", "Which hospitals provide free blood tests?"),
        ("kn", "ಜಯನಗರ ಹತ್ತಿರ ಕಣ್ಣಿನ ಪರೀಕ್ಷೆ ಆಸ್ಪತ್ರೆ"),
        ("hi", "सरकारी स्वास्थ्य योजनाएं दिखाएं"),
    ]:
        chat = client.post("/api/assistant/chat", json={"message": msg, "language": lang})
        assert chat.status_code == 200
        data = chat.get_json()
        assert data["language"] == lang
        assert "disclaimer" in data and len(data["disclaimer"]) > 10


def test_admin_crud_and_scheme_update_notifications(client):
    c_headers = _auth_header(client, "citizen@janacare.in", "Citizen@123")
    a_headers = _auth_header(client, "admin@janacare.in", "Admin@123")

    # Admin creates a hospital
    h_create = client.post(
        "/api/admin/hospitals",
        headers=a_headers,
        json={
            "name": "Test Taluk Hospital",
            "category": "Taluk General Hospital",
            "address": "Hebbal Ring Road, Bengaluru",
            "locality": "Hebbal",
            "latitude": 13.0358,
            "longitude": 77.5970,
            "phone": "080-23456789",
            "departments": ["General Medicine", "Ophthalmology"],
            "facilities": ["Blood Tests", "X-ray"],
        },
    )
    assert h_create.status_code == 201
    new_hid = h_create.get_json()["hospital"]["id"]

    # Admin updates & deletes hospital
    h_upd = client.put(f"/api/admin/hospitals/{new_hid}", headers=a_headers, json={"phone": "080-29999999"})
    assert h_upd.status_code == 200
    assert client.delete(f"/api/admin/hospitals/{new_hid}", headers=a_headers).status_code == 200

    # Citizen saves scheme 2 (not pre-saved), then admin updates its status/dates -> citizen receives notification
    save_resp = client.post("/api/schemes/2/save", headers=c_headers)
    assert save_resp.get_json()["is_saved"] is True
    s_upd = client.put("/api/admin/schemes/2", headers=a_headers, json={"status": "Active", "end_date": "2026-12-31"})
    assert s_upd.status_code == 200
    notifs = client.get("/api/notifications", headers=c_headers).get_json()["notifications"]
    assert any("Schedule Updated" in n["title"] for n in notifs)

