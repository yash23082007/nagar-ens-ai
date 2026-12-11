import axios, { AxiosInstance, AxiosError } from 'axios';

// API Configuration
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError) => {
        console.error('API Error:', error.response?.data || error.message);
        return Promise.reject(error);
      }
    );
  }

  // Health check
  async healthCheck() {
    const response = await this.client.get('/health');
    return response.data;
  }

  // Incidents API
  async getIncidents(params?: {
    page?: number;
    page_size?: number;
    category?: string;
    severity?: string;
    source_type?: string;
    status?: string;
    start_date?: string;
    end_date?: string;
    lat_min?: number;
    lat_max?: number;
    lon_min?: number;
    lon_max?: number;
    search?: string;
  }) {
    const response = await this.client.get('/api/v1/incidents', { params });
    return response.data;
  }

  async getIncident(id: string) {
    const response = await this.client.get(`/api/v1/incidents/${id}`);
    return response.data;
  }

  async createIncident(data: {
    title: string;
    description: string;
    category: string;
    severity: string;
    latitude: number;
    longitude: number;
    address?: string;
    source_type: string;
    reporter_name?: string;
    reporter_contact?: string;
    metadata?: Record<string, unknown>;
  }) {
    const response = await this.client.post('/api/v1/incidents', data);
    return response.data;
  }

  async updateIncident(id: string, data: Partial<{
    title: string;
    description: string;
    category: string;
    severity: string;
    status: string;
    address: string;
    metadata: Record<string, unknown>;
  }>) {
    const response = await this.client.patch(`/api/v1/incidents/${id}`, data);
    return response.data;
  }

  async deleteIncident(id: string) {
    const response = await this.client.delete(`/api/v1/incidents/${id}`);
    return response.data;
  }

  async getIncidentsGeoJSON(params?: {
    category?: string;
    severity?: string;
    start_date?: string;
    end_date?: string;
  }) {
    const response = await this.client.get('/api/v1/incidents/geojson', { params });
    return response.data;
  }

  async getIncidentsHeatmap(params?: {
    category?: string;
    severity?: string;
    start_date?: string;
    end_date?: string;
    radius?: number;
  }) {
    const response = await this.client.get('/api/v1/incidents/heatmap', { params });
    return response.data;
  }

  async getIncidentStats() {
    const response = await this.client.get('/api/v1/incidents/stats/summary');
    return response.data;
  }

  // Detections API
  async getDetections(params?: {
    page?: number;
    page_size?: number;
    incident_id?: string;
    model_version?: string;
    min_confidence?: number;
    class_name?: string;
  }) {
    const response = await this.client.get('/api/v1/detections', { params });
    return response.data;
  }

  async getDetection(id: string) {
    const response = await this.client.get(`/api/v1/detections/${id}`);
    return response.data;
  }

  async runDetection(data: {
    image_url: string;
    model_version?: string;
    confidence_threshold?: number;
    iou_threshold?: number;
  }) {
    const response = await this.client.post('/api/v1/detections/run', data);
    return response.data;
  }

  async getDetectionStats() {
    const response = await this.client.get('/api/v1/detections/stats/summary');
    return response.data;
  }

  // Predictions API
  async getPredictions(params?: {
    page?: number;
    page_size?: number;
    zone_id?: string;
    risk_level?: string;
    model_version?: string;
    start_date?: string;
    end_date?: string;
  }) {
    const response = await this.client.get('/api/v1/predictions', { params });
    return response.data;
  }

  async getPrediction(id: string) {
    const response = await this.client.get(`/api/v1/predictions/${id}`);
    return response.data;
  }

  async createPrediction(data: {
    zone_id: string;
    zone_name: string;
    latitude: number;
    longitude: number;
    prediction_horizon_days: number;
    features: Record<string, unknown>;
    model_version?: string;
  }) {
    const response = await this.client.post('/api/v1/predictions', data);
    return response.data;
  }

  async batchPredict(data: {
    zones: Array<{
      zone_id: string;
      zone_name: string;
      latitude: number;
      longitude: number;
      features: Record<string, unknown>;
    }>;
    prediction_horizon_days: number;
    model_version?: string;
  }) {
    const response = await this.client.post('/api/v1/predictions/batch', data);
    return response.data;
  }

  async getPredictionStats() {
    const response = await this.client.get('/api/v1/predictions/stats/summary');
    return response.data;
  }

  async getRiskHeatmap(params?: {
    risk_level?: string;
    model_version?: string;
  }) {
    const response = await this.client.get('/api/v1/predictions/heatmap', { params });
    return response.data;
  }

  // Analytics API
  async getTrends(params?: {
    metric?: string;
    category?: string;
    severity?: string;
    granularity?: string;
    start_date?: string;
    end_date?: string;
  }) {
    const response = await this.client.get('/api/v1/analytics/trends', { params });
    return response.data;
  }

  async getCategoryDistribution(params?: {
    start_date?: string;
    end_date?: string;
  }) {
    const response = await this.client.get('/api/v1/analytics/category-distribution', { params });
    return response.data;
  }

  async getSeverityDistribution(params?: {
    start_date?: string;
    end_date?: string;
  }) {
    const response = await this.client.get('/api/v1/analytics/severity-distribution', { params });
    return response.data;
  }

  async getSourceDistribution(params?: {
    start_date?: string;
    end_date?: string;
  }) {
    const response = await this.client.get('/api/v1/analytics/source-distribution', { params });
    return response.data;
  }

  async getTopZones(params?: {
    metric?: string;
    limit?: number;
    start_date?: string;
    end_date?: string;
  }) {
    const response = await this.client.get('/api/v1/analytics/top-zones', { params });
    return response.data;
  }

  async getSummaryStats() {
    const response = await this.client.get('/api/v1/analytics/summary');
    return response.data;
  }

  // Models API
  async getModels(params?: {
    task?: string;
    framework?: string;
    status?: string;
    page?: number;
    page_size?: number;
  }) {
    const response = await this.client.get('/api/v1/models', { params });
    return response.data;
  }

  async getModel(id: string) {
    const response = await this.client.get(`/api/v1/models/${id}`);
    return response.data;
  }

  async registerModel(data: {
    name: string;
    version: string;
    task: string;
    framework: string;
    model_path?: string;
    metrics?: Record<string, unknown>;
  }) {
    const response = await this.client.post('/api/v1/models', data);
    return response.data;
  }

  async updateModel(id: string, data: Partial<{
    name: string;
    version: string;
    description: string;
    status: string;
    metrics: Record<string, unknown>;
    tags: string[];
  }>) {
    const response = await this.client.patch(`/api/v1/models/${id}`, data);
    return response.data;
  }

  async deleteModel(id: string) {
    const response = await this.client.delete(`/api/v1/models/${id}`);
    return response.data;
  }

  async setDefaultModel(id: string) {
    const response = await this.client.post(`/api/v1/models/${id}/set-active`);
    return response.data;
  }

  async downloadModel(id: string) {
    const response = await this.client.get(`/api/v1/models/${id}/download`, {
      responseType: 'blob',
    });
    return response.data;
  }

  async getDefaultModel(modelType: string) {
    const response = await this.client.get(`/api/v1/models/default/${modelType}`);
    return response.data;
  }

  async getModelMetrics(id: string) {
    const response = await this.client.get(`/api/v1/models/${id}/metrics`);
    return response.data;
  }

  // Datasets API
  async getDatasets(params?: {
    dataset_type?: string;
    status?: string;
    page?: number;
    page_size?: number;
  }) {
    const response = await this.client.get('/api/v1/datasets', { params });
    return response.data;
  }

  async getDataset(id: string) {
    const response = await this.client.get(`/api/v1/datasets/${id}`);
    return response.data;
  }

  async createDataset(data: {
    name: string;
    source?: string;
    license?: string;
    record_count?: number;
  }) {
    const response = await this.client.post('/api/v1/datasets', data);
    return response.data;
  }

  async updateDataset(id: string, data: Partial<{
    name: string;
    version: string;
    description: string;
    status: string;
    statistics: Record<string, unknown>;
    tags: string[];
  }>) {
    const response = await this.client.patch(`/api/v1/datasets/${id}`, data);
    return response.data;
  }

  async deleteDataset(id: string) {
    const response = await this.client.delete(`/api/v1/datasets/${id}`);
    return response.data;
  }

  async getDatasetStats(id: string) {
    const response = await this.client.get(`/api/v1/datasets/${id}/stats`);
    return response.data;
  }

  async getDatasetSamples(id: string, params?: {
    limit?: number;
    offset?: number;
  }) {
    const response = await this.client.get(`/api/v1/datasets/${id}/samples`, { params });
    return response.data;
  }

  // Upload API
  async uploadImage(file: File, metadata?: Record<string, unknown>) {
    const formData = new FormData();
    formData.append('file', file);
    if (metadata) {
      formData.append('metadata', JSON.stringify(metadata));
    }
    const response = await this.client.post('/api/v1/upload/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async uploadDataset(file: File, datasetType: string, metadata?: Record<string, unknown>) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('dataset_type', datasetType);
    if (metadata) {
      formData.append('metadata', JSON.stringify(metadata));
    }
    const response = await this.client.post('/api/v1/upload/dataset', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async uploadModel(file: File, modelType: string, metadata?: Record<string, unknown>) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('model_type', modelType);
    if (metadata) {
      formData.append('metadata', JSON.stringify(metadata));
    }
    const response = await this.client.post('/api/v1/upload/model', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  // Reports API
  async generateReport(data: {
    title: string;
    type: string;
    format: 'pdf' | 'csv' | 'geojson';
    filters?: Record<string, unknown>;
    include_charts?: boolean;
    include_raw_data?: boolean;
  }) {
    const response = await this.client.post('/api/v1/reports/generate', data, {
      responseType: 'blob',
    });
    return response.data;
  }

  async getReports(params?: {
    page?: number;
    page_size?: number;
    type?: string;
    status?: string;
    start_date?: string;
    end_date?: string;
    search?: string;
  }) {
    const response = await this.client.get('/api/v1/reports', { params });
    return response.data;
  }

  async getReport(id: string) {
    const response = await this.client.get(`/api/v1/reports/${id}`);
    return response.data;
  }

  async downloadReport(id: string) {
    const response = await this.client.get(`/api/v1/reports/${id}/download`, {
      responseType: 'blob',
    });
    return response.data;
  }

  async deleteReport(id: string) {
    const response = await this.client.delete(`/api/v1/reports/${id}`);
    return response.data;
  }
}

export const api = new ApiClient();

// Types
export interface Incident {
  id: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  status: string;
  latitude: number;
  longitude: number;
  address?: string;
  source_type: string;
  reporter_name?: string;
  reporter_contact?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  detections?: Detection[];
  predictions?: Prediction[];
}

export interface Detection {
  id: string;
  incident_id: string;
  image_url: string;
  class_name: string;
  confidence: number;
  bbox_x1: number;
  bbox_y1: number;
  bbox_x2: number;
  bbox_y2: number;
  model_version: string;
  inference_time_ms: number;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface Prediction {
  id: string;
  zone_id: string;
  zone_name: string;
  latitude: number;
  longitude: number;
  risk_score: number;
  risk_level: string;
  predicted_category: string;
  prediction_horizon_days: number;
  features: Record<string, unknown>;
  model_version: string;
  explanation?: string;
  created_at: string;
}

export interface Model {
  id: string;
  name: string;
  version: string;
  model_type: string;
  description?: string;
  model_path?: string;
  config_path?: string;
  metrics?: Record<string, unknown>;
  status: string;
  is_default: boolean;
  tags?: string[];
  created_at: string;
  updated_at: string;
}

export interface Dataset {
  id: string;
  name: string;
  version: string;
  description?: string;
  dataset_type: string;
  source_path?: string;
  statistics?: Record<string, unknown>;
  status: string;
  tags?: string[];
  created_at: string;
  updated_at: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface GeoJSONFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    geometry: {
      type: 'Point';
      coordinates: [number, number];
    };
    properties: Record<string, unknown>;
  }>;
}

export interface HeatmapData {
  type: 'heatmap';
  data: Array<{
    lat: number;
    lng: number;
    intensity: number;
  }>;
  radius: number;
  max_intensity: number;
}