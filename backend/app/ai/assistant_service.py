import json
from typing import Any, Dict, List, Optional

from backend.app.ai.nlp_engine import detect_language, nlp_engine
from backend.app.ai.recommendation_engine import recommend_hospitals
from backend.app.database import get_db_connection

DISCLAIMERS = {
    "en": "Disclaimer: JanaCare Assistant provides healthcare facility navigation and public scheme information only — not medical diagnosis, prescriptions, or clinical advice. In an emergency, call 108 or visit the nearest 24x7 emergency department.",
    "kn": "ಹಕ್ಕು ನಿರಾಕರಣೆ: ಜನಕೇರ್ ಸಹಾಯಕವು ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ ಮಾರ್ಗದರ್ಶನ ಮತ್ತು ಆರೋಗ್ಯ ಯೋಜನೆಗಳ ಮಾಹಿತಿಯನ್ನು ಮಾತ್ರ ನೀಡುತ್ತದೆ — ಇದು ವೈದ್ಯಕೀಯ ಸಲಹೆ ಅಥವಾ ರೋಗನಿರ್ಣಯವಲ್ಲ. ತುರ್ತು ಸಂದರ್ಭದಲ್ಲಿ 108ಕ್ಕೆ ಕರೆ ಮಾಡಿ.",
    "hi": "अस्वीकरण: जनकेयर सहायक केवल सरकारी अस्पताल मार्गदर्शन और स्वास्थ्य योजनाओं की जानकारी प्रदान करता है — यह चिकित्सा निदान या सलाह नहीं है। आपात स्थिति में 108 पर कॉल करें।",
}


def _search_schemes_for_query(query: str, service: Optional[str]) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        rows = conn.execute("SELECT * FROM schemes").fetchall()
        q_lower = (query or "").lower()
        svc_lower = (service or "").lower()
        matched = []
        for r in rows:
            blob = " ".join([
                r["name"],
                r["category"],
                r["short_description"],
                r["benefits"],
                r["eligibility"],
            ]).lower()
            score = 0
            for token in q_lower.split():
                if len(token) > 2 and token in blob:
                    score += 2
            if svc_lower and any(w in blob for w in svc_lower.split() if len(w) > 3):
                score += 3
            if "cervical" in q_lower and "cervical" in blob:
                score += 5
            if "cancer" in q_lower and "cancer" in blob:
                score += 5
            if "eye" in q_lower and ("eye" in blob or "cataract" in blob):
                score += 5
            if "scheme" in q_lower or "eligible" in q_lower or "ಯೋಜನೆ" in q_lower or "योजना" in q_lower:
                if r["status"] in ("Active", "Ongoing Scheme", "Registration Closing Soon"):
                    score += 1
            if score > 0:
                matched.append((score, r))

        matched.sort(key=lambda x: x[0], reverse=True)
        # If user specifically asked for active schemes and no specific keyword matched, return top active schemes
        if not matched and any(w in q_lower for w in ["scheme", "schemes", "active", "yojana", "ಯೋಜನೆ", "योजना"]):
            matched = [(1, r) for r in rows[:4]]

        return [
            {
                "id": r["id"],
                "name": r["name"],
                "category": r["category"],
                "status": r["status"],
                "cost_info": r["cost_info"],
                "eligibility": r["eligibility"],
                "is_sample_data": bool(r["is_sample_data"]),
            }
            for _, r in matched[:3]
        ]
    finally:
        conn.close()


def handle_assistant_query(
    message: str,
    language: Optional[str] = None,
    user_lat: Optional[float] = None,
    user_lng: Optional[float] = None,
) -> Dict[str, Any]:
    lang = detect_language(message, language)
    parsed = nlp_engine.parse_query(message, preferred_lang=lang)
    intent = parsed["intent"]
    service = parsed["required_service"]

    hospitals_result = recommend_hospitals(
        query=message,
        user_lat=user_lat,
        user_lng=user_lng,
        required_service=service if parsed["service_explicitly_matched"] else None,
        limit=3,
    )
    top_hospitals = hospitals_result["recommendations"]
    matched_schemes = _search_schemes_for_query(message, service if parsed["service_explicitly_matched"] else None)

    nav_links = []

    if intent == "greeting":
        if lang == "kn":
            reply = "ನಮಸ್ಕಾರ! ನಾನು ಜನಕೇರ್ ಸಹಾಯಕ. ಬೆಂಗಳೂರಿನ ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆಗಳು, ಕಣ್ಣು/ರಕ್ತ ಪರೀಕ್ಷೆ ಸೇವೆಗಳು, ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕಿಂಗ್ ಮತ್ತು ಸರ್ಕಾರಿ ಆರೋಗ್ಯ ಯೋಜನೆಗಳ ಕುರಿತು ನಿಮಗೆ ಸಹಾಯ ಮಾಡಬಲ್ಲೆ."
        elif lang == "hi":
            reply = "नमस्ते! मैं जनकेयर सहायक हूँ। मैं आपको बेंगलुरु के सरकारी अस्पतालों, जांच सेवाओं, ऑनलाइन अपॉइंटमेंट और सरकारी स्वास्थ्य योजनाओं की जानकारी देने में मदद कर सकता हूँ।"
        else:
            reply = "Namaskara! I am JanaCare Assistant. Ask me to find nearby Bengaluru government hospitals, diagnostic facilities like blood tests or eye checkups, booking slots, or government healthcare schemes."
        nav_links = [
            {"label": "Find Hospitals", "path": "/hospitals"},
            {"label": "Explore Schemes", "path": "/schemes"},
            {"label": "AI Hospital Recommender", "path": "/ai-recommend"},
        ]
    elif intent in ("find_scheme", "scheme_eligibility"):
        if matched_schemes:
            names = ", ".join(s["name"] for s in matched_schemes)
            if lang == "kn":
                reply = f"ನಿಮ್ಮ ಪ್ರಶ್ನೆಗೆ ಸಂಬಂಧಿಸಿದ ಪ್ರಮುಖ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು: {names}. ಅರ್ಹತೆ ಮತ್ತು ದಾಖಲೆಗಳ ವಿವರಗಳಿಗೆ ಕೆಳಗಿನ ಯೋಜನೆ ಕಾರ್ಡ್‌ಗಳನ್ನು ತೆರೆಯಿರಿ."
            elif lang == "hi":
                reply = f"आपकी खोज से संबंधित प्रमुख सरकारी स्वास्थ्य योजनाएं: {names}। पात्रता और लाभ जानने के लिए नीचे दी गई योजनाएं देखें।"
            else:
                reply = f"Here are relevant government healthcare schemes & programmes matching your query: {names}. You can view full eligibility criteria, required documents, and set deadline reminders on each scheme page."
        else:
            reply = "You can browse all verified Karnataka & National government healthcare schemes (including AB-ArK, JSY, UIP, and screening drives) in our Schemes directory."
        nav_links = [{"label": s["name"], "path": f"/schemes/{s['id']}"} for s in matched_schemes]
        nav_links.append({"label": "All Government Schemes", "path": "/schemes"})
    elif intent == "book_appointment":
        top = top_hospitals[0] if top_hospitals else None
        if top:
            if lang == "kn":
                reply = f"ನಿಮ್ಮ ಸೇವೆಗೆ ಸೂಕ್ತವಾದ ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ: {top['name']} ({top['distance_km']} ಕಿ.ಮೀ ದೂರ, ಅಂದಾಜು ಕಾಯುವ ಸಮಯ: {top['estimated_wait_minutes']} ನಿಮಿಷಗಳು - ಡೆಮೊ ಅಂದಾಜು). ಕೆಳಗಿನ ಲಿಂಕ್ ಮೂಲಕ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಬಹುದು."
            elif lang == "hi":
                reply = f"आपकी आवश्यकता के लिए उपयुक्त सरकारी अस्पताल: {top['name']} ({top['distance_km']} किमी, अनुमानित प्रतीक्षा समय: {top['estimated_wait_minutes']} मिनट - डेमो अनुमान)। आप नीचे दिए गए लिंक से अपॉइंटमेंट बुक कर सकते हैं।"
            else:
                reply = f"To book an OPD appointment for {service}, {top['name']} ({top['distance_km']} km away) currently has {top['open_demo_slots']} demonstration slots open with an estimated {top['estimated_wait_minutes']}-minute wait (demo prediction)."
            nav_links = [
                {"label": f"Book at {top['name']}", "path": f"/book?hospitalId={top['hospital_id']}"},
                {"label": "My Appointments", "path": "/appointments"},
            ]
        else:
            reply = "Select a government hospital and department on the Appointment Booking page to reserve an available demonstration OPD slot."
            nav_links = [{"label": "Book Appointment", "path": "/book"}]
    else:
        # Hospital or diagnostic search
        if top_hospitals:
            h1 = top_hospitals[0]
            if lang == "kn":
                reply = (
                    f"'{service}' ಸೇವೆಗಾಗಿ ಹತ್ತಿರದ ಪ್ರಮುಖ ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆಗಳು: "
                    + "; ".join(f"{h['name']} ({h['distance_km']} ಕಿ.ಮೀ)" for h in top_hospitals)
                    + f". {h1['name']} ನಲ್ಲಿ ಅಂದಾಜು ಕಾಯುವ ಸಮಯ {h1['estimated_wait_minutes']} ನಿಮಿಷಗಳು (ಡೆಮೊ ಅಂದಾಜು)."
                )
            elif lang == "hi":
                reply = (
                    f"'{service}' सेवा के लिए निकटतम प्रमुख सरकारी अस्पताल: "
                    + "; ".join(f"{h['name']} ({h['distance_km']} किमी)" for h in top_hospitals)
                    + f"। {h1['name']} में अनुमानित प्रतीक्षा समय {h1['estimated_wait_minutes']} मिनट (डेमो अनुमान) है।"
                )
            else:
                reply = (
                    f"For {service} near {hospitals_result['nlp_analysis']['reference_location']}, top government hospital matches are: "
                    + "; ".join(
                        f"{h['name']} ({h['distance_km']} km, est. {h['estimated_wait_minutes']} min demo wait)"
                        for h in top_hospitals
                    )
                    + "."
                )
            nav_links = [
                {"label": f"View {h['name']}", "path": f"/hospitals/{h['hospital_id']}"}
                for h in top_hospitals[:2]
            ]
            nav_links.append({"label": "Open Hospital Finder Map", "path": "/hospitals"})
            if matched_schemes:
                nav_links.append({"label": f"Scheme: {matched_schemes[0]['name']}", "path": f"/schemes/{matched_schemes[0]['id']}"})
        else:
            reply = "Explore our Bengaluru Government Hospital Finder to search by department, diagnostic facility, or locality."
            nav_links = [{"label": "Open Hospital Finder", "path": "/hospitals"}]

    return {
        "language": lang,
        "intent": intent,
        "extracted_entities": {
            "service": parsed["required_service"] if parsed["service_explicitly_matched"] else None,
            "locality": parsed["locality"] if parsed["location_detected"] else None,
        },
        "reply": reply,
        "recommended_hospitals": top_hospitals,
        "related_schemes": matched_schemes,
        "navigation_links": nav_links,
        "disclaimer": DISCLAIMERS[lang],
    }
