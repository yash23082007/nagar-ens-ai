"""
Severity Classification Service for NagarLens AI
Classifies incident severity using trained ML models or rule-based fallback.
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
from datetime import datetime

from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score

logger = logging.getLogger(__name__)


class SeverityClassifier:
    """
    Service for classifying incident severity (low, moderate, high, critical).
    Uses Random Forest with rule-based fallback.
    """

    SEVERITY_LEVELS = ["low", "moderate", "high", "critical"]
    SEVERITY_ENCODING = {level: idx for idx, level in enumerate(SEVERITY_LEVELS)}

    # Feature names for the model
    FEATURE_NAMES = [
        "category_encoded",
        "confidence",
        "image_area_ratio",  # bbox area / image area
        "aspect_ratio",      # bbox width / height
        "num_detections",    # number of detections in image
        "avg_confidence",    # average confidence of all detections
        "max_confidence",    # max confidence among detections
    ]

    def __init__(self, model_path: Optional[str] = None):
        """
        Initialize the severity classifier.

        Args:
            model_path: Path to saved model (.joblib file)
        """
        self.model_path = model_path
        self.model = None
        self.scaler = StandardScaler()
        self.label_encoder = LabelEncoder()
        self.label_encoder.fit(self.SEVERITY_LEVELS)
        self.category_encoder = LabelEncoder()
        self.category_encoder.fit([
            "pothole", "road_crack", "road_surface_damage",
            "garbage_accumulation", "overflowing_waste_bin",
            "waterlogging", "streetlight_issue", "drainage_issue", "other"
        ])
        self.model_loaded = False
        self.is_trained = False

        if model_path and os.path.exists(model_path):
            self.load_model(model_path)
        else:
            # Initialize with a default untrained model
            self.model = RandomForestClassifier(
                n_estimators=100,
                max_depth=10,
                min_samples_split=5,
                min_samples_leaf=2,
                random_state=42,
                class_weight="balanced"
            )

    def load_model(self, model_path: str) -> bool:
        """Load a trained model from disk."""
        try:
            model_data = joblib.load(model_path)
            self.model = model_data["model"]
            self.scaler = model_data["scaler"]
            self.category_encoder = model_data["category_encoder"]
            self.model_loaded = True
            self.is_trained = True
            logger.info(f"Loaded severity model from {model_path}")
            return True
        except Exception as e:
            logger.error(f"Failed to load severity model: {e}")
            return False

    def save_model(self, model_path: str) -> bool:
        """Save the trained model to disk."""
        try:
            os.makedirs(os.path.dirname(model_path), exist_ok=True)
            model_data = {
                "model": self.model,
                "scaler": self.scaler,
                "category_encoder": self.category_encoder,
                "feature_names": self.FEATURE_NAMES,
                "severity_levels": self.SEVERITY_LEVELS,
                "trained_at": datetime.utcnow().isoformat(),
            }
            joblib.dump(model_data, model_path)
            logger.info(f"Saved severity model to {model_path}")
            return True
        except Exception as e:
            logger.error(f"Failed to save severity model: {e}")
            return False

    def extract_features(
        self,
        category: str,
        confidence: float,
        detections: List[Dict[str, Any]],
        image_width: int = 640,
        image_height: int = 480
    ) -> np.ndarray:
        """
        Extract features for severity classification.

        Args:
            category: Incident category
            confidence: Primary detection confidence
            detections: List of all detections in the image
            image_width: Image width in pixels
            image_height: Image height in pixels

        Returns:
            Feature array (1, n_features)
        """
        image_area = image_width * image_height

        # Category encoding
        try:
            category_encoded = self.category_encoder.transform([category])[0]
        except ValueError:
            category_encoded = self.category_encoder.transform(["other"])[0]

        # Detection-based features
        if detections:
            bbox_areas = [d["bbox"]["w"] * d["bbox"]["h"] for d in detections]
            aspect_ratios = [d["bbox"]["w"] / d["bbox"]["h"] if d["bbox"]["h"] > 0 else 1 for d in detections]
            confidences = [d["confidence"] for d in detections]

            max_bbox_area = max(bbox_areas)
            avg_aspect_ratio = np.mean(aspect_ratios)
            avg_confidence = np.mean(confidences)
            max_confidence = max(confidences)
            num_detections = len(detections)
        else:
            max_bbox_area = 0
            avg_aspect_ratio = 1.0
            avg_confidence = confidence
            max_confidence = confidence
            num_detections = 1

        image_area_ratio = max_bbox_area / image_area if image_area > 0 else 0

        features = np.array([[
            category_encoded,
            confidence,
            image_area_ratio,
            avg_aspect_ratio,
            num_detections,
            avg_confidence,
            max_confidence,
        ]])

        return features

    def predict(self, features: np.ndarray) -> Tuple[str, float, Dict[str, float]]:
        """
        Predict severity from features.

        Args:
            features: Feature array (1, n_features)

        Returns:
            Tuple of (severity_label, confidence, all_probabilities)
        """
        if self.is_trained and self.model_loaded:
            # Use trained model
            features_scaled = self.scaler.transform(features)
            prediction = self.model.predict(features_scaled)[0]
            probabilities = self.model.predict_proba(features_scaled)[0]

            severity = self.SEVERITY_LEVELS[prediction]
            confidence = float(probabilities[prediction])
            all_probs = {self.SEVERITY_LEVELS[i]: float(probabilities[i]) for i in range(len(self.SEVERITY_LEVELS))}
        else:
            # Rule-based fallback
            severity, confidence, all_probs = self._rule_based_predict(features[0])

        return severity, confidence, all_probs

    def _rule_based_predict(self, features: np.ndarray) -> Tuple[str, float, Dict[str, float]]:
        """
        Rule-based severity prediction when no trained model is available.
        """
        category_encoded = features[0]
        confidence = features[1]
        image_area_ratio = features[2]
        aspect_ratio = features[3]
        num_detections = features[4]
        avg_confidence = features[5]
        max_confidence = features[6]

        # Base severity from category
        category_severity_map = {
            0: "high",      # pothole
            1: "moderate",  # road_crack
            2: "high",      # road_surface_damage
            3: "moderate",  # garbage_accumulation
            4: "moderate",  # overflowing_waste_bin
            5: "high",      # waterlogging
            6: "low",       # streetlight_issue
            7: "moderate",  # drainage_issue
            8: "low",       # other
        }
        base_severity = category_severity_map.get(int(category_encoded), "moderate")

        # Adjust based on confidence and detection characteristics
        severity_score = self.SEVERITY_ENCODING[base_severity]

        # High confidence increases severity
        if max_confidence > 0.8:
            severity_score = min(3, severity_score + 1)
        elif max_confidence > 0.6:
            severity_score = min(3, severity_score + 0.5)

        # Large affected area increases severity
        if image_area_ratio > 0.1:
            severity_score = min(3, severity_score + 1)
        elif image_area_ratio > 0.05:
            severity_score = min(3, severity_score + 0.5)

        # Multiple detections increase severity
        if num_detections > 3:
            severity_score = min(3, severity_score + 1)
        elif num_detections > 1:
            severity_score = min(3, severity_score + 0.5)

        # Round to nearest severity level
        final_severity_idx = int(round(severity_score))
        final_severity_idx = max(0, min(3, final_severity_idx))
        severity = self.SEVERITY_LEVELS[final_severity_idx]

        # Generate probability distribution
        probs = {level: 0.05 for level in self.SEVERITY_LEVELS}
        probs[severity] = 0.7

        # Add some probability to adjacent levels
        if final_severity_idx > 0:
            probs[self.SEVERITY_LEVELS[final_severity_idx - 1]] = 0.15
        if final_severity_idx < 3:
            probs[self.SEVERITY_LEVELS[final_severity_idx + 1]] = 0.1

        # Normalize
        total = sum(probs.values())
        probs = {k: v/total for k, v in probs.items()}

        return severity, probs[severity], probs

    def predict_from_incident(
        self,
        category: str,
        confidence: float,
        detections: List[Dict[str, Any]],
        image_width: int = 640,
        image_height: int = 480
    ) -> Dict[str, Any]:
        """
        Convenience method to predict severity from incident data.

        Returns:
            Dict with severity, confidence, and all probabilities
        """
        features = self.extract_features(category, confidence, detections, image_width, image_height)
        severity, confidence, probs = self.predict(features)

        return {
            "severity": severity,
            "confidence": confidence,
            "probabilities": probs,
            "model_used": "trained" if self.is_trained else "rule_based"
        }

    def train(
        self,
        training_data: List[Dict[str, Any]],
        validation_split: float = 0.2
    ) -> Dict[str, Any]:
        """
        Train the severity classifier on labeled data.

        Args:
            training_data: List of dicts with keys: category, confidence, detections, severity, image_width, image_height
            validation_split: Fraction of data to use for validation

        Returns:
            Training metrics
        """
        # Prepare features and labels
        X = []
        y = []

        for item in training_data:
            features = self.extract_features(
                item["category"],
                item["confidence"],
                item.get("detections", []),
                item.get("image_width", 640),
                item.get("image_height", 480)
            )
            X.append(features[0])
            y.append(item["severity"])

        X = np.array(X)
        y = np.array(y)

        # Encode labels
        y_encoded = self.label_encoder.transform(y)

        # Split data
        X_train, X_val, y_train, y_val = train_test_split(
            X, y_encoded, test_size=validation_split, random_state=42, stratify=y_encoded
        )

        # Scale features
        X_train_scaled = self.scaler.fit_transform(X_train)
        X_val_scaled = self.scaler.transform(X_val)

        # Train model
        self.model.fit(X_train_scaled, y_train)

        # Evaluate
        y_pred = self.model.predict(X_val_scaled)
        accuracy = accuracy_score(y_val, y_pred)
        report = classification_report(y_val, y_pred, target_names=self.SEVERITY_LEVELS, output_dict=True)

        self.is_trained = True
        self.model_loaded = True

        return {
            "accuracy": accuracy,
            "classification_report": report,
            "training_samples": len(X_train),
            "validation_samples": len(X_val),
        }

    def get_model_info(self) -> Dict[str, Any]:
        """Get information about the loaded model."""
        return {
            "model_type": "RandomForestClassifier",
            "model_loaded": self.model_loaded,
            "is_trained": self.is_trained,
            "model_path": self.model_path,
            "severity_levels": self.SEVERITY_LEVELS,
            "feature_names": self.FEATURE_NAMES,
            "n_estimators": self.model.n_estimators if self.model else None,
            "max_depth": self.model.max_depth if self.model else None,
        }


# Singleton instance
_severity_classifier = None

def get_severity_classifier() -> SeverityClassifier:
    """Get or create the severity classifier singleton."""
    global _severity_classifier
    if _severity_classifier is None:
        from app.core.config import settings
        _severity_classifier = SeverityClassifier(model_path=settings.SEVERITY_MODEL_PATH)
    return _severity_classifier


def create_synthetic_training_data(n_samples: int = 1000) -> List[Dict[str, Any]]:
    """
    Create synthetic training data for the severity classifier.
    This is used for demo purposes when no real labeled data is available.
    """
    np.random.seed(42)
    categories = [
        "pothole", "road_crack", "road_surface_damage",
        "garbage_accumulation", "overflowing_waste_bin",
        "waterlogging", "streetlight_issue", "drainage_issue", "other"
    ]

    # Base severity by category (with some randomness)
    category_base_severity = {
        "pothole": ["moderate", "high", "critical"],
        "road_crack": ["low", "moderate", "high"],
        "road_surface_damage": ["moderate", "high"],
        "garbage_accumulation": ["low", "moderate"],
        "overflowing_waste_bin": ["low", "moderate", "high"],
        "waterlogging": ["moderate", "high", "critical"],
        "streetlight_issue": ["low", "moderate"],
        "drainage_issue": ["moderate", "high"],
        "other": ["low", "moderate"],
    }

    data = []
    for _ in range(n_samples):
        category = np.random.choice(categories)
        base_severities = category_base_severity[category]
        severity = np.random.choice(base_severities, p=[0.5, 0.3, 0.2][:len(base_severities)])

        # Generate features consistent with severity
        if severity == "critical":
            confidence = np.random.uniform(0.7, 0.99)
            num_detections = np.random.randint(2, 6)
            image_area_ratio = np.random.uniform(0.05, 0.3)
        elif severity == "high":
            confidence = np.random.uniform(0.6, 0.9)
            num_detections = np.random.randint(1, 4)
            image_area_ratio = np.random.uniform(0.02, 0.15)
        elif severity == "moderate":
            confidence = np.random.uniform(0.4, 0.8)
            num_detections = np.random.randint(1, 3)
            image_area_ratio = np.random.uniform(0.01, 0.1)
        else:  # low
            confidence = np.random.uniform(0.2, 0.6)
            num_detections = 1
            image_area_ratio = np.random.uniform(0.001, 0.05)

        detections = []
        for i in range(num_detections):
            det_conf = np.random.uniform(confidence * 0.8, min(1.0, confidence * 1.2))
            detections.append({
                "class": category,
                "confidence": det_conf,
                "bbox": {
                    "x": np.random.uniform(0, 500),
                    "y": np.random.uniform(0, 380),
                    "w": np.random.uniform(20, 200),
                    "h": np.random.uniform(20, 200),
                }
            })

        data.append({
            "category": category,
            "confidence": confidence,
            "detections": detections,
            "severity": severity,
            "image_width": 640,
            "image_height": 480,
        })

    return data