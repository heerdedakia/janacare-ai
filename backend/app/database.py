import json
import os
import sqlite3
import uuid
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, Optional

from werkzeug.security import generate_password_hash

from backend.config.settings import Config
from backend.app.models.seed_data import get_seed_hospitals, get_seed_schemes

_mongo_client = None
_mongo_db = None
_db_mode = "sqlite_fallback"


def init_mongo_if_configured() -> Optional[Any]:
    """Connect to MongoDB Atlas if MONGODB_URI is provided and reachable."""
    global _mongo_client, _mongo_db, _db_mode
    uri = Config.MONGODB_URI
    if not uri:
        _db_mode = "sqlite_fallback"
        return None
    try:
        from pymongo import MongoClient

        client = MongoClient(uri, serverSelectionTimeoutMS=3000)
        client.admin.command("ping")
        _mongo_client = client
        _mongo_db = client[Config.MONGODB_DB_NAME]
        _db_mode = "mongodb_atlas"
        return _mongo_db
    except Exception:
        _mongo_client = None
        _mongo_db = None
        _db_mode = "sqlite_fallback"
        return None


def get_db_mode() -> str:
    return _db_mode


def get_mongo_db():
    return _mongo_db


def sync_mongo_doc(collection_name: str, doc: Dict[str, Any], key_field: str = "id") -> None:
    """Best-effort mirror to MongoDB Atlas when configured."""
    if _mongo_db is None:
        return
    try:
        key_val = doc.get(key_field)
        if key_val is not None:
            _mongo_db[collection_name].update_one(
                {key_field: key_val},
                {"$set": doc},
                upsert=True,
            )
    except Exception:
        pass


def get_db_connection() -> sqlite3.Connection:
    db_path = Path(Config.SQLITE_DB_PATH)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


def init_schema(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            full_name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            phone TEXT,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'admin')),
            preferred_language TEXT NOT NULL DEFAULT 'en',
            locality TEXT DEFAULT 'Jayanagar',
            age INTEGER,
            gender TEXT,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS hospitals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            category TEXT NOT NULL,
            address TEXT NOT NULL,
            locality TEXT NOT NULL,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            phone TEXT NOT NULL,
            email TEXT,
            operating_hours TEXT NOT NULL,
            emergency_services INTEGER NOT NULL DEFAULT 1,
            pharmacy_info TEXT,
            description TEXT,
            is_demo_record INTEGER NOT NULL DEFAULT 0,
            availability_note TEXT,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS departments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            hospital_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            head_doctor TEXT,
            daily_capacity INTEGER NOT NULL DEFAULT 60,
            UNIQUE(hospital_id, name),
            FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS facilities (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            hospital_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            cost_info TEXT,
            is_available INTEGER NOT NULL DEFAULT 1,
            UNIQUE(hospital_id, name),
            FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS doctors (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            hospital_id INTEGER NOT NULL,
            department_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            qualification TEXT NOT NULL,
            consultation_days TEXT NOT NULL,
            is_demo_record INTEGER NOT NULL DEFAULT 1,
            FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
            FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS appointment_slots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            hospital_id INTEGER NOT NULL,
            department_id INTEGER NOT NULL,
            doctor_id INTEGER,
            slot_date TEXT NOT NULL,
            slot_time TEXT NOT NULL,
            is_booked INTEGER NOT NULL DEFAULT 0,
            is_active INTEGER NOT NULL DEFAULT 1,
            UNIQUE(hospital_id, department_id, slot_date, slot_time),
            FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
            FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE,
            FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS appointments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            booking_id TEXT NOT NULL UNIQUE,
            token_number TEXT NOT NULL,
            qr_payload TEXT NOT NULL,
            user_id INTEGER NOT NULL,
            hospital_id INTEGER NOT NULL,
            department_id INTEGER NOT NULL,
            doctor_id INTEGER,
            slot_id INTEGER NOT NULL,
            appointment_date TEXT NOT NULL,
            appointment_time TEXT NOT NULL,
            patient_name TEXT NOT NULL,
            patient_age INTEGER,
            patient_phone TEXT NOT NULL,
            reason TEXT,
            status TEXT NOT NULL DEFAULT 'Confirmed' CHECK (status IN ('Confirmed', 'Completed', 'Cancelled')),
            is_simulated INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
            FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE,
            FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE SET NULL,
            FOREIGN KEY (slot_id) REFERENCES appointment_slots(id) ON DELETE CASCADE
        );

        CREATE UNIQUE INDEX IF NOT EXISTS idx_active_slot_booking
        ON appointments(slot_id) WHERE status != 'Cancelled';

        CREATE TABLE IF NOT EXISTS schemes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            category TEXT NOT NULL,
            short_description TEXT NOT NULL,
            about TEXT NOT NULL,
            benefits TEXT NOT NULL,
            eligibility TEXT NOT NULL,
            start_date TEXT,
            end_date TEXT,
            is_ongoing INTEGER NOT NULL DEFAULT 1,
            status TEXT NOT NULL DEFAULT 'Ongoing Scheme',
            location TEXT NOT NULL,
            cost_info TEXT NOT NULL,
            registration_procedure TEXT NOT NULL,
            required_documents_json TEXT NOT NULL,
            official_source TEXT NOT NULL,
            participating_hospitals_json TEXT NOT NULL,
            is_sample_data INTEGER NOT NULL DEFAULT 0,
            view_count INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS scheme_eligibility (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scheme_id INTEGER NOT NULL,
            criterion TEXT NOT NULL,
            FOREIGN KEY (scheme_id) REFERENCES schemes(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS saved_schemes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            scheme_id INTEGER NOT NULL,
            saved_at TEXT NOT NULL,
            UNIQUE(user_id, scheme_id),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (scheme_id) REFERENCES schemes(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS reminders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            scheme_id INTEGER,
            title TEXT NOT NULL,
            reminder_date TEXT NOT NULL,
            reminder_time TEXT NOT NULL DEFAULT '09:00',
            notes TEXT,
            status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed', 'Dismissed')),
            created_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (scheme_id) REFERENCES schemes(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'system',
            link TEXT,
            is_read INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            hospital_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
            comment TEXT,
            created_at TEXT NOT NULL,
            FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS favourite_hospitals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            hospital_id INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            UNIQUE(user_id, hospital_id),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS analytics_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            event_type TEXT NOT NULL,
            label TEXT NOT NULL,
            metadata_json TEXT,
            created_at TEXT NOT NULL
        );
        """
    )
    conn.commit()


def ensure_slots_for_hospital_dept(
    conn: sqlite3.Connection,
    hospital_id: int,
    department_id: int,
    doctor_id: Optional[int] = None,
    days_ahead: int = 7,
) -> None:
    slot_times = ["09:30 AM", "10:15 AM", "11:00 AM", "11:45 AM", "02:00 PM", "02:45 PM", "03:30 PM"]
    today = date.today()
    for d_offset in range(days_ahead):
        s_date = (today + timedelta(days=d_offset)).isoformat()
        for s_time in slot_times:
            conn.execute(
                """
                INSERT OR IGNORE INTO appointment_slots
                (hospital_id, department_id, doctor_id, slot_date, slot_time, is_booked, is_active)
                VALUES (?, ?, ?, ?, ?, 0, 1)
                """,
                (hospital_id, department_id, doctor_id, s_date, s_time),
            )


def seed_database(conn: sqlite3.Connection) -> None:
    now = datetime.now(timezone.utc).isoformat()
    today = date.today()

    # Check if already seeded
    existing_hospitals = conn.execute("SELECT COUNT(*) FROM hospitals").fetchone()[0]
    if existing_hospitals > 0:
        return

    # 1. Seed Users
    citizen_hash = generate_password_hash("Citizen@123")
    admin_hash = generate_password_hash("Admin@123")

    conn.execute(
        """
        INSERT INTO users (full_name, email, phone, password_hash, role, preferred_language, locality, age, gender, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        ("Ananya Sharma", "citizen@janacare.in", "+91-9845011223", citizen_hash, "citizen", "en", "Jayanagar", 29, "Female", now),
    )
    citizen_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

    conn.execute(
        """
        INSERT INTO users (full_name, email, phone, password_hash, role, preferred_language, locality, age, gender, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        ("Dr. Arvind Rao (Health Admin)", "admin@janacare.in", "+91-8022211000", admin_hash, "admin", "en", "Shivajinagar", 44, "Male", now),
    )

    # 2. Seed Hospitals, Departments, Facilities, Doctors, Slots
    hospital_id_map: Dict[str, int] = {}
    for h in get_seed_hospitals():
        conn.execute(
            """
            INSERT INTO hospitals (
                name, category, address, locality, latitude, longitude, phone, email,
                operating_hours, emergency_services, pharmacy_info, description,
                is_demo_record, availability_note, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                h["name"],
                h["category"],
                h["address"],
                h["locality"],
                h["latitude"],
                h["longitude"],
                h["phone"],
                h["email"],
                h["operating_hours"],
                1 if h["emergency_services"] else 0,
                h["pharmacy_info"],
                h["description"],
                1 if h["is_demo_record"] else 0,
                h["availability_note"],
                now,
            ),
        )
        hid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        hospital_id_map[h["name"]] = hid

        for dept in h["departments"]:
            conn.execute(
                """
                INSERT INTO departments (hospital_id, name, head_doctor, daily_capacity)
                VALUES (?, ?, ?, ?)
                """,
                (hid, dept["name"], dept["head"], dept["daily_capacity"]),
            )
            did = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

            # Add 1 demonstration doctor per department
            conn.execute(
                """
                INSERT INTO doctors (hospital_id, department_id, name, qualification, consultation_days, is_demo_record)
                VALUES (?, ?, ?, ?, ?, 1)
                """,
                (hid, did, dept["head"], "MBBS, MD/MS (Govt Medical Roster - Demo)", "Mon - Sat",),
            )
            doc_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
            ensure_slots_for_hospital_dept(conn, hid, did, doc_id, days_ahead=7)

        for fac in h["facilities"]:
            conn.execute(
                """
                INSERT INTO facilities (hospital_id, name, category, cost_info, is_available)
                VALUES (?, ?, ?, ?, 1)
                """,
                (hid, fac["name"], fac["category"], fac["cost_info"]),
            )

    # 3. Seed Schemes & Eligibility
    scheme_ids = []
    for idx, s in enumerate(get_seed_schemes()):
        conn.execute(
            """
            INSERT INTO schemes (
                name, category, short_description, about, benefits, eligibility,
                start_date, end_date, is_ongoing, status, location, cost_info,
                registration_procedure, required_documents_json, official_source,
                participating_hospitals_json, is_sample_data, view_count, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                s["name"],
                s["category"],
                s["short_description"],
                s["about"],
                s["benefits"],
                s["eligibility"],
                s["start_date"],
                s["end_date"],
                1 if s["is_ongoing"] else 0,
                s["status"],
                s["location"],
                s["cost_info"],
                s["registration_procedure"],
                json.dumps(s["required_documents"]),
                s["official_source"],
                json.dumps(s["participating_hospitals"]),
                1 if s["is_sample_data"] else 0,
                45 + (10 - idx) * 18,
                now,
            ),
        )
        sid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        scheme_ids.append(sid)

        for crit in s.get("eligibility_criteria", []):
            conn.execute(
                "INSERT INTO scheme_eligibility (scheme_id, criterion) VALUES (?, ?)",
                (sid, crit),
            )

    # 4. Seed Sample Saved Schemes, Reminders, Notifications, Appointments, Reviews for Demo Citizen
    if len(scheme_ids) >= 10:
        # Save AB-ArK and two sample campaigns
        for sid in [scheme_ids[0], scheme_ids[7], scheme_ids[8], scheme_ids[9]]:
            conn.execute(
                "INSERT OR IGNORE INTO saved_schemes (user_id, scheme_id, saved_at) VALUES (?, ?, ?)",
                (citizen_id, sid, now),
            )

        # Reminders
        conn.execute(
            """
            INSERT INTO reminders (user_id, scheme_id, title, reminder_date, reminder_time, notes, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'Active', ?)
            """,
            (
                citizen_id,
                scheme_ids[8],
                "Eye & Cataract Camp Launch Check",
                (today + timedelta(days=7)).isoformat(),
                "09:00",
                "Bring Aadhaar card to Jayanagar General Hospital Ophthalmology desk.",
                now,
            ),
        )
        conn.execute(
            """
            INSERT INTO reminders (user_id, scheme_id, title, reminder_date, reminder_time, notes, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'Active', ?)
            """,
            (
                citizen_id,
                scheme_ids[9],
                "Maternal & Paediatric Camp Closing Soon",
                (today + timedelta(days=1)).isoformat(),
                "10:00",
                "Registration closes in 2 days — confirm morning visit.",
                now,
            ),
        )

        # Notifications
        conn.execute(
            """
            INSERT INTO notifications (user_id, title, message, category, link, is_read, created_at)
            VALUES (?, ?, ?, 'reminder', ?, 0, ?)
            """,
            (
                citizen_id,
                "Campaign Starts in 7 Days",
                "Your saved healthcare campaign '[Sample Campaign] South & East Bengaluru Free Eye & Cataract Camp' begins in 7 days.",
                f"/schemes/{scheme_ids[8]}",
                now,
            ),
        )
        conn.execute(
            """
            INSERT INTO notifications (user_id, title, message, category, link, is_read, created_at)
            VALUES (?, ?, ?, 'deadline', ?, 0, ?)
            """,
            (
                citizen_id,
                "Registration Closing in 2 Days",
                "Registration for your saved scheme '[Sample Campaign] Monsoon Maternal & Paediatric Wellness Camp' closes in 2 days.",
                f"/schemes/{scheme_ids[9]}",
                now,
            ),
        )

    # Seed one upcoming confirmed appointment & one past completed appointment for Demo Citizen
    jayanagar_id = hospital_id_map.get("Jayanagar General Hospital")
    minto_id = hospital_id_map.get("Minto Ophthalmic Hospital")
    if jayanagar_id and minto_id:
        jgh_dept = conn.execute(
            "SELECT id FROM departments WHERE hospital_id = ? AND name = 'Ophthalmology'",
            (jayanagar_id,),
        ).fetchone()
        if jgh_dept:
            upcoming_date = (today + timedelta(days=2)).isoformat()
            slot = conn.execute(
                """
                SELECT id, doctor_id, slot_date, slot_time FROM appointment_slots
                WHERE hospital_id = ? AND department_id = ? AND slot_date = ? AND is_booked = 0
                LIMIT 1
                """,
                (jayanagar_id, jgh_dept["id"], upcoming_date),
            ).fetchone()
            if slot:
                conn.execute("UPDATE appointment_slots SET is_booked = 1 WHERE id = ?", (slot["id"],))
                bid = f"JC-{uuid.uuid4().hex[:8].upper()}"
                qr_payload = json.dumps({
                    "booking_id": bid,
                    "token": "JC-OPD-104",
                    "hospital": "Jayanagar General Hospital",
                    "department": "Ophthalmology",
                    "date": slot["slot_date"],
                    "time": slot["slot_time"],
                    "simulated_prototype": True,
                })
                conn.execute(
                    """
                    INSERT INTO appointments (
                        booking_id, token_number, qr_payload, user_id, hospital_id, department_id,
                        doctor_id, slot_id, appointment_date, appointment_time, patient_name,
                        patient_age, patient_phone, reason, status, is_simulated, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed', 1, ?)
                    """,
                    (
                        bid,
                        "JC-OPD-104",
                        qr_payload,
                        citizen_id,
                        jayanagar_id,
                        jgh_dept["id"],
                        slot["doctor_id"],
                        slot["id"],
                        slot["slot_date"],
                        slot["slot_time"],
                        "Ananya Sharma",
                        29,
                        "+91-9845011223",
                        "Routine eye checkup & vision screening",
                        now,
                    ),
                )

        # Past completed appointment at Minto
        minto_dept = conn.execute(
            "SELECT id FROM departments WHERE hospital_id = ? AND name = 'Ophthalmology'",
            (minto_id,),
        ).fetchone()
        if minto_dept:
            past_date = (today - timedelta(days=9)).isoformat()
            conn.execute(
                """
                INSERT OR IGNORE INTO appointment_slots
                (hospital_id, department_id, doctor_id, slot_date, slot_time, is_booked, is_active)
                VALUES (?, ?, NULL, ?, '10:15 AM', 1, 1)
                """,
                (minto_id, minto_dept["id"], past_date),
            )
            past_slot = conn.execute(
                "SELECT id FROM appointment_slots WHERE hospital_id = ? AND department_id = ? AND slot_date = ? AND slot_time = '10:15 AM'",
                (minto_id, minto_dept["id"], past_date),
            ).fetchone()
            if past_slot:
                bid_past = f"JC-{uuid.uuid4().hex[:8].upper()}"
                conn.execute(
                    """
                    INSERT INTO appointments (
                        booking_id, token_number, qr_payload, user_id, hospital_id, department_id,
                        doctor_id, slot_id, appointment_date, appointment_time, patient_name,
                        patient_age, patient_phone, reason, status, is_simulated, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, '10:15 AM', ?, 29, ?, ?, 'Completed', 1, ?)
                    """,
                    (
                        bid_past,
                        "JC-OPD-089",
                        json.dumps({"booking_id": bid_past, "token": "JC-OPD-089", "simulated_prototype": True}),
                        citizen_id,
                        minto_id,
                        minto_dept["id"],
                        past_slot["id"],
                        past_date,
                        "Ananya Sharma",
                        "+91-9845011223",
                        "Annual vision refraction test",
                        (datetime.now(timezone.utc) - timedelta(days=9)).isoformat(),
                    ),
                )

        # Favourite hospitals & Review
        conn.execute(
            "INSERT OR IGNORE INTO favourite_hospitals (user_id, hospital_id, created_at) VALUES (?, ?, ?)",
            (citizen_id, jayanagar_id, now),
        )
        conn.execute(
            "INSERT OR IGNORE INTO favourite_hospitals (user_id, hospital_id, created_at) VALUES (?, ?, ?)",
            (citizen_id, minto_id, now),
        )
        conn.execute(
            """
            INSERT INTO reviews (hospital_id, user_id, rating, comment, created_at)
            VALUES (?, ?, 5, ?, ?)
            """,
            (
                jayanagar_id,
                citizen_id,
                "Clean OPD wing and helpful Arogya Mitra guidance desk for AB-ArK queries.",
                now,
            ),
        )

    # Seed analytics events for rich initial admin charts
    sample_searches = [
        ("search_service", "Ophthalmology"),
        ("search_service", "Ophthalmology"),
        ("search_service", "General Medicine"),
        ("search_service", "General Medicine"),
        ("search_service", "General Medicine"),
        ("search_service", "Gynaecology"),
        ("search_service", "Paediatrics"),
        ("search_service", "Cardiology"),
        ("search_service", "Dermatology"),
        ("search_service", "Blood Tests"),
        ("search_service", "Oncology & Cancer Screening"),
    ]
    for ev_type, label in sample_searches:
        conn.execute(
            "INSERT INTO analytics_events (event_type, label, metadata_json, created_at) VALUES (?, ?, ?, ?)",
            (ev_type, label, json.dumps({"source": "seed"}), now),
        )

    conn.commit()


def init_db() -> None:
    init_mongo_if_configured()
    conn = get_db_connection()
    try:
        init_schema(conn)
        seed_database(conn)
    finally:
        conn.close()
