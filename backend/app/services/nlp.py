"""
NLP Service for NagarLens AI
Classifies incident descriptions and extracts entities using TF-IDF + Logistic Regression
or Sentence Transformers for semantic similarity. All models run locally.
"""
import os
import json
import logging
import joblib
import re
import numpy as np
from typing import Dict, Any, List, Optional, Tuple
from pathlib import Path
from datetime import datetime

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import LabelEncoder
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score

logger = logging.getLogger(__name__)


class NLPClassifier:
    """
    Service for classifying incident descriptions and extracting structured information.
    Uses TF-IDF + Logistic Regression with Sentence Transformers fallback for embeddings.
    """

    # Incident categories for classification
    INCIDENT_CATEGORIES = [
        "pothole", "road_crack", "road_surface_damage",
        "garbage_accumulation", "overflowing_waste_bin",
        "waterlogging", "streetlight_issue", "drainage_issue", "other"
    ]

    # Urgency levels
    URGENCY_LEVELS = ["low", "medium", "high", "critical"]

    # Entity types for extraction
    ENTITY_TYPES = ["location", "landmark", "road_name", "time_reference", "size_estimate"]

    def __init__(self, model_path: Optional[str] = None, use_sentence_transformers: bool = False):
        """
        Initialize the NLP classifier.

        Args:
            model_path: Path to saved model (.joblib file)
            use_sentence_transformers: Whether to use Sentence Transformers for embeddings
        """
        self.model_path = model_path
        self.use_sentence_transformers = use_sentence_transformers
        self.category_pipeline = None
        self.urgency_pipeline = None
        self.category_encoder = LabelEncoder()
        self.category_encoder.fit(self.INCIDENT_CATEGORIES)
        self.urgency_encoder = LabelEncoder()
        self.urgency_encoder.fit(self.URGENCY_LEVELS)
        self.model_loaded = False
        self.is_trained = False
        self.sentence_transformer = None

        if use_sentence_transformers:
            self._load_sentence_transformer()

        if model_path and os.path.exists(model_path):
            self.load_model(model_path)
        else:
            # Initialize default pipelines
            self._init_default_pipelines()

    def _load_sentence_transformer(self):
        """Load Sentence Transformer model for semantic embeddings."""
        try:
            from sentence_transformers import SentenceTransformer
            # Use a small, fast model suitable for CPU
            self.sentence_transformer = SentenceTransformer('all-MiniLM-L6-v2')
            logger.info("Loaded Sentence Transformer model: all-MiniLM-L6-v2")
        except ImportError:
            logger.warning("sentence-transformers not installed, falling back to TF-IDF only")
            self.use_sentence_transformers = False
        except Exception as e:
            logger.error(f"Failed to load Sentence Transformer: {e}")
            self.use_sentence_transformers = False

    def _init_default_pipelines(self):
        """Initialize default TF-IDF + Logistic Regression pipelines."""
        # Category classification pipeline
        self.category_pipeline = Pipeline([
            ('tfidf', TfidfVectorizer(
                max_features=5000,
                ngram_range=(1, 2),
                stop_words='english',
                min_df=2,
                max_df=0.95
            )),
            ('clf', LogisticRegression(
                max_iter=1000,
                class_weight='balanced',
                random_state=42,
                C=1.0
            ))
        ])

        # Urgency classification pipeline
        self.urgency_pipeline = Pipeline([
            ('tfidf', TfidfVectorizer(
                max_features=3000,
                ngram_range=(1, 2),
                stop_words='english',
                min_df=1,
                max_df=0.95
            )),
            ('clf', LogisticRegression(
                max_iter=1000,
                class_weight='balanced',
                random_state=42,
                C=1.0
            ))
        ])

    def load_model(self, model_path: str) -> bool:
        """Load a trained model from disk."""
        try:
            model_data = joblib.load(model_path)
            self.category_pipeline = model_data["category_pipeline"]
            self.urgency_pipeline = model_data["urgency_pipeline"]
            self.category_encoder = model_data["category_encoder"]
            self.urgency_encoder = model_data["urgency_encoder"]
            self.model_loaded = True
            self.is_trained = True
            logger.info(f"Loaded NLP model from {model_path}")
            return True
        except Exception as e:
            logger.error(f"Failed to load NLP model: {e}")
            return False

    def save_model(self, model_path: str) -> bool:
        """Save the trained model to disk."""
        try:
            os.makedirs(os.path.dirname(model_path), exist_ok=True)
            model_data = {
                "category_pipeline": self.category_pipeline,
                "urgency_pipeline": self.urgency_pipeline,
                "category_encoder": self.category_encoder,
                "urgency_encoder": self.urgency_encoder,
                "use_sentence_transformers": self.use_sentence_transformers,
                "trained_at": datetime.utcnow().isoformat(),
            }
            joblib.dump(model_data, model_path)
            logger.info(f"Saved NLP model to {model_path}")
            return True
        except Exception as e:
            logger.error(f"Failed to save NLP model: {e}")
            return False

    def preprocess_text(self, text: str) -> str:
        """Preprocess text for classification."""
        if not text:
            return ""

        # Convert to lowercase
        text = text.lower()

        # Remove extra whitespace
        text = re.sub(r'\s+', ' ', text).strip()

        # Remove special characters but keep alphanumeric and basic punctuation
        text = re.sub(r'[^\w\s\.\,\!\?\-]', ' ', text)

        # Remove extra spaces again
        text = re.sub(r'\s+', ' ', text).strip()

        return text

    def classify_category(self, text: str) -> Dict[str, Any]:
        """
        Classify incident category from description text.

        Returns:
            Dict with category, confidence, and all probabilities
        """
        processed_text = self.preprocess_text(text)

        if not processed_text:
            return {
                "category": "other",
                "confidence": 0.0,
                "probabilities": {cat: 1.0/len(self.INCIDENT_CATEGORIES) for cat in self.INCIDENT_CATEGORIES},
                "model_used": "none"
            }

        if self.is_trained and self.category_pipeline is not None:
            # Use trained pipeline
            probs = self.category_pipeline.predict_proba([processed_text])[0]
            pred_idx = np.argmax(probs)
            category = self.category_encoder.inverse_transform([pred_idx])[0]
            confidence = float(probs[pred_idx])
            all_probs = {self.category_encoder.inverse_transform([i])[0]: float(probs[i]) for i in range(len(probs))}
            model_used = "trained_tfidf"
        elif self.use_sentence_transformers and self.sentence_transformer is not None:
            # Use Sentence Transformer + simple classifier (fallback to rule-based)
            category, confidence, all_probs = self._semantic_classify_category(processed_text)
            model_used = "sentence_transformer"
        else:
            # Rule-based fallback
            category, confidence, all_probs = self._rule_based_category(processed_text)
            model_used = "rule_based"

        return {
            "category": category,
            "confidence": confidence,
            "probabilities": all_probs,
            "model_used": model_used
        }

    def _semantic_classify_category(self, text: str) -> Tuple[str, float, Dict[str, float]]:
        """Classify using semantic similarity with category prototypes."""
        # Category prototype descriptions
        prototypes = {
            "pothole": "pothole hole depression cavity road surface damaged broken asphalt",
            "road_crack": "crack fracture split fissure road pavement surface linear",
            "road_surface_damage": "road surface damage deteriorated worn out uneven broken pavement",
            "garbage_accumulation": "garbage trash waste rubbish litter pile dump accumulation",
            "overflowing_waste_bin": "overflowing bin dustbin trash can waste container full spilling",
            "waterlogging": "waterlogging flood water stagnant standing water drainage rain flooded",
            "streetlight_issue": "streetlight light lamp pole dark broken not working flickering",
            "drainage_issue": "drain drain blocked clogged sewer overflow water not draining",
            "other": "other issue problem complaint"
        }

        # Get embeddings
        text_embedding = self.sentence_transformer.encode([text])[0]
        proto_embeddings = self.sentence_transformer.encode(list(prototypes.values()))

        # Compute cosine similarities
        from sklearn.metrics.pairwise import cosine_similarity
        similarities = cosine_similarity([text_embedding], proto_embeddings)[0]

        # Convert to probabilities
        exp_sims = np.exp(similarities - np.max(similarities))
        probs = exp_sims / np.sum(exp_sims)

        pred_idx = np.argmax(probs)
        category = list(prototypes.keys())[pred_idx]
        confidence = float(probs[pred_idx])
        all_probs = {cat: float(probs[i]) for i, cat in enumerate(prototypes.keys())}

        return category, confidence, all_probs

    def _rule_based_category(self, text: str) -> Tuple[str, float, Dict[str, float]]:
        """Rule-based category classification using keyword matching."""
        # Keywords for each category
        category_keywords = {
            "pothole": ["pothole", "hole", "depression", "cavity", "dip", "sinkhole", "crater"],
            "road_crack": ["crack", "fissure", "split", "fracture", "cracked"],
            "road_surface_damage": ["damaged", "broken", "deteriorated", "uneven", "rough", "worn", "patchy", "eroded"],
            "garbage_accumulation": ["garbage", "trash", "rubbish", "litter", "waste", "dump", "pile", "accumulation", "filth"],
            "overflowing_waste_bin": ["overflowing", "bin", "dustbin", "trash can", "waste bin", "container", "full", "spilling", "overfull"],
            "waterlogging": ["waterlogging", "flood", "flooded", "stagnant", "standing water", "water logged", "inundated", "submerged"],
            "streetlight_issue": ["streetlight", "street light", "lamp", "lamp post", "light pole", "not working", "broken", "flickering", "dark", "outage"],
            "drainage_issue": ["drain", "drainage", "sewer", "clogged", "blocked", "overflow", "not draining", "backed up", "choked"],
        }

        scores = {}
        text_lower = text.lower()

        for category, keywords in category_keywords.items():
            score = 0
            for keyword in keywords:
                # Count occurrences
                count = text_lower.count(keyword.lower())
                if count > 0:
                    # Weight longer keywords higher
                    score += count * len(keyword.split())
            scores[category] = score

        # If no keywords matched, default to "other"
        if max(scores.values()) == 0:
            return "other", 0.3, {cat: 1.0/len(self.INCIDENT_CATEGORIES) for cat in self.INCIDENT_CATEGORIES}

        # Normalize to probabilities
        total = sum(scores.values())
        if total > 0:
            probs = {cat: score / total for cat, score in scores.items()}
            # Add small probability for other categories
            for cat in self.INCIDENT_CATEGORIES:
                if cat not in probs:
                    probs[cat] = 0.01
            # Renormalize
            total = sum(probs.values())
            probs = {cat: p/total for cat, p in probs.items()}
        else:
            probs = {cat: 1.0/len(self.INCIDENT_CATEGORIES) for cat in self.INCIDENT_CATEGORIES}

        pred_category = max(scores, key=scores.get)
        confidence = probs[pred_category]

        return pred_category, confidence, probs

    def classify_urgency(self, text: str, category: Optional[str] = None) -> Dict[str, Any]:
        """
        Classify urgency level from description text.

        Returns:
            Dict with urgency, confidence, and all probabilities
        """
        processed_text = self.preprocess_text(text)

        if not processed_text:
            return {
                "urgency": "low",
                "confidence": 0.0,
                "probabilities": {level: 1.0/len(self.URGENCY_LEVELS) for level in self.URGENCY_LEVELS},
                "model_used": "none"
            }

        # Add category context if provided
        if category:
            processed_text = f"{category} {processed_text}"

        if self.is_trained and self.urgency_pipeline is not None:
            probs = self.urgency_pipeline.predict_proba([processed_text])[0]
            pred_idx = np.argmax(probs)
            urgency = self.urgency_encoder.inverse_transform([pred_idx])[0]
            confidence = float(probs[pred_idx])
            all_probs = {self.urgency_encoder.inverse_transform([i])[0]: float(probs[i]) for i in range(len(probs))}
            model_used = "trained_tfidf"
        else:
            # Rule-based fallback
            urgency, confidence, all_probs = self._rule_based_urgency(processed_text)
            model_used = "rule_based"

        return {
            "urgency": urgency,
            "confidence": confidence,
            "probabilities": all_probs,
            "model_used": model_used
        }

    def _rule_based_urgency(self, text: str) -> Tuple[str, float, Dict[str, float]]:
        """Rule-based urgency classification."""
        # Urgency keywords
        urgency_keywords = {
            "critical": ["emergency", "urgent", "critical", "immediate", "dangerous", "hazard", "accident", "collapse", "severe", "life threatening"],
            "high": ["serious", "major", "significant", "bad", "worst", "terrible", "awful", "huge", "massive", "blocked completely", "impassable"],
            "medium": ["moderate", "concerning", "issue", "problem", "needs attention", "should fix", "repair", "broken", "damaged"],
            "low": ["minor", "small", "slight", "cosmetic", "aesthetic", "annoying", "inconvenience", "when possible", "low priority"],
        }

        scores = {level: 0 for level in self.URGENCY_LEVELS}
        text_lower = text.lower()

        for level, keywords in urgency_keywords.items():
            for keyword in keywords:
                count = text_lower.count(keyword.lower())
                if count > 0:
                    scores[level] += count * len(keyword.split())

        # Category-based default urgency
        category_urgency = {
            "pothole": "high",
            "road_surface_damage": "high",
            "waterlogging": "high",
            "drainage_issue": "high",
            "road_crack": "medium",
            "garbage_accumulation": "medium",
            "overflowing_waste_bin": "medium",
            "streetlight_issue": "low",
            "other": "low",
        }

        # Boost based on category (if mentioned in text)
        for cat, urg in category_urgency.items():
            if cat.replace("_", " ") in text_lower:
                scores[urg] += 2

        # If no keywords matched, use category default or low
        if max(scores.values()) == 0:
            return "low", 0.4, {level: 0.25 for level in self.URGENCY_LEVELS}

        # Normalize
        total = sum(scores.values())
        probs = {level: (score + 1) / (total + len(self.URGENCY_LEVELS)) for level, score in scores.items()}
        total = sum(probs.values())
        probs = {level: p/total for level, p in probs.items()}

        pred_urgency = max(scores, key=scores.get)
        confidence = probs[pred_urgency]

        return pred_urgency, confidence, probs

    def extract_entities(self, text: str) -> List[Dict[str, Any]]:
        """
        Extract named entities from incident description.
        Uses regex patterns for common entity types.
        """
        entities = []
        processed_text = self.preprocess_text(text)

        # Location patterns (Indian context)
        location_patterns = [
            (r'\b(?:near|at|on|in|beside|behind|opposite|next to|close to)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)', 'location'),
            (r'\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\s+(?:road|street|avenue|lane|circle|chowk|junction|signal|bus stop|metro)', 'road_name'),
            (r'\b(?:ward|zone|area|sector|block|colony|nagar|layout|extension)\s+([A-Z][a-z0-9]+)', 'location'),
        ]

        # Landmark patterns
        landmark_keywords = [
            "hospital", "school", "college", "university", "temple", "mosque", "church",
            "mall", "market", "shop", "restaurant", "hotel", "park", "ground",
            "station", "bus stop", "metro", "airport", "police station", "fire station",
            "bank", "atm", "post office", "government office", "municipal office"
        ]

        # Size/measurement patterns
        size_patterns = [
            (r'(\d+(?:\.\d+)?)\s*(?:feet|foot|ft|meter|m|metre|centimeter|cm|inch|in)\b', 'size_estimate'),
            (r'(?:size|diameter|width|length|depth|area)\s*(?:of|is|:)?\s*(\d+(?:\.\d+)?)\s*(?:feet|foot|ft|meter|m|metre|cm|inch)', 'size_estimate'),
            (r'(?:big|large|huge|small|tiny)\s+(?:pothole|crack|hole|damage|pile)', 'size_estimate'),
        ]

        # Time reference patterns
        time_patterns = [
            (r'\b(?:today|yesterday|tomorrow|this week|last week|this month|last month)\b', 'time_reference'),
            (r'\b(?:since|for)\s+(\d+)\s+(?:day|week|month|hour)s?\b', 'time_reference'),
            (r'\b(?:morning|evening|night|afternoon)\b', 'time_reference'),
        ]

        # Extract locations and road names
        for pattern, entity_type in location_patterns:
            matches = re.finditer(pattern, text, re.IGNORECASE)
            for match in matches:
                entities.append({
                    "text": match.group(1) if match.groups() else match.group(0),
                    "type": entity_type,
                    "start": match.start(),
                    "end": match.end(),
                    "confidence": 0.8
                })

        # Extract landmarks
        for landmark in landmark_keywords:
            for match in re.finditer(rf'\b{re.escape(landmark)}\b', text, re.IGNORECASE):
                entities.append({
                    "text": match.group(0),
                    "type": "landmark",
                    "start": match.start(),
                    "end": match.end(),
                    "confidence": 0.7
                })

        # Extract size estimates
        for pattern, entity_type in size_patterns:
            matches = re.finditer(pattern, text, re.IGNORECASE)
            for match in matches:
                entities.append({
                    "text": match.group(0),
                    "type": entity_type,
                    "start": match.start(),
                    "end": match.end(),
                    "confidence": 0.75
                })

        # Extract time references
        for pattern, entity_type in time_patterns:
            matches = re.finditer(pattern, text, re.IGNORECASE)
            for match in matches:
                entities.append({
                    "text": match.group(0),
                    "type": entity_type,
                    "start": match.start(),
                    "end": match.end(),
                    "confidence": 0.8
                })

        # Deduplicate overlapping entities
        entities = self._deduplicate_entities(entities)

        return entities

    def _deduplicate_entities(self, entities: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Remove overlapping entities, keeping the one with higher confidence."""
        if not entities:
            return []

        # Sort by start position
        entities.sort(key=lambda e: e["start"])

        deduplicated = []
        for entity in entities:
            overlap = False
            for existing in deduplicated:
                # Check for overlap
                if not (entity["end"] <= existing["start"] or entity["start"] >= existing["end"]):
                    # Overlap exists, keep higher confidence
                    if entity["confidence"] > existing["confidence"]:
                        deduplicated.remove(existing)
                        deduplicated.append(entity)
                    overlap = True
                    break
            if not overlap:
                deduplicated.append(entity)

        return deduplicated

    def analyze_text(self, text: str) -> Dict[str, Any]:
        """
        Full NLP analysis of incident description.

        Returns:
            Dict with category, urgency, entities, and summary
        """
        category_result = self.classify_category(text)
        urgency_result = self.classify_urgency(text, category_result["category"])
        entities = self.extract_entities(text)

        # Generate summary
        summary = self._generate_summary(category_result, urgency_result, entities)

        return {
            "category": category_result,
            "urgency": urgency_result,
            "entities": entities,
            "summary": summary,
            "original_text": text,
        }

    def _generate_summary(self, category_result: Dict, urgency_result: Dict, entities: List[Dict]) -> str:
        """Generate a human-readable summary."""
        category = category_result["category"].replace("_", " ")
        urgency = urgency_result["urgency"]
        location_entities = [e["text"] for e in entities if e["type"] in ["location", "road_name"]]
        landmark_entities = [e["text"] for e in entities if e["type"] == "landmark"]

        parts = [f"{urgency.capitalize()} priority {category} reported"]

        if location_entities:
            parts.append(f"at {', '.join(location_entities[:2])}")
        if landmark_entities:
            parts.append(f"near {', '.join(landmark_entities[:2])}")

        return ". ".join(parts) + "."

    def train(
        self,
        category_data: List[Dict[str, str]],
        urgency_data: List[Dict[str, str]],
        validation_split: float = 0.2
    ) -> Dict[str, Any]:
        """
        Train both category and urgency classifiers.

        Args:
            category_data: List of {"text": "...", "category": "..."}
            urgency_data: List of {"text": "...", "urgency": "..."}
            validation_split: Fraction for validation

        Returns:
            Training metrics
        """
        # Prepare category data
        cat_texts = [self.preprocess_text(item["text"]) for item in category_data]
        cat_labels = [item["category"] for item in category_data]
        cat_labels_encoded = self.category_encoder.transform(cat_labels)

        # Prepare urgency data
        urg_texts = [self.preprocess_text(item["text"]) for item in urgency_data]
        urg_labels = [item["urgency"] for item in urgency_data]
        urg_labels_encoded = self.urgency_encoder.transform(urg_labels)

        # Train category classifier
        cat_metrics = self._train_pipeline(
            self.category_pipeline, cat_texts, cat_labels_encoded, validation_split, "category"
        )

        # Train urgency classifier
        urg_metrics = self._train_pipeline(
            self.urgency_pipeline, urg_texts, urg_labels_encoded, validation_split, "urgency"
        )

        self.is_trained = True
        self.model_loaded = True

        return {
            "category": cat_metrics,
            "urgency": urg_metrics,
        }

    def _train_pipeline(
        self,
        pipeline: Pipeline,
        texts: List[str],
        labels: np.ndarray,
        validation_split: float,
        name: str
    ) -> Dict[str, Any]:
        """Train a single pipeline."""
        X_train, X_val, y_train, y_val = train_test_split(
            texts, labels, test_size=validation_split, random_state=42, stratify=labels
        )

        pipeline.fit(X_train, y_train)

        y_pred = pipeline.predict(X_val)
        accuracy = accuracy_score(y_val, y_pred)

        # Get class names
        if name == "category":
            target_names = self.category_encoder.classes_
        else:
            target_names = self.urgency_encoder.classes_

        report = classification_report(y_val, y_pred, target_names=target_names, output_dict=True, zero_division=0)

        return {
            "accuracy": float(accuracy),
            "classification_report": report,
            "training_samples": len(X_train),
            "validation_samples": len(X_val),
        }

    def get_model_info(self) -> Dict[str, Any]:
        """Get information about the loaded model."""
        return {
            "category_model": "TF-IDF + LogisticRegression",
            "urgency_model": "TF-IDF + LogisticRegression",
            "use_sentence_transformers": self.use_sentence_transformers,
            "sentence_transformer_model": "all-MiniLM-L6-v2" if self.use_sentence_transformers else None,
            "model_loaded": self.model_loaded,
            "is_trained": self.is_trained,
            "model_path": self.model_path,
            "categories": self.INCIDENT_CATEGORIES,
            "urgency_levels": self.URGENCY_LEVELS,
        }


# Singleton instance
_nlp_classifier = None

def get_nlp_classifier() -> NLPClassifier:
    """Get or create the NLP classifier singleton."""
    global _nlp_classifier
    if _nlp_classifier is None:
        from app.core.config import settings
        _nlp_classifier = NLPClassifier(
            model_path=settings.NLP_MODEL_PATH,
            use_sentence_transformers=settings.USE_SENTENCE_TRANSFORMERS
        )
    return _nlp_classifier


def create_synthetic_training_data(n_samples: int = 2000) -> Tuple[List[Dict[str, str]], List[Dict[str, str]]]:
    """
    Create synthetic training data for NLP classifiers.
    """
    np.random.seed(42)

    # Templates for each category
    category_templates = {
        "pothole": [
            "Large pothole on {road} near {landmark}, very dangerous for vehicles",
            "Deep hole in road at {location}, cars getting damaged",
            "Pothole on {road} causing traffic issues, needs urgent repair",
            "Big cavity in asphalt near {landmark}, reported multiple times",
        ],
        "road_crack": [
            "Long crack running across {road} near {landmark}",
            "Multiple fractures in road surface at {location}",
            "Cracked pavement on {road}, getting worse after rain",
            "Fissure in asphalt near {landmark}, widening over time",
        ],
        "road_surface_damage": [
            "Road surface badly deteriorated at {location}",
            "Uneven broken pavement on {road} near {landmark}",
            "Worn out road surface at {location}, very rough",
            "Eroded asphalt on {road}, patches coming off",
        ],
        "garbage_accumulation": [
            "Garbage piling up near {landmark} on {road}",
            "Trash accumulation at {location}, foul smell",
            "Waste dumped illegally near {landmark}",
            "Rubbish heap growing at {location}, attracting pests",
        ],
        "overflowing_waste_bin": [
            "Dustbin overflowing at {location} near {landmark}",
            "Trash can full and spilling on {road}",
            "Waste container overfull at {location}, lid won't close",
            "Overflowing bin near {landmark}, garbage on ground",
        ],
        "waterlogging": [
            "Waterlogging at {location} after rain near {landmark}",
            "Standing water on {road}, flooding the area",
            "Flooded road at {location}, impassable for pedestrians",
            "Stagnant water near {landmark}, mosquito breeding",
        ],
        "streetlight_issue": [
            "Streetlight not working at {location} near {landmark}",
            "Lamp post broken on {road}, very dark at night",
            "Flickering streetlight near {landmark}, safety concern",
            "Light outage on {road}, multiple poles not working",
        ],
        "drainage_issue": [
            "Drain blocked at {location} near {landmark}, water not draining",
            "Clogged sewer on {road}, overflow during rain",
            "Drainage choked at {location}, foul smell",
            "Storm drain blocked near {landmark}, flooding risk",
        ],
        "other": [
            "Issue at {location} near {landmark} needs attention",
            "Problem on {road} reported by residents",
            "Complaint about infrastructure at {location}",
        ],
    }

    # Locations and landmarks for templates
    locations = [
        "Koramangala", "Indiranagar", "Whitefield", "Electronic City", "HSR Layout",
        "BTM Layout", "Jayanagar", "JP Nagar", "Malleswaram", "Rajajinagar",
        "Vijayanagar", "Banashankari", "Yelahanka", "Hebbal", "Marathahalli",
    ]

    landmarks = [
        "bus stop", "metro station", "hospital", "school", "temple", "mall",
        "market", "park", "police station", "bank", "restaurant", "office",
    ]

    roads = [
        "Main Road", "Cross Road", "Service Road", "Ring Road", "Outer Ring Road",
        "100 Feet Road", "80 Feet Road", "Double Road", "Temple Road", "Park Road",
    ]

    urgency_templates = {
        "critical": [
            "EMERGENCY: {desc} - immediate danger to public safety",
            "URGENT: {desc} - accident waiting to happen",
            "CRITICAL: {desc} - life threatening situation",
        ],
        "high": [
            "Serious issue: {desc} - needs immediate attention",
            "Major problem: {desc} - very dangerous condition",
            "High priority: {desc} - significant hazard",
        ],
        "medium": [
            "Issue reported: {desc} - should be fixed soon",
            "Problem: {desc} - concerning but not urgent",
            "Needs attention: {desc} - moderate concern",
        ],
        "low": [
            "Minor issue: {desc} - cosmetic problem",
            "Small concern: {desc} - low priority",
            "When convenient: {desc} - not urgent",
        ],
    }

    category_data = []
    urgency_data = []

    for _ in range(n_samples):
        category = np.random.choice(list(category_templates.keys()))
        template = np.random.choice(category_templates[category])

        location = np.random.choice(locations)
        landmark = np.random.choice(landmarks)
        road = np.random.choice(roads)

        text = template.format(location=location, landmark=landmark, road=road)

        category_data.append({"text": text, "category": category})

        # Generate urgency with some correlation to category
        if category in ["pothole", "road_surface_damage", "waterlogging", "drainage_issue"]:
            urgency_weights = [0.1, 0.2, 0.4, 0.3]  # low, medium, high, critical
        elif category in ["road_crack", "garbage_accumulation", "overflowing_waste_bin"]:
            urgency_weights = [0.2, 0.4, 0.3, 0.1]
        else:
            urgency_weights = [0.4, 0.3, 0.2, 0.1]

        urgency = np.random.choice(["low", "medium", "high", "critical"], p=urgency_weights)
        urgency_template = np.random.choice(urgency_templates[urgency])
        urgency_text = urgency_template.format(desc=text)

        urgency_data.append({"text": urgency_text, "urgency": urgency})

    return category_data, urgency_data