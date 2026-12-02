from datetime import date
from typing import Any, Dict, List, Optional

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from backend.app.ai.nlp_engine import nlp_engine
from backend.app.ai.wait_time_model import wait_time_predictor
from backend.app.database import get_db_connection
from backend.app.utils.geo import BENGALURU_CENTER, haversine_km


def recommend_hospitals(
    query: str = "",
    user_lat: Optional[float] = None,
    user_lng: Optional[float] = None,
    required_service: Optional[str] = None,
    limit: int = 6,
) -> Dict[str, Any]:
    """
    AI-powered hospital recommendation engine ranking Bengaluru government hospitals using:
    1. Required department / diagnostic service match + Scikit-learn TF-IDF relevance (40%)
    2. Geographic proximity via Haversine distance (25%)
    3. Verified facility & emergency coverage (15%)
    4. Live demonstration appointment slot availability (10%)
    5. Scikit-learn estimated waiting time prediction (10%)
    """
    parsed = nlp_engine.parse_query(query or "")
    target_service = required_service or parsed["required_service"]

    # Prefer location extracted from query if user explicitly mentioned a locality,
    # otherwise fall back to browser coordinates or Bengaluru center.
    if parsed["location_detected"]:
        ref_lat = parsed["latitude"]
        ref_lng = parsed["longitude"]
        ref_label = parsed["locality"]
    elif user_lat is not None and user_lng is not None:
        ref_lat = float(user_lat)
        ref_lng = float(user_lng)
        ref_label = "Your Current Location"
    else:
        ref_lat, ref_lng = BENGALURU_CENTER
        ref_label = "Bengaluru City Center"

    conn = get_db_connection()
    try:
        hospitals = conn.execute("SELECT * FROM hospitals").fetchall()
        today_str = date.today().isoformat()

        # Build TF-IDF corpus across all hospitals for semantic query alignment
        docs = []
        hospital_bundles = []
        for h in hospitals:
            depts = conn.execute(
                "SELECT id, name, head_doctor, daily_capacity FROM departments WHERE hospital_id = ?",
                (h["id"],),
            ).fetchall()
            facs = conn.execute(
                "SELECT name, category, cost_info FROM facilities WHERE hospital_id = ? AND is_available = 1",
                (h["id"],),
            ).fetchall()

            dept_names = [d["name"] for d in depts]
            fac_names = [f["name"] for f in facs]
            text_blob = " ".join([h["name"], h["category"], h["locality"], h["description"] or ""] + dept_names + fac_names)
            docs.append(text_blob)
            hospital_bundles.append((h, depts, facs, dept_names, fac_names))

        tfidf_scores = [0.0] * len(docs)
        search_text = f"{query} {target_service}".strip()
        if docs and search_text:
            vec = TfidfVectorizer(stop_words="english")
            mat = vec.fit_transform(docs + [search_text])
            sims = cosine_similarity(mat[-1], mat[:-1])[0]
            tfidf_scores = [float(s) for s in sims]

        ranked = []
        for idx, (h, depts, facs, dept_names, fac_names) in enumerate(hospital_bundles):
            dist_km = haversine_km(ref_lat, ref_lng, h["latitude"], h["longitude"])

            # 1. Service / Department match (0 - 40 pts)
            t_lower = target_service.lower()
            matched_dept = next(
                (d for d in depts if t_lower in d["name"].lower() or d["name"].lower() in t_lower),
                None,
            )
            matched_fac = next(
                (f for f in facs if t_lower in f["name"].lower() or f["name"].lower() in t_lower),
                None,
            )

            # Special oncology/cervical cross-match
            if not matched_dept and "cancer" in t_lower:
                matched_dept = next((d for d in depts if "oncology" in d["name"].lower()), None)
            if not matched_dept and "eye" in t_lower:
                matched_dept = next((d for d in depts if "ophthalmology" in d["name"].lower()), None)

            if matched_dept or matched_fac:
                service_score = 34.0 + min(6.0, tfidf_scores[idx] * 12.0)
            else:
                service_score = min(18.0, tfidf_scores[idx] * 35.0)

            # 2. Distance score (0 - 25 pts, drops smoothly over 18 km)
            distance_score = max(2.0, 25.0 * max(0.0, 1.0 - (dist_km / 18.0)))

            # 3. Facility richness & emergency score (0 - 15 pts)
            facility_score = min(11.0, len(facs) * 2.2) + (4.0 if h["emergency_services"] else 0.0)

            # 4. Demonstration slot availability (0 - 10 pts)
            dept_id_for_slots = matched_dept["id"] if matched_dept else (depts[0]["id"] if depts else None)
            open_slots = 0
            booked_today = 12
            if dept_id_for_slots:
                open_slots = conn.execute(
                    """
                    SELECT COUNT(*) FROM appointment_slots
                    WHERE hospital_id = ? AND department_id = ? AND slot_date >= ? AND is_booked = 0 AND is_active = 1
                    """,
                    (h["id"], dept_id_for_slots, today_str),
                ).fetchone()[0]
                booked_today = conn.execute(
                    """
                    SELECT COUNT(*) FROM appointment_slots
                    WHERE hospital_id = ? AND department_id = ? AND slot_date = ? AND is_booked = 1
                    """,
                    (h["id"], dept_id_for_slots, today_str),
                ).fetchone()[0]

            slot_score = 10.0 if open_slots >= 5 else (6.0 if open_slots > 0 else 1.0)

            # 5. ML Wait-time prediction (0 - 10 pts)
            dept_label = matched_dept["name"] if matched_dept else (dept_names[0] if dept_names else "General Medicine")
            cap = matched_dept["daily_capacity"] if matched_dept else 80
            wait_info = wait_time_predictor.predict(
                hospital_category=h["category"],
                department_name=dept_label,
                booked_count=max(8, booked_today * 5),
                daily_capacity=cap,
            )
            est_wait = wait_info["estimated_minutes"]
            wait_score = max(1.0, 10.0 * max(0.0, 1.0 - (est_wait - 10) / 60.0))

            total_score = round(service_score + distance_score + facility_score + slot_score + wait_score, 1)

            # Build clear explanation
            reasons = []
            if matched_dept:
                reasons.append(f"offers dedicated {matched_dept['name']}")
            elif matched_fac:
                reasons.append(f"provides {matched_fac['name']}")
            else:
                reasons.append(f"is a multi-department {h['category']}")

            if dist_km <= 3.5:
                reasons.append(f"is very close ({dist_km} km from {ref_label})")
            else:
                reasons.append(f"is {dist_km} km from {ref_label}")

            if open_slots > 0:
                reasons.append(f"has {open_slots} demo OPD slots available")

            explanation = (
                "Recommended because it "
                + ", ".join(reasons[:-1])
                + (f", and {reasons[-1]}" if len(reasons) > 1 else reasons[0])
                + "."
            )

            ranked.append({
                "hospital_id": h["id"],
                "name": h["name"],
                "category": h["category"],
                "address": h["address"],
                "locality": h["locality"],
                "latitude": h["latitude"],
                "longitude": h["longitude"],
                "distance_km": dist_km,
                "matched_service": matched_dept["name"] if matched_dept else (matched_fac["name"] if matched_fac else dept_label),
                "service_match": bool(matched_dept or matched_fac),
                "departments": dept_names,
                "facilities": fac_names,
                "emergency_services": bool(h["emergency_services"]),
                "open_demo_slots": open_slots,
                "appointment_availability": f"Demo availability ({open_slots} open slots)" if open_slots > 0 else "Limited demo slots",
                "estimated_wait_minutes": est_wait,
                "wait_prediction": wait_info,
                "recommendation_score": total_score,
                "score_breakdown": {
                    "service_match": round(service_score, 1),
                    "proximity": round(distance_score, 1),
                    "facilities": round(facility_score, 1),
                    "slot_availability": round(slot_score, 1),
                    "wait_time_efficiency": round(wait_score, 1),
                },
                "explanation": explanation,
            })

        ranked.sort(key=lambda item: item["recommendation_score"], reverse=True)

        return {
            "nlp_analysis": {
                **parsed,
                "required_service": target_service,
                "reference_location": ref_label,
                "reference_coordinates": {"latitude": ref_lat, "longitude": ref_lng},
            },
            "recommendations": ranked[:limit],
            "total_evaluated": len(ranked),
        }
    finally:
        conn.close()
