"""
Risk Prediction Service for NagarLens AI
Predicts risk scores for geographic areas using XGBoost or Random Forest fallback.
All models run locally - no external API dependencies.
"""
import os
import json
import logging
import joblib
import numpy as np
import pandas as pd
from typing import Dict, Any, List, Optional, Tuple
from pathlib import Path
from datetime import datetime, timedelta

from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score

logger = logging.getLogger(__name__)


class RiskPredictor:
    """
    Service for predicting infrastructure risk scores for geographic areas.
    Uses Gradient Boosting (XGBoost-like) with Random Forest fallback.
    """

    RISK_CATEGORIES = ["low", "moderate", "high"]
    RISK_THRESHOLDS = [0.33, 0.66]  # low < 0.33, moderate < 0.66, high >= 0.66

    # Feature names for the model
    FEATURE_NAMES = [
        # Historical incident features
        "incident_count_30d",
        "incident_count_90d",
        "incident_count_365d",
        "avg_severity_30d",
        "max_severity_30d",
        "critical_incidents_30d",
        "high_incidents_30d",
        # Category distribution
        "pothole_ratio",
        "road_crack_ratio",
        "road_damage_ratio",
        "garbage_ratio",
        "waste_bin_ratio",
        "waterlogging_ratio",
        "streetlight_ratio",
        "drainage_ratio",
        # Temporal features
        "days_since_last_incident",
        "incident_trend_30d",  # positive = increasing
        "seasonal_factor",
        # Geographic features
        "area_km2",
        "population_density",
        "road_length_km",
        # Infrastructure features
        "avg_road_age_years",
        "streetlight_density",
        "drainage_coverage",
    ]

    def __init__(self, model_path: Optional[str] = None):
        """
        Initialize the risk predictor.

        Args:
            model_path: Path to saved model (.joblib file)
        """
        self.model_path = model_path
        self.model = None
        self.scaler = StandardScaler()
        self.model_loaded = False
        self.is_trained = False

        if model_path and os.path.exists(model_path):
            self.load_model(model_path)
        else:
            # Initialize with default model (Gradient Boosting as XGBoost alternative)
            self.model = GradientBoostingRegressor(
                n_estimators=200,
                max_depth=6,
                learning_rate=0.1,
                min_samples_split=5,
                min_samples_leaf=2,
                subsample=0.8,
                random_state=42
            )

    def load_model(self, model_path: str) -> bool:
        """Load a trained model from disk."""
        try:
            model_data = joblib.load(model_path)
            self.model = model_data["model"]
            self.scaler = model_data["scaler"]
            self.model_loaded = True
            self.is_trained = True
            logger.info(f"Loaded risk prediction model from {model_path}")
            return True
        except Exception as e:
            logger.error(f"Failed to load risk prediction model: {e}")
            return False

    def save_model(self, model_path: str) -> bool:
        """Save the trained model to disk."""
        try:
            os.makedirs(os.path.dirname(model_path), exist_ok=True)
            model_data = {
                "model": self.model,
                "scaler": self.scaler,
                "feature_names": self.FEATURE_NAMES,
                "risk_categories": self.RISK_CATEGORIES,
                "risk_thresholds": self.RISK_THRESHOLDS,
                "trained_at": datetime.utcnow().isoformat(),
            }
            joblib.dump(model_data, model_path)
            logger.info(f"Saved risk prediction model to {model_path}")
            return True
        except Exception as e:
            logger.error(f"Failed to save risk prediction model: {e}")
            return False

    def extract_features(
        self,
        area_identifier: str,
        incidents: List[Dict[str, Any]],
        area_metadata: Optional[Dict[str, Any]] = None,
        reference_date: Optional[datetime] = None
    ) -> np.ndarray:
        """
        Extract features for risk prediction from historical incidents and area metadata.

        Args:
            area_identifier: Unique identifier for the area (grid cell, ward, etc.)
            incidents: List of historical incidents in the area
            area_metadata: Additional metadata about the area (size, population, infrastructure)
            reference_date: Date to compute features as of (default: now)

        Returns:
            Feature array (1, n_features)
        """
        if reference_date is None:
            reference_date = datetime.utcnow()

        area_metadata = area_metadata or {}

        # Default values
        defaults = {
            "area_km2": 1.0,
            "population_density": 1000,
            "road_length_km": 5.0,
            "avg_road_age_years": 10,
            "streetlight_density": 10,
            "drainage_coverage": 0.5,
        }
        for key, val in defaults.items():
            area_metadata.setdefault(key, val)

        # Incident counts by time window
        incident_count_30d = 0
        incident_count_90d = 0
        incident_count_365d = 0
        severities_30d = []
        critical_incidents_30d = 0
        high_incidents_30d = 0

        category_counts = {cat: 0 for cat in [
            "pothole", "road_crack", "road_surface_damage",
            "garbage_accumulation", "overflowing_waste_bin",
            "waterlogging", "streetlight_issue", "drainage_issue"
        ]}

        last_incident_date = None

        for inc in incidents:
            inc_date = inc.get("created_at")
            if isinstance(inc_date, str):
                inc_date = datetime.fromisoformat(inc_date.replace('Z', '+00:00'))

            if inc_date and inc_date <= reference_date:
                days_ago = (reference_date - inc_date).days

                if days_ago <= 30:
                    incident_count_30d += 1
                    sev = inc.get("severity", "low")
                    severity_score = {"low": 1, "moderate": 2, "high": 3, "critical": 4}.get(sev, 1)
                    severities_30d.append(severity_score)
                    if sev == "critical":
                        critical_incidents_30d += 1
                    elif sev == "high":
                        high_incidents_30d += 1

                    cat = inc.get("category", "other")
                    if cat in category_counts:
                        category_counts[cat] += 1

                if days_ago <= 90:
                    incident_count_90d += 1
                if days_ago <= 365:
                    incident_count_365d += 1

                if last_incident_date is None or inc_date > last_incident_date:
                    last_incident_date = inc_date

        # Days since last incident
        if last_incident_date:
            days_since_last_incident = (reference_date - last_incident_date).days
        else:
            days_since_last_incident = 365  # No incidents in history

        # Average and max severity in last 30 days
        avg_severity_30d = np.mean(severities_30d) if severities_30d else 1.0
        max_severity_30d = max(severities_30d) if severities_30d else 1.0

        # Category ratios
        total_30d = max(incident_count_30d, 1)
        pothole_ratio = (category_counts["pothole"] + category_counts["road_surface_damage"]) / total_30d
        road_crack_ratio = category_counts["road_crack"] / total_30d
        road_damage_ratio = category_counts["road_surface_damage"] / total_30d
        garbage_ratio = category_counts["garbage_accumulation"] / total_30d
        waste_bin_ratio = category_counts["overflowing_waste_bin"] / total_30d
        waterlogging_ratio = category_counts["waterlogging"] / total_30d
        streetlight_ratio = category_counts["streetlight_issue"] / total_30d
        drainage_ratio = category_counts["drainage_issue"] / total_30d

        # Incident trend (simple linear trend over last 30 days)
        incident_trend_30d = self._compute_trend(incidents, reference_date, 30)

        # Seasonal factor (monsoon = higher risk for waterlogging, potholes)
        month = reference_date.month
        # Monsoon months (June-September in India) = higher risk
        seasonal_factor = 1.5 if 6 <= month <= 9 else 1.0

        features = np.array([[
            incident_count_30d,
            incident_count_90d,
            incident_count_365d,
            avg_severity_30d,
            max_severity_30d,
            critical_incidents_30d,
            high_incidents_30d,
            pothole_ratio,
            road_crack_ratio,
            road_damage_ratio,
            garbage_ratio,
            waste_bin_ratio,
            waterlogging_ratio,
            streetlight_ratio,
            drainage_ratio,
            days_since_last_incident,
            incident_trend_30d,
            seasonal_factor,
            area_metadata["area_km2"],
            area_metadata["population_density"],
            area_metadata["road_length_km"],
            area_metadata["avg_road_age_years"],
            area_metadata["streetlight_density"],
            area_metadata["drainage_coverage"],
        ]])

        return features

    def _compute_trend(self, incidents: List[Dict[str, Any]], reference_date: datetime, window_days: int) -> float:
        """Compute incident trend over a time window (positive = increasing)."""
        # Count incidents per week for the last N days
        weekly_counts = {}
        for inc in incidents:
            inc_date = inc.get("created_at")
            if isinstance(inc_date, str):
                inc_date = datetime.fromisoformat(inc_date.replace('Z', '+00:00'))
            if inc_date and inc_date <= reference_date:
                days_ago = (reference_date - inc_date).days
                if days_ago <= window_days:
                    week = days_ago // 7
                    weekly_counts[week] = weekly_counts.get(week, 0) + 1

        if len(weekly_counts) < 2:
            return 0.0

        # Simple linear regression slope
        weeks = np.array(sorted(weekly_counts.keys()))
        counts = np.array([weekly_counts[w] for w in weeks])

        if len(weeks) > 1:
            slope = np.polyfit(weeks, counts, 1)[0]
            return float(slope)
        return 0.0

    def predict(self, features: np.ndarray) -> Tuple[float, str, Dict[str, Any]]:
        """
        Predict risk score from features.

        Args:
            features: Feature array (1, n_features)

        Returns:
            Tuple of (risk_score, risk_category, metadata)
        """
        if self.is_trained and self.model_loaded:
            features_scaled = self.scaler.transform(features)
            risk_score = float(self.model.predict(features_scaled)[0])
            risk_score = np.clip(risk_score, 0.0, 1.0)
        else:
            # Rule-based fallback
            risk_score = self._rule_based_predict(features[0])

        # Determine risk category
        if risk_score < self.RISK_THRESHOLDS[0]:
            risk_category = "low"
        elif risk_score < self.RISK_THRESHOLDS[1]:
            risk_category = "moderate"
        else:
            risk_category = "high"

        # Contributing factors (top features by importance if available)
        contributing_factors = self._get_contributing_factors(features[0], risk_score)

        metadata = {
            "risk_score": risk_score,
            "risk_category": risk_category,
            "contributing_factors": contributing_factors,
            "model_used": "trained" if self.is_trained else "rule_based",
            "prediction_timestamp": datetime.utcnow().isoformat(),
        }

        return risk_score, risk_category, metadata

    def _rule_based_predict(self, features: np.ndarray) -> float:
        """
        Rule-based risk prediction when no trained model is available.
        """
        # Extract key features
        incident_count_30d = features[0]
        incident_count_90d = features[1]
        incident_count_365d = features[2]
        avg_severity_30d = features[3]
        max_severity_30d = features[4]
        critical_incidents_30d = features[5]
        high_incidents_30d = features[6]
        waterlogging_ratio = features[13]
        days_since_last_incident = features[15]
        incident_trend_30d = features[16]
        seasonal_factor = features[17]
        road_length_km = features[20]
        avg_road_age_years = features[21]
        drainage_coverage = features[23]

        # Base risk from incident frequency
        freq_score = min(1.0, incident_count_30d / 10.0)  # 10+ incidents/month = max frequency risk

        # Severity component
        severity_score = (avg_severity_30d - 1) / 3.0  # Normalize 1-4 to 0-1

        # Critical/high incident boost
        critical_boost = min(0.3, critical_incidents_30d * 0.1)
        high_boost = min(0.2, high_incidents_30d * 0.05)

        # Waterlogging ratio (high risk during monsoon)
        waterlogging_risk = waterlogging_ratio * seasonal_factor * 0.3

        # Recency factor (recent incidents = higher risk)
        recency_factor = max(0, 1 - days_since_last_incident / 30.0) * 0.2

        # Trend factor
        trend_factor = max(0, incident_trend_30d) * 0.15

        # Infrastructure factors
        road_age_risk = min(0.2, avg_road_age_years / 50.0)  # Older roads = higher risk
        drainage_risk = (1 - drainage_coverage) * 0.15  # Poor drainage = higher risk

        # Combine all factors
        risk_score = (
            freq_score * 0.25 +
            severity_score * 0.20 +
            critical_boost +
            high_boost +
            waterlogging_risk +
            recency_factor +
            trend_factor +
            road_age_risk +
            drainage_risk
        )

        return float(np.clip(risk_score, 0.0, 1.0))

    def _get_contributing_factors(self, features: np.ndarray, risk_score: float) -> Dict[str, float]:
        """Get contributing factors for the prediction."""
        factor_names = [
            "incident_frequency", "severity_level", "critical_incidents",
            "high_incidents", "waterlogging_risk", "recency",
            "trend", "road_age", "drainage_quality"
        ]

        # Map features to factors (simplified)
        incident_count_30d = features[0]
        avg_severity_30d = features[3]
        critical_incidents_30d = features[5]
        high_incidents_30d = features[6]
        waterlogging_ratio = features[13]
        days_since_last_incident = features[15]
        incident_trend_30d = features[16]
        avg_road_age_years = features[21]
        drainage_coverage = features[23]

        factors = {
            "incident_frequency": min(1.0, incident_count_30d / 10.0),
            "severity_level": (avg_severity_30d - 1) / 3.0,
            "critical_incidents": min(1.0, critical_incidents_30d / 3.0),
            "high_incidents": min(1.0, high_incidents_30d / 5.0),
            "waterlogging_risk": waterlogging_ratio,
            "recency": max(0, 1 - days_since_last_incident / 30.0),
            "trend": max(0, incident_trend_30d),
            "road_age": min(1.0, avg_road_age_years / 30.0),
            "drainage_quality": 1 - drainage_coverage,
        }

        # Normalize to sum to risk_score
        total = sum(factors.values())
        if total > 0:
            factors = {k: (v / total) * risk_score for k, v in factors.items()}

        return factors

    def predict_for_area(
        self,
        area_identifier: str,
        incidents: List[Dict[str, Any]],
        area_metadata: Optional[Dict[str, Any]] = None,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
        prediction_horizon: str = "30_days"
    ) -> Dict[str, Any]:
        """
        Convenience method to predict risk for an area.

        Returns:
            Dict with risk_score, risk_category, contributing_factors, etc.
        """
        features = self.extract_features(area_identifier, incidents, area_metadata)
        risk_score, risk_category, metadata = self.predict(features)

        return {
            "area_identifier": area_identifier,
            "risk_score": risk_score,
            "risk_category": risk_category,
            "model_version": "1.0.0" if self.is_trained else "rule_based",
            "prediction_horizon": prediction_horizon,
            "contributing_factors": metadata["contributing_factors"],
            "latitude": latitude,
            "longitude": longitude,
            "prediction_timestamp": metadata["prediction_timestamp"],
        }

    def train(
        self,
        training_data: List[Dict[str, Any]],
        validation_split: float = 0.2
    ) -> Dict[str, Any]:
        """
        Train the risk predictor on labeled data.

        Args:
            training_data: List of dicts with area features and target risk_score
            validation_split: Fraction of data to use for validation

        Returns:
            Training metrics
        """
        X = []
        y = []

        for item in training_data:
            features = self.extract_features(
                item["area_identifier"],
                item["incidents"],
                item.get("area_metadata"),
                item.get("reference_date")
            )
            X.append(features[0])
            y.append(item["risk_score"])

        X = np.array(X)
        y = np.array(y)

        # Split data
        X_train, X_val, y_train, y_val = train_test_split(
            X, y, test_size=validation_split, random_state=42
        )

        # Scale features
        X_train_scaled = self.scaler.fit_transform(X_train)
        X_val_scaled = self.scaler.transform(X_val)

        # Train model
        self.model.fit(X_train_scaled, y_train)

        # Evaluate
        y_pred = self.model.predict(X_val_scaled)
        mse = mean_squared_error(y_val, y_pred)
        mae = mean_absolute_error(y_val, y_pred)
        r2 = r2_score(y_val, y_pred)

        self.is_trained = True
        self.model_loaded = True

        return {
            "mse": float(mse),
            "mae": float(mae),
            "r2_score": float(r2),
            "training_samples": len(X_train),
            "validation_samples": len(X_val),
        }

    def get_model_info(self) -> Dict[str, Any]:
        """Get information about the loaded model."""
        return {
            "model_type": "GradientBoostingRegressor",
            "model_loaded": self.model_loaded,
            "is_trained": self.is_trained,
            "model_path": self.model_path,
            "risk_categories": self.RISK_CATEGORIES,
            "risk_thresholds": self.RISK_THRESHOLDS,
            "feature_names": self.FEATURE_NAMES,
            "n_estimators": self.model.n_estimators if self.model else None,
            "max_depth": self.model.max_depth if self.model else None,
        }


# Singleton instance
_risk_predictor = None

def get_risk_predictor() -> RiskPredictor:
    """Get or create the risk predictor singleton."""
    global _risk_predictor
    if _risk_predictor is None:
        from app.core.config import settings
        _risk_predictor = RiskPredictor(model_path=settings.RISK_MODEL_PATH)
    return _risk_predictor


def create_synthetic_training_data(n_areas: int = 100, n_incidents_per_area: int = 50) -> List[Dict[str, Any]]:
    """
    Create synthetic training data for the risk predictor.
    """
    np.random.seed(42)
    categories = [
        "pothole", "road_crack", "road_surface_damage",
        "garbage_accumulation", "overflowing_waste_bin",
        "waterlogging", "streetlight_issue", "drainage_issue"
    ]

    data = []
    for area_idx in range(n_areas):
        area_id = f"area_{area_idx:03d}"

        # Area metadata
        area_metadata = {
            "area_km2": np.random.uniform(0.5, 5.0),
            "population_density": np.random.uniform(500, 10000),
            "road_length_km": np.random.uniform(2, 20),
            "avg_road_age_years": np.random.uniform(1, 40),
            "streetlight_density": np.random.uniform(5, 30),
            "drainage_coverage": np.random.uniform(0.2, 0.9),
        }

        # Generate incidents over past year
        incidents = []
        base_date = datetime.utcnow() - timedelta(days=365)

        for _ in range(np.random.randint(10, n_incidents_per_area)):
            days_offset = np.random.randint(0, 365)
            inc_date = base_date + timedelta(days=days_offset)

            category = np.random.choice(categories)
            severity = np.random.choice(["low", "moderate", "high", "critical"], p=[0.4, 0.3, 0.2, 0.1])

            incidents.append({
                "category": category,
                "severity": severity,
                "created_at": inc_date.isoformat(),
                "latitude": np.random.uniform(12.9, 13.1),  # Bangalore-ish
                "longitude": np.random.uniform(77.5, 77.7),
            })

        # Compute true risk score based on incidents (for training target)
        recent_incidents = [i for i in incidents if (datetime.utcnow() - datetime.fromisoformat(i["created_at"])).days <= 30]
        freq = len(recent_incidents) / 10.0
        avg_sev = np.mean([{"low": 1, "moderate": 2, "high": 3, "critical": 4}[i["severity"]] for i in recent_incidents]) if recent_incidents else 1
        sev_score = (avg_sev - 1) / 3.0
        critical_count = sum(1 for i in recent_incidents if i["severity"] == "critical")
        water_count = sum(1 for i in recent_incidents if i["category"] == "waterlogging")

        true_risk = min(1.0, freq * 0.3 + sev_score * 0.25 + critical_count * 0.15 + water_count * 0.1 + np.random.normal(0, 0.1))
        true_risk = max(0.0, min(1.0, true_risk))

        data.append({
            "area_identifier": area_id,
            "incidents": incidents,
            "area_metadata": area_metadata,
            "risk_score": true_risk,
            "reference_date": datetime.utcnow().isoformat(),
        })

    return data