import re
from typing import Any, Dict, List, Optional, Tuple

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from backend.app.utils.geo import BENGALURU_CENTER, resolve_locality

SERVICE_SYNONYMS: Dict[str, List[str]] = {
    "Ophthalmology": [
        "eye", "eyes", "eye checkup", "vision", "ophthalmology", "cataract", "glaucoma",
        "retina", "spectacles", "glasses", "blurry vision", "eye doctor",
        "ಕಣ್ಣು", "ಕಣ್ಣಿನ", "ನೇತ್ರ", "ಕಣ್ಣಿನ ಪರೀಕ್ಷೆ", "आँख", "आंख", "नेत्र", "मोतियाबिंद", "आंखों",
    ],
    "Dermatology": [
        "skin", "dermatology", "rash", "rashes", "allergy", "eczema", "acne", "itching",
        "ಚರ್ಮ", "ಚರ್ಮದ", "त्वचा", "चर्म", "खुजली", "दाने",
    ],
    "Orthopaedics": [
        "bone", "bones", "fracture", "joint", "knee", "back pain", "orthopaedic", "orthopedic",
        "spine", "arthritis", "ಮೂಳೆ", "ಸಂಧಿವಾತ", "ಹಡ್ಡಿ", "हड्डी", "जोड़ों", "घुटने",
    ],
    "General Medicine": [
        "fever", "cold", "cough", "general medicine", "general checkup", "physician", "opd",
        "headache", "diabetes", "bp", "blood pressure", "checkup", "weakness",
        "ಜ್ವರ", "ಕೆಮ್ಮು", "ಸಾಮಾನ್ಯ", "ಮಧುಮೇಹ", "बुखार", "खांसी", "सामान्य", "दवा",
    ],
    "Gynaecology": [
        "gynaecology", "gynecology", "pregnant", "pregnancy", "maternal", "maternity", "delivery",
        "women", "obstetrics", "antenatal", "ಮಹಿಳಾ", "ಗರ್ಭಿಣಿ", "ಪ್ರಸೂತಿ", "गर्भवती", "महिला", "प्रसूति",
    ],
    "Paediatrics": [
        "child", "children", "baby", "infant", "paediatrics", "pediatrics", "paediatric",
        "vaccination", "vaccine", "immunisation", "immunization", "newborn",
        "ಮಗು", "ಮಕ್ಕಳ", "ಲಸಿಕೆ", "बच्चा", "बच्चों", "बाल", "टीका", "टीकाकरण",
    ],
    "Cardiology": [
        "heart", "cardiac", "cardiology", "chest pain", "ecg", "echo", "cardiologist",
        "ಹೃದಯ", "ದिल", "दिल", "हृदय",
    ],
    "Oncology & Cancer Screening": [
        "cancer", "cervical", "breast cancer", "oncology", "screening", "pap", "mammography",
        "tumor", "ಕ್ಯಾನ್ಸರ್", "ಗರ್ಭಕಂಠ", "कैंसर", "सर्वाइकल", "जांच",
    ],
    "Blood Tests": [
        "blood test", "blood tests", "lab", "cbc", "haemoglobin", "hemoglobin", "sugar test",
        "diagnostic", "pathology", "ರಕ್ತ ಪರೀಕ್ಷೆ", "खून की जांच", "रक्त",
    ],
    "X-ray": [
        "x-ray", "xray", "x ray", "radiology", "ಎಕ್ಸ್-ರೇ", "एक्स-रे",
    ],
    "Ultrasound": [
        "ultrasound", "sonography", "scan", "usg", "ಅಲ್ಟ್ರಾಸೌಂಡ್", "अल्ट्रासाउंड",
    ],
    "Dialysis Unit": [
        "dialysis", "kidney", "renal", "ಡಯಾಲಿಸಿಸ್", "डायलिसिस", "किडनी",
    ],
}

INTENT_KEYWORDS = {
    "scheme_eligibility": ["eligible", "eligibility", "qualify", "documents required", "can i get", "अर्हता", "पात्र", "ಅರ್ಹತೆ"],
    "find_scheme": ["scheme", "schemes", "yojana", "ayushman", "arogya", "insurance", "campaign", "camp", "free surgery", "vaccination programme", "ಯೋಜನೆ", "योजना", "आयुष्मान"],
    "book_appointment": ["book", "appointment", "slot", "token", "schedule", "reserve", "ಬುಕ್", "ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್", "अपॉइंटमेंट", "बुक"],
    "emergency_help": ["emergency", "urgent", "accident", "trauma", "24x7", "casualty", "ತುರ್ತು", "आपातकाल"],
    "find_hospital": ["hospital", "clinic", "near", "nearest", "nearby", "where", "find", "checkup", "doctor", "test", "ಆಸ್ಪತ್ರೆ", "ಹತ್ತಿರದ", "अस्पताल", "पास", "नजदीकी"],
}


def detect_language(text: str, explicit_lang: Optional[str] = None) -> str:
    if explicit_lang in ("en", "kn", "hi"):
        # If text clearly uses another Indian script, respect text script
        if re.search(r"[\u0C80-\u0CFF]", text or ""):
            return "kn"
        if re.search(r"[\u0900-\u097F]", text or ""):
            return "hi"
        return explicit_lang
    if re.search(r"[\u0C80-\u0CFF]", text or ""):
        return "kn"
    if re.search(r"[\u0900-\u097F]", text or ""):
        return "hi"
    return "en"


class MultilingualNLPEngine:
    """
    Hybrid NLP extractor combining multilingual keyword dictionaries,
    Scikit-learn TF-IDF cosine similarity over medical departments/services,
    and Bengaluru locality resolution.
    """

    def __init__(self) -> None:
        self._labels = list(SERVICE_SYNONYMS.keys())
        corpus = [" ".join([label] + syns) for label, syns in SERVICE_SYNONYMS.items()]
        self._vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5))
        self._matrix = self._vectorizer.fit_transform(corpus)

    def extract_service(self, text: str) -> Tuple[Optional[str], float]:
        if not text or not text.strip():
            return (None, 0.0)
        lowered = text.lower()

        # 1. Direct phrase match (longest phrases first)
        best_match = None
        best_len = 0
        for label, syns in SERVICE_SYNONYMS.items():
            for syn in syns:
                if syn in lowered and len(syn) > best_len:
                    best_match = label
                    best_len = len(syn)
        if best_match:
            return (best_match, 0.95)

        # 2. Scikit-learn TF-IDF character n-gram similarity fallback
        q_vec = self._vectorizer.transform([lowered])
        sims = cosine_similarity(q_vec, self._matrix)[0]
        top_idx = int(sims.argmax())
        top_score = float(sims[top_idx])
        if top_score >= 0.16:
            return (self._labels[top_idx], round(top_score, 3))
        return (None, 0.0)

    def extract_intent(self, text: str, detected_service: Optional[str]) -> str:
        lowered = (text or "").lower().strip()
        if lowered in ("hi", "hello", "hey", "namaste", "namaskara", "ನಮಸ್ಕಾರ", "नमस्ते"):
            return "greeting"

        for intent, kws in INTENT_KEYWORDS.items():
            for kw in kws:
                if kw in lowered:
                    return intent

        if detected_service:
            return "find_hospital"
        return "general_help"

    def parse_query(self, query: str, preferred_lang: Optional[str] = None) -> Dict[str, Any]:
        lang = detect_language(query, preferred_lang)
        service, confidence = self.extract_service(query)
        intent = self.extract_intent(query, service)
        loc = resolve_locality(query)

        if loc:
            locality_name, lat, lng = loc
            location_detected = True
        else:
            locality_name, lat, lng = ("Bengaluru Center", BENGALURU_CENTER[0], BENGALURU_CENTER[1])
            location_detected = False

        return {
            "raw_query": query,
            "language": lang,
            "intent": intent,
            "required_service": service or "General Medicine",
            "service_explicitly_matched": service is not None,
            "service_confidence": confidence,
            "locality": locality_name,
            "location_detected": location_detected,
            "latitude": lat,
            "longitude": lng,
            "facility_preference": "Government Hospital",
            "nlu_mode": "local_sklearn_multilingual",
        }


nlp_engine = MultilingualNLPEngine()
