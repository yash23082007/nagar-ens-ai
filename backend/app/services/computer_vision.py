"""
Computer Vision Service for NagarLens AI
Handles incident detection from images using YOLO or OpenCV fallback.
All models run locally - no external API dependencies.
"""
import os
import cv2
import numpy as np
import time
import logging
from typing import List, Dict, Any, Optional, Tuple
from pathlib import Path
from PIL import Image
import json

logger = logging.getLogger(__name__)


class ComputerVisionService:
    """
    Service for detecting urban infrastructure issues from images.
    Supports YOLO-based detection with OpenCV fallback for free, local inference.
    """

    # Classes relevant to urban infrastructure monitoring
    INCIDENT_CLASSES = {
        0: "pothole",
        1: "road_crack",
        2: "road_surface_damage",
        3: "garbage_accumulation",
        4: "overflowing_waste_bin",
        5: "waterlogging",
        6: "streetlight_issue",
        7: "drainage_issue",
    }

    # Color mapping for visualization (BGR for OpenCV)
    CLASS_COLORS = {
        "pothole": (0, 0, 255),  # Red
        "road_crack": (0, 165, 255),  # Orange
        "road_surface_damage": (0, 255, 255),  # Yellow
        "garbage_accumulation": (0, 128, 0),  # Dark Green
        "overflowing_waste_bin": (0, 255, 0),  # Green
        "waterlogging": (255, 0, 0),  # Blue
        "streetlight_issue": (255, 0, 255),  # Magenta
        "drainage_issue": (255, 255, 0),  # Cyan
    }

    def __init__(self, model_path: Optional[str] = None, confidence_threshold: float = 0.3, iou_threshold: float = 0.45):
        """
        Initialize the computer vision service.

        Args:
            model_path: Path to YOLO model weights (.pt file). If None, uses OpenCV fallback.
            confidence_threshold: Minimum confidence for detections
            iou_threshold: IoU threshold for NMS
        """
        self.model_path = model_path
        self.confidence_threshold = confidence_threshold
        self.iou_threshold = iou_threshold
        self.model = None
        self.model_loaded = False
        self.use_yolo = False
        self._load_model()

    def _load_model(self):
        """Load YOLO model if available, otherwise prepare OpenCV fallback."""
        if self.model_path and os.path.exists(self.model_path):
            try:
                from ultralytics import YOLO
                self.model = YOLO(self.model_path)
                self.model_loaded = True
                self.use_yolo = True
                logger.info(f"Loaded YOLO model from {self.model_path}")
            except ImportError:
                logger.warning("ultralytics not installed, falling back to OpenCV-based detection")
                self.use_yolo = False
            except Exception as e:
                logger.error(f"Failed to load YOLO model: {e}, falling back to OpenCV")
                self.use_yolo = False
        else:
            logger.info("No YOLO model path provided, using OpenCV-based heuristic detection")
            self.use_yolo = False

    def detect(self, image_path: str) -> List[Dict[str, Any]]:
        """
        Detect incidents in an image.

        Args:
            image_path: Path to the input image

        Returns:
            List of detection dictionaries with class, confidence, and bounding box
        """
        if not os.path.exists(image_path):
            raise FileNotFoundError(f"Image not found: {image_path}")

        start_time = time.time()

        if self.use_yolo and self.model_loaded:
            detections = self._detect_yolo(image_path)
        else:
            detections = self._detect_opencv_fallback(image_path)

        inference_time = (time.time() - start_time) * 1000  # ms

        # Add inference time to each detection
        for det in detections:
            det["inference_time_ms"] = inference_time / max(len(detections), 1)

        return detections

    def _detect_yolo(self, image_path: str) -> List[Dict[str, Any]]:
        """Run YOLO inference on the image."""
        results = self.model(image_path, conf=self.confidence_threshold, iou=self.iou_threshold, verbose=False)

        detections = []
        for result in results:
            boxes = result.boxes
            if boxes is not None:
                for box in boxes:
                    cls_id = int(box.cls[0])
                    conf = float(box.conf[0])
                    xyxy = box.xyxy[0].cpu().numpy()

                    # Map class ID to incident category
                    class_name = self.INCIDENT_CLASSES.get(cls_id, f"class_{cls_id}")

                    detections.append({
                        "class": class_name,
                        "confidence": conf,
                        "bbox": {
                            "x": float(xyxy[0]),
                            "y": float(xyxy[1]),
                            "w": float(xyxy[2] - xyxy[0]),
                            "h": float(xyxy[3] - xyxy[1]),
                        },
                        "class_id": cls_id
                    })

        return detections

    def _detect_opencv_fallback(self, image_path: str) -> List[Dict[str, Any]]:
        """
        OpenCV-based heuristic detection for when YOLO is not available.
        Uses classical computer vision techniques to detect common urban issues.
        """
        image = cv2.imread(image_path)
        if image is None:
            return []

        height, width = image.shape[:2]
        detections = []

        # Convert to different color spaces for analysis
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)

        # 1. Detect potholes/road damage - dark circular/irregular regions on road-like surfaces
        pothole_detections = self._detect_potholes(gray, image)
        detections.extend(pothole_detections)

        # 2. Detect road cracks - linear dark features
        crack_detections = self._detect_cracks(gray)
        detections.extend(crack_detections)

        # 3. Detect garbage/waste - colorful, textured regions
        garbage_detections = self._detect_garbage(hsv, image)
        detections.extend(garbage_detections)

        # 4. Detect waterlogging - reflective, uniform dark regions
        water_detections = self._detect_waterlogging(hsv, gray)
        detections.extend(water_detections)

        # 5. Detect streetlight issues - very bright spots at night / dark poles at day
        streetlight_detections = self._detect_streetlight_issues(hsv, gray)
        detections.extend(streetlight_detections)

        # Filter by confidence threshold
        detections = [d for d in detections if d["confidence"] >= self.confidence_threshold]

        # Apply NMS
        detections = self._non_max_suppression(detections)

        return detections

    def _detect_potholes(self, gray: np.ndarray, image: np.ndarray) -> List[Dict[str, Any]]:
        """Detect potholes using contour analysis on dark regions."""
        detections = []

        # Threshold for dark regions (potential potholes)
        _, dark_mask = cv2.threshold(gray, 60, 255, cv2.THRESH_BINARY_INV)

        # Morphological operations to clean up
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        dark_mask = cv2.morphologyEx(dark_mask, cv2.MORPH_CLOSE, kernel)
        dark_mask = cv2.morphologyEx(dark_mask, cv2.MORPH_OPEN, kernel)

        contours, _ = cv2.findContours(dark_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        for contour in contours:
            area = cv2.contourArea(contour)
            if 100 < area < 5000:  # Reasonable pothole size range
                x, y, w, h = cv2.boundingRect(contour)
                aspect_ratio = w / h if h > 0 else 0

                # Potholes are roughly circular/oval
                if 0.3 < aspect_ratio < 3.0:
                    # Check if region is relatively uniform (road surface)
                    roi = gray[y:y+h, x:x+w]
                    if roi.size > 0:
                        std_dev = np.std(roi)
                        mean_val = np.mean(roi)

                        # Low std dev and low mean = dark, uniform region = potential pothole
                        if mean_val < 80 and std_dev < 30:
                            confidence = min(0.7, (1 - mean_val / 100) * (1 - std_dev / 40))
                            detections.append({
                                "class": "pothole",
                                "confidence": float(confidence),
                                "bbox": {"x": float(x), "y": float(y), "w": float(w), "h": float(h)},
                                "class_id": 0
                            })

        return detections

    def _detect_cracks(self, gray: np.ndarray) -> List[Dict[str, Any]]:
        """Detect road cracks using edge detection and line detection."""
        detections = []

        # Canny edge detection
        edges = cv2.Canny(gray, 50, 150)

        # Dilate to connect crack segments
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
        edges = cv2.dilate(edges, kernel, iterations=1)

        # Find line segments using HoughLinesP
        lines = cv2.HoughLinesP(edges, 1, np.pi/180, threshold=50, minLineLength=30, maxLineGap=10)

        if lines is not None:
            # Group nearby parallel lines (cracks often appear as parallel lines)
            line_groups = self._group_parallel_lines(lines)

            for group in line_groups:
                if len(group) >= 2:  # At least 2 parallel segments = likely a crack
                    # Compute bounding box of the group
                    all_points = []
                    for line in group:
                        x1, y1, x2, y2 = line[0]
                        all_points.extend([(x1, y1), (x2, y2)])

                    xs = [p[0] for p in all_points]
                    ys = [p[1] for p in all_points]
                    x, y = min(xs), min(ys)
                    w, h = max(xs) - x, max(ys) - y

                    # Expand slightly
                    x, y = max(0, x - 10), max(0, y - 10)
                    w, h = w + 20, h + 20

                    confidence = min(0.65, 0.3 + len(group) * 0.05)
                    detections.append({
                        "class": "road_crack",
                        "confidence": float(confidence),
                        "bbox": {"x": float(x), "y": float(y), "w": float(w), "h": float(h)},
                        "class_id": 1
                    })

        return detections

    def _group_parallel_lines(self, lines: np.ndarray, angle_threshold: float = 15) -> List[List]:
        """Group lines by similar angle (parallel cracks)."""
        groups = []
        used = set()

        for i, line1 in enumerate(lines):
            if i in used:
                continue
            x1, y1, x2, y2 = line1[0]
            angle1 = np.degrees(np.arctan2(y2 - y1, x2 - x1))

            group = [line1]
            used.add(i)

            for j, line2 in enumerate(lines):
                if j in used:
                    continue
                x3, y3, x4, y4 = line2[0]
                angle2 = np.degrees(np.arctan2(y4 - y3, x4 - x3))

                # Normalize angles to 0-180
                angle_diff = min(abs(angle1 - angle2), 180 - abs(angle1 - angle2))

                if angle_diff < angle_threshold:
                    # Check if lines are close spatially
                    center1 = ((x1 + x2) / 2, (y1 + y2) / 2)
                    center2 = ((x3 + x4) / 2, (y3 + y4) / 2)
                    dist = np.sqrt((center1[0] - center2[0])**2 + (center1[1] - center2[1])**2)

                    if dist < 100:  # Close enough to be same crack
                        group.append(line2)
                        used.add(j)

            groups.append(group)

        return groups

    def _detect_garbage(self, hsv: np.ndarray, image: np.ndarray) -> List[Dict[str, Any]]:
        """Detect garbage/waste using color and texture analysis."""
        detections = []

        # Garbage often has high saturation (colorful waste) or specific colors
        # Define color ranges for common waste materials
        color_ranges = [
            # Plastic bags - often white/light colored
            ((0, 0, 200), (180, 50, 255)),
            # Organic waste - brown/green
            ((10, 50, 20), (30, 255, 150)),
            # Mixed colorful waste
            ((0, 100, 50), (180, 255, 255)),
        ]

        combined_mask = np.zeros(hsv.shape[:2], dtype=np.uint8)
        for lower, upper in color_ranges:
            lower = np.array(lower, dtype=np.uint8)
            upper = np.array(upper, dtype=np.uint8)
            mask = cv2.inRange(hsv, lower, upper)
            combined_mask = cv2.bitwise_or(combined_mask, mask)

        # Morphological cleanup
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
        combined_mask = cv2.morphologyEx(combined_mask, cv2.MORPH_CLOSE, kernel)
        combined_mask = cv2.morphologyEx(combined_mask, cv2.MORPH_OPEN, kernel)

        contours, _ = cv2.findContours(combined_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        for contour in contours:
            area = cv2.contourArea(contour)
            if 200 < area < 10000:
                x, y, w, h = cv2.boundingRect(contour)

                # Check texture complexity (garbage has high texture)
                roi_gray = cv2.cvtColor(image[y:y+h, x:x+w], cv2.COLOR_BGR2GRAY)
                if roi_gray.size > 0:
                    # Laplacian variance as texture measure
                    laplacian_var = cv2.Laplacian(roi_gray, cv2.CV_64F).var()

                    if laplacian_var > 100:  # High texture = likely garbage
                        confidence = min(0.6, laplacian_var / 500)
                        detections.append({
                            "class": "garbage_accumulation",
                            "confidence": float(confidence),
                            "bbox": {"x": float(x), "y": float(y), "w": float(w), "h": float(h)},
                            "class_id": 3
                        })

        return detections

    def _detect_waterlogging(self, hsv: np.ndarray, gray: np.ndarray) -> List[Dict[str, Any]]:
        """Detect waterlogging - dark, reflective, uniform regions."""
        detections = []

        # Water appears dark in HSV value channel and has low saturation
        _, dark_mask = cv2.threshold(hsv[:,:,2], 50, 255, cv2.THRESH_BINARY_INV)
        _, low_sat_mask = cv2.threshold(hsv[:,:,1], 50, 255, cv2.THRESH_BINARY_INV)

        water_mask = cv2.bitwise_and(dark_mask, low_sat_mask)

        # Morphological operations
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
        water_mask = cv2.morphologyEx(water_mask, cv2.MORPH_CLOSE, kernel)
        water_mask = cv2.morphologyEx(water_mask, cv2.MORPH_OPEN, kernel)

        contours, _ = cv2.findContours(water_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        for contour in contours:
            area = cv2.contourArea(contour)
            if area > 500:
                x, y, w, h = cv2.boundingRect(contour)

                # Check uniformity (water is very uniform)
                roi = gray[y:y+h, x:x+w]
                if roi.size > 0:
                    std_dev = np.std(roi)
                    if std_dev < 15:  # Very uniform
                        confidence = min(0.7, (1 - std_dev / 20))
                        detections.append({
                            "class": "waterlogging",
                            "confidence": float(confidence),
                            "bbox": {"x": float(x), "y": float(y), "w": float(w), "h": float(h)},
                            "class_id": 5
                        })

        return detections

    def _detect_streetlight_issues(self, hsv: np.ndarray, gray: np.ndarray) -> List[Dict[str, Any]]:
        """Detect streetlight issues - very bright spots or dark poles."""
        detections = []

        # Detect very bright regions (malfunctioning overly bright lights at night)
        _, bright_mask = cv2.threshold(gray, 220, 255, cv2.THRESH_BINARY)

        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        bright_mask = cv2.morphologyEx(bright_mask, cv2.MORPH_OPEN, kernel)

        contours, _ = cv2.findContours(bright_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        for contour in contours:
            area = cv2.contourArea(contour)
            if 20 < area < 500:  # Small bright spots
                x, y, w, h = cv2.boundingRect(contour)
                aspect_ratio = w / h if h > 0 else 0

                # Streetlights are roughly circular
                if 0.5 < aspect_ratio < 2.0:
                    # Check if it's a very bright small region
                    roi = gray[y:y+h, x:x+w]
                    if roi.size > 0 and np.mean(roi) > 230:
                        confidence = 0.45
                        detections.append({
                            "class": "streetlight_issue",
                            "confidence": float(confidence),
                            "bbox": {"x": float(x), "y": float(y), "w": float(w), "h": float(h)},
                            "class_id": 6
                        })

        return detections

    def _non_max_suppression(self, detections: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Apply Non-Maximum Suppression to remove overlapping detections."""
        if not detections:
            return []

        # Convert to format for NMS
        boxes = []
        scores = []
        classes = []

        for det in detections:
            bbox = det["bbox"]
            boxes.append([bbox["x"], bbox["y"], bbox["x"] + bbox["w"], bbox["y"] + bbox["h"]])
            scores.append(det["confidence"])
            classes.append(det["class"])

        boxes = np.array(boxes, dtype=np.float32)
        scores = np.array(scores, dtype=np.float32)

        # Simple NMS implementation
        indices = cv2.dnn.NMSBoxes(boxes.tolist(), scores.tolist(), self.confidence_threshold, self.iou_threshold)

        if len(indices) > 0:
            indices = indices.flatten()
            return [detections[i] for i in indices]

        return []

    def annotate_image(self, image_path: str, detections: List[Dict[str, Any]], output_path: str) -> str:
        """
        Draw bounding boxes and labels on the image.

        Args:
            image_path: Path to input image
            detections: List of detection dictionaries
            output_path: Path to save annotated image

        Returns:
            Path to the annotated image
        """
        image = cv2.imread(image_path)
        if image is None:
            raise FileNotFoundError(f"Image not found: {image_path}")

        annotated = image.copy()

        for det in detections:
            bbox = det["bbox"]
            x, y, w, h = int(bbox["x"]), int(bbox["y"]), int(bbox["w"]), int(bbox["h"])
            class_name = det["class"]
            confidence = det["confidence"]

            # Get color for class
            color = self.CLASS_COLORS.get(class_name, (255, 255, 255))

            # Draw bounding box
            cv2.rectangle(annotated, (x, y), (x + w, y + h), color, 2)

            # Draw label background
            label = f"{class_name}: {confidence:.2f}"
            (label_w, label_h), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
            cv2.rectangle(annotated, (x, y - label_h - 4), (x + label_w + 4, y), color, -1)

            # Draw label text
            cv2.putText(annotated, label, (x + 2, y - 2), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)

        cv2.imwrite(output_path, annotated)
        return output_path

    def get_model_info(self) -> Dict[str, Any]:
        """Get information about the loaded model."""
        return {
            "model_type": "YOLO" if self.use_yolo else "OpenCV Heuristic",
            "model_path": self.model_path,
            "model_loaded": self.model_loaded,
            "confidence_threshold": self.confidence_threshold,
            "iou_threshold": self.iou_threshold,
            "supported_classes": list(self.INCIDENT_CLASSES.values()),
        }


# Singleton instance
_cv_service = None

def get_computer_vision_service() -> ComputerVisionService:
    """Get or create the computer vision service singleton."""
    global _cv_service
    if _cv_service is None:
        from app.core.config import settings
        _cv_service = ComputerVisionService(
            model_path=settings.YOLO_MODEL_PATH,
            confidence_threshold=settings.DETECTION_CONFIDENCE_THRESHOLD,
            iou_threshold=settings.DETECTION_IOU_THRESHOLD,
        )
    return _cv_service