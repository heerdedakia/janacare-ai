from datetime import datetime
from typing import Any, Dict

import numpy as np
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder


class WaitTimePredictor:
    """
    Scikit-learn RandomForestRegressor trained on synthetic demonstration OPD data
    to estimate waiting times in minutes. All outputs are explicitly labelled as
    demonstration predictions based on sample data.
    """

    def __init__(self) -> None:
        self._pipeline = self._train_demo_model()

    def _train_demo_model(self) -> Pipeline:
        rng = np.random.default_rng(42)

        hospital_types = [
            "Tertiary Medical College Hospital",
            "Specialty Eye Hospital",
            "General Hospital",
            "Super-Specialty Cardiac Hospital",
            "Regional Cancer Centre",
            "Maternal & Paediatric Specialty Hospital",
            "General & Teaching Hospital",
            "General District Hospital",
            "Paediatric Specialty Hospital",
            "Taluk General Hospital",
        ]
        departments = [
            "General Medicine",
            "Ophthalmology",
            "Orthopaedics",
            "Dermatology",
            "Gynaecology",
            "Paediatrics",
            "Cardiology",
            "Oncology & Cancer Screening",
        ]

        rows_cat = []
        rows_num = []
        targets = []

        # Generate 900 deterministic synthetic OPD encounters
        for _ in range(900):
            h_cat = hospital_types[int(rng.integers(0, len(hospital_types)))]
            dept = departments[int(rng.integers(0, len(departments)))]
            day_of_week = int(rng.integers(0, 6))  # 0=Mon .. 5=Sat
            hour = int(rng.integers(9, 17))
            capacity = int(rng.integers(45, 160))
            booked = int(rng.integers(5, capacity))

            load_ratio = booked / max(capacity, 1)
            base_wait = 14.0

            if "Tertiary" in h_cat or "Super-Specialty" in h_cat:
                base_wait += 10.0
            elif "Taluk" in h_cat:
                base_wait -= 2.0

            if dept in ("General Medicine", "Cardiology", "Oncology & Cancer Screening"):
                base_wait += 7.0
            elif dept in ("Ophthalmology", "Dermatology"):
                base_wait += 2.0

            # Morning peak (10 AM - 12 PM) & Monday rush
            if 10 <= hour <= 12:
                base_wait += 9.0
            elif hour >= 14:
                base_wait -= 3.0

            if day_of_week == 0:
                base_wait += 6.0
            elif day_of_week == 5:
                base_wait -= 2.0

            wait_mins = base_wait + (load_ratio * 28.0) + rng.normal(0, 3.0)
            wait_mins = float(np.clip(wait_mins, 8.0, 85.0))

            rows_cat.append([h_cat, dept])
            rows_num.append([day_of_week, hour, booked, capacity])
            targets.append(wait_mins)

        X = np.hstack([np.array(rows_cat, dtype=object), np.array(rows_num, dtype=object)])
        y = np.array(targets)

        preprocessor = ColumnTransformer(
            transformers=[
                ("cat", OneHotEncoder(handle_unknown="ignore"), [0, 1]),
                ("num", "passthrough", [2, 3, 4, 5]),
            ]
        )

        pipeline = Pipeline(
            steps=[
                ("prep", preprocessor),
                ("model", RandomForestRegressor(n_estimators=60, max_depth=10, random_state=42)),
            ]
        )
        pipeline.fit(X, y)
        return pipeline

    def predict(
        self,
        hospital_category: str,
        department_name: str,
        day_of_week: int = None,
        hour_of_day: int = None,
        booked_count: int = 18,
        daily_capacity: int = 80,
    ) -> Dict[str, Any]:
        now = datetime.now()
        if day_of_week is None:
            day_of_week = min(now.weekday(), 5)
        if hour_of_day is None:
            hour_of_day = max(9, min(now.hour, 16))

        X_pred = np.array(
            [[hospital_category, department_name, int(day_of_week), int(hour_of_day), int(booked_count), int(daily_capacity)]],
            dtype=object,
        )
        raw_pred = float(self._pipeline.predict(X_pred)[0])
        est_minutes = int(round(np.clip(raw_pred, 10, 85)))
        low = max(5, est_minutes - 5)
        high = est_minutes + 6

        return {
            "estimated_minutes": est_minutes,
            "range_label": f"{low}-{high} minutes",
            "display_text": f"Estimated waiting time: {est_minutes} minutes",
            "is_demo_prediction": True,
            "disclaimer": "Demonstration prediction based on sample data. Actual waiting time may vary.",
        }


wait_time_predictor = WaitTimePredictor()
