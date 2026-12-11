'use client';

import React, { useState, useRef, useCallback } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { api } from '@/services/api';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import {
  Upload,
  Image,
  Camera,
  Brain,
  Loader2,
  CheckCircle,
  AlertCircle,
  X,
  Eye,
  Download,
  Trash2,
  RotateCcw,
  Zap,
} from 'lucide-react';

interface DetectionResult {
  id: string;
  image_url: string;
  class_name: string;
  confidence: number;
  bbox_x1: number;
  bbox_y1: number;
  bbox_x2: number;
  bbox_y2: number;
  model_version: string;
  inference_time_ms: number;
  created_at: string;
}

export default function DetectionPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [results, setResults] = useState<DetectionResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [modelVersion, setModelVersion] = useState('yolov8n');
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.25);
  const [iouThreshold, setIouThreshold] = useState(0.45);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File size must be less than 10MB');
      return;
    }
    setError(null);
    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setResults([]);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const clearFile = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setResults([]);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [previewUrl]);

  const runDetection = async () => {
    if (!selectedFile || !previewUrl) return;

    setDetecting(true);
    setError(null);

    try {
      // Upload image first
      const uploadRes = await api.uploadImage(selectedFile);

      // Run detection
      const detectionRes = await api.runDetection({
        image_url: uploadRes.url,
        model_version: modelVersion,
        confidence_threshold: confidenceThreshold,
        iou_threshold: iouThreshold,
      });

      setResults(detectionRes.detections || []);
    } catch (err) {
      setError('Detection failed. Please ensure the backend is running and try again.');
      console.error('Detection error:', err);
    } finally {
      setDetecting(false);
    }
  };

  const getSeverityColor = (confidence: number) => {
    if (confidence >= 0.8) return 'bg-dangerLight text-danger border-danger/30';
    if (confidence >= 0.6) return 'bg-warningLight text-warning border-warning/30';
    if (confidence >= 0.4) return 'bg-infoLight text-info border-info/30';
    return 'bg-accentLimeLight text-forestGreen border-accentLime/30';
  };

  return (
    <MainLayout title="Detection Studio" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'Detection Studio' }]}>
      <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-heading font-bold text-display-md text-text">Detection Studio</h1>
            <p className="text-body text-textMuted mt-1">Upload images and run AI-powered infrastructure defect detection</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" leftIcon={<RotateCcw className="w-4 h-4" />}>
              Clear
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Upload & Configuration Panel */}
          <div className="xl:col-span-1 space-y-6">
            {/* Drop Zone */}
            <div
              className={cn(
                'card p-6 border-2 border-dashed transition-all duration-fast relative',
                dragging ? 'border-forestGreen bg-forestGreenLight/20' : 'border-border hover:border-accentLime/50'
              )}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleInputChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                aria-label="Upload image for detection"
              />

              {!selectedFile ? (
                <div className="text-center py-8">
                  <div className="mx-auto w-16 h-16 rounded-xl bg-background flex items-center justify-center mb-4">
                    <Upload className="w-8 h-8 text-textMuted" />
                  </div>
                  <h3 className="font-heading font-semibold text-heading-sm text-text mb-1">
                    Drop image here or click to browse
                  </h3>
                  <p className="text-body-sm text-textMuted mb-4">
                    Supports JPG, PNG, WebP up to 10MB
                  </p>
                  <Button variant="secondary" leftIcon={<Upload className="w-4 h-4" />}>
                    Choose File
                  </Button>
                </div>
              ) : (
                <div className="relative">
                  <div className="aspect-video rounded-lg overflow-hidden bg-background">
                    <img
                      src={previewUrl ?? undefined}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      onClick={clearFile}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
                      aria-label="Remove image"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Model Settings */}
            {selectedFile && (
              <div className="card p-6 space-y-5">
                <h3 className="font-heading font-semibold text-heading-sm flex items-center gap-2">
                  <Brain className="w-5 h-5 text-forestGreen" />
                  Model Settings
                </h3>

                <div>
                  <label className="label">Model Version</label>
                  <select
                    value={modelVersion}
                    onChange={(e) => setModelVersion(e.target.value)}
                    className="input"
                  >
                    <option value="yolov8n">YOLOv8 Nano (Fastest)</option>
                    <option value="yolov8s">YOLOv8 Small (Balanced)</option>
                    <option value="yolov8m">YOLOv8 Medium (Accurate)</option>
                    <option value="heuristic">OpenCV Heuristic (Fallback)</option>
                  </select>
                </div>

                <div>
                  <label className="label flex items-center justify-between">
                    Confidence Threshold
                    <span className="text-body-sm font-mono text-forestGreen">{confidenceThreshold.toFixed(2)}</span>
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="0.9"
                    step="0.05"
                    value={confidenceThreshold}
                    onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
                    className="w-full h-2 bg-border rounded-lg appearance-none cursor-pointer accent-forestGreen"
                  />
                </div>

                <div>
                  <label className="label flex items-center justify-between">
                    IoU Threshold
                    <span className="text-body-sm font-mono text-forestGreen">{iouThreshold.toFixed(2)}</span>
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="0.9"
                    step="0.05"
                    value={iouThreshold}
                    onChange={(e) => setIouThreshold(parseFloat(e.target.value))}
                    className="w-full h-2 bg-border rounded-lg appearance-none cursor-pointer accent-forestGreen"
                  />
                </div>
              </div>
            )}

            {/* Run Detection Button */}
            {selectedFile && (
              <Button
                onClick={runDetection}
                disabled={detecting}
                loading={detecting}
                className="w-full"
                size="lg"
                leftIcon={<Zap className="w-5 h-5" />}
              >
                {detecting ? 'Running Detection...' : 'Run Detection'}
              </Button>
            )}

            {/* Error Display */}
            {error && (
              <div className="card p-4 border-danger/30 bg-dangerLight">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-danger flex-shrink-0 mt-0.5" />
                  <p className="text-body-sm text-danger">{error}</p>
                </div>
              </div>
            )}
          </div>

          {/* Results Panel */}
          <div className="xl:col-span-2 space-y-6">
            {selectedFile && !detecting && results.length === 0 && !error && (
              <div className="card p-12 text-center">
                <Brain className="w-16 h-16 text-textMuted mx-auto mb-4" />
                <h3 className="font-heading text-heading-lg text-text mb-2">Ready to Detect</h3>
                <p className="text-textMuted mb-6">Click "Run Detection" to analyze the image for infrastructure defects</p>
                <div className="flex items-center justify-center gap-4 text-caption text-textMuted">
                  <span className="flex items-center gap-1">
                    <Camera className="w-4 h-4" />
                    {selectedFile.name}
                  </span>
                  <span className="flex items-center gap-1">
                    <Image className="w-4 h-4" />
                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                  </span>
                </div>
              </div>
            )}

            {detecting && (
              <div className="card p-12 text-center">
                <Loader2 className="w-12 h-12 text-forestGreen mx-auto mb-4 animate-spin" />
                <h3 className="font-heading text-heading-lg text-text mb-2">Running Detection...</h3>
                <p className="text-textMuted">Analyzing image with {modelVersion} model</p>
                <div className="mt-6 max-w-md mx-auto">
                  <div className="progress-bar">
                    <div className="progress-bar-fill bg-forestGreen animate-pulse" style={{ width: '100%' }} />
                  </div>
                </div>
              </div>
            )}

            {results.length > 0 && (
              <div className="card">
                <div className="p-6 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h2 className="font-heading font-semibold text-heading-md">Detection Results</h2>
                    <p className="text-body-sm text-textMuted mt-1">
                      Found {results.length} detection{results.length !== 1 ? 's' : ''} in {results[0]?.inference_time_ms || 0}ms
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" leftIcon={<Download className="w-4 h-4" />}>
                      Export JSON
                    </Button>
                  </div>
                </div>

                <div className="p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {results.map((result, index) => (
                      <div key={index} className="space-y-3">
                        <div className="aspect-video rounded-lg overflow-hidden bg-background relative">
                          <img
                            src={previewUrl ?? undefined}
                            alt={`Detection ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                          {/* Bounding box overlay */}
                          <div
                            className="absolute border-2 border-accentLime"
                            style={{
                              left: `${result.bbox_x1 * 100}%`,
                              top: `${result.bbox_y1 * 100}%`,
                              width: `${(result.bbox_x2 - result.bbox_x1) * 100}%`,
                              height: `${(result.bbox_y2 - result.bbox_y1) * 100}%`,
                            }}
                          >
                            <div className="absolute -top-6 left-0 bg-accentLime text-text text-caption font-medium px-2 py-0.5 rounded whitespace-nowrap">
                              {result.class_name} {Math.round(result.confidence * 100)}%
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium text-body text-text capitalize">{result.class_name.replace(/_/g, ' ')}</p>
                            <p className="text-body-sm text-textMuted">
                              Model: {result.model_version} • {result.inference_time_ms}ms
                            </p>
                          </div>
                          <span className={cn('badge', getSeverityColor(result.confidence))}>
                            {Math.round(result.confidence * 100)}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {results.length === 0 && selectedFile && !detecting && !error && (
              <div className="card p-8 text-center">
                <CheckCircle className="w-12 h-12 text-textMuted mx-auto mb-4" />
                <h3 className="font-heading text-heading-lg text-text mb-2">No Defects Detected</h3>
                <p className="text-textMuted">The model did not find any infrastructure defects in this image above the confidence threshold.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}