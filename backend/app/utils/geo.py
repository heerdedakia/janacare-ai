import math
from typing import Optional, Tuple

# Default center: Bengaluru City Center (Majestic / Kempegowda Bus Station)
BENGALURU_CENTER = (12.9716, 77.5946)

BENGALURU_LOCALITIES = {
    "jayanagar": (12.9250, 77.5938),
    "ಜಯನಗರ": (12.9250, 77.5938),
    "जयनगर": (12.9250, 77.5938),
    "malleswaram": (13.0031, 77.5643),
    "malleshwaram": (13.0031, 77.5643),
    "ಮಲ್ಲೇಶ್ವರಂ": (13.0031, 77.5643),
    "मल्लेश्वरम": (13.0031, 77.5643),
    "shivajinagar": (12.9857, 77.6057),
    "ಶಿವಾಜಿನಗರ": (12.9857, 77.6057),
    "indiranagar": (12.9784, 77.6408),
    "ಇಂದಿರಾನಗರ": (12.9784, 77.6408),
    "इंदिरानगर": (12.9784, 77.6408),
    "koramangala": (12.9352, 77.6245),
    "ಕೋರಮಂಗಲ": (12.9352, 77.6245),
    "whitefield": (12.9698, 77.7500),
    "ವೈಟ್‌ಫೀಲ್ಡ್": (12.9698, 77.7500),
    "yelahanka": (13.1007, 77.5963),
    "ಯಲಹಂಕ": (13.1007, 77.5963),
    "kr puram": (13.0055, 77.6955),
    "krishnarajapuram": (13.0055, 77.6955),
    "k r puram": (13.0055, 77.6955),
    "electronic city": (12.8452, 77.6602),
    "banashankari": (12.9255, 77.5468),
    "basavanagudi": (12.9406, 77.5738),
    "chamarajpet": (12.9592, 77.5611),
    "kr market": (12.9635, 77.5762),
    "fort": (12.9634, 77.5737),
    "majestic": (12.9767, 77.5713),
    "rajajinagar": (12.9982, 77.5530),
    "vijayanagar": (12.9719, 77.5330),
    "hebbal": (13.0358, 77.5970),
    "hsr layout": (12.9121, 77.6446),
    "btm layout": (12.9166, 77.6101),
    "jp nagar": (12.9063, 77.5857),
    "marathahalli": (12.9591, 77.6974),
    "yeswanthpur": (13.0250, 77.5340),
    "yeshwanthpur": (13.0250, 77.5340),
    "peenya": (13.0285, 77.5197),
    "rt nagar": (13.0247, 77.5948),
    "frazer town": (12.9968, 77.6140),
    "ulsoor": (12.9817, 77.6286),
    "halasuru": (12.9817, 77.6286),
    "domlur": (12.9610, 77.6387),
    "kengeri": (12.9141, 77.4847),
    "dairy circle": (12.9383, 77.5985),
    "lakkasandra": (12.9408, 77.5970),
    "wilson garden": (12.9482, 77.5970),
    "lalbagh": (12.9507, 77.5848),
    "bengaluru": (12.9716, 77.5946),
    "bangalore": (12.9716, 77.5946),
}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance in kilometers between two lat/lng points."""
    r = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(r * c, 2)


def resolve_locality(text: str) -> Optional[Tuple[str, float, float]]:
    """Find a matching Bengaluru locality in free-form text."""
    if not text:
        return None
    lowered = text.lower().strip()
    # Sort keys by length descending so multi-word localities match first
    for name in sorted(BENGALURU_LOCALITIES.keys(), key=len, reverse=True):
        if name in lowered:
            lat, lng = BENGALURU_LOCALITIES[name]
            return (name.title(), lat, lng)
    return None
