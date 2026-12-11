'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { api } from '@/services/api';
import { StatCard } from '@/components/ui/StatCard';
import { Button } from '@/components/ui/Button';
import { cn, formatDate } from '@/lib/utils';
import {
  Cpu,
  Loader2,
  RefreshCw,
  Download,
  Settings,
  Trash2,
  Eye,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Plus,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  Archive,
  Upload,
  BarChart2,
  Brain,
  Zap,
} from 'lucide-react';

const MODEL_TYPES = ['detection', 'severity', 'risk', 'nlp', 'custom'] as const;
const MODEL_STATUSES = ['training', 'ready', 'deployed', 'archived', 'failed'] as const;

export default function ModelsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [models, setModels] = useState<any[]>([]);
  const [datasets, setDatasets] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, page_size: 10, total: 0, total_pages: 1 });
  const [filters, setFilters] = useState({
    type: '',
    status: '',
    search: '',
  });
  const [activeTab, setActiveTab] = useState<'models' | 'datasets'>('models');
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showDatasetModal, setShowDatasetModal] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [registerForm, setRegisterForm] = useState({
    name: '',
    version: '1.0.0',
    type: 'detection' as any,
    framework: 'pytorch',
    model_path: '',
    config_path: '',
    description: '',
    hyperparameters: {} as any,
    metrics: {} as any,
  });
  const [datasetForm, setDatasetForm] = useState({
    name: '',
    version: '1.0.0',
    type: 'images' as any,
    description: '',
    source: '',
    path: '',
    size_bytes: 0,
    num_samples: 0,
    metadata: {} as any,
  });

  const fetchModels = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        page: pagination.page,
        page_size: pagination.page_size,
        ...(filters.type && { task: filters.type }),
        ...(filters.status && { status: filters.status }),
        ...(filters.search && { search: filters.search }),
      };
      const res = await api.getModels(params);
      setModels(res.items || []);
      setPagination(prev => ({
        ...prev,
        total: res.total ?? 0,
        total_pages: res.total_pages ?? 1,
      }));
    } catch (err) {
      setError('Failed to load models. Please ensure the backend is running.');
      console.error('Fetch models error:', err);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.page_size, filters]);

  const fetchDatasets = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getDatasets({ page: 1, page_size: 50 });
      setDatasets(res.items || []);
    } catch (err) {
      console.error('Fetch datasets error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'models') {
      fetchModels();
    } else {
      fetchDatasets();
    }
  }, [activeTab, fetchModels, fetchDatasets]);

  const handleRegisterModel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setRegistering(true);
      await api.registerModel({
        name: registerForm.name,
        version: registerForm.version,
        task: registerForm.type,
        framework: registerForm.framework,
        model_path: registerForm.model_path || undefined,
        metrics: registerForm.metrics,
      });
      setShowRegisterModal(false);
      setRegisterForm({
        name: '',
        version: '1.0.0',
        type: 'detection',
        framework: 'pytorch',
        model_path: '',
        config_path: '',
        description: '',
        hyperparameters: {},
        metrics: {},
      });
      fetchModels();
    } catch (err) {
      console.error('Register model error:', err);
      alert('Failed to register model. Please try again.');
    } finally {
      setRegistering(false);
    }
  };

  const handleRegisterDataset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setRegistering(true);
      await api.createDataset({
        name: datasetForm.name,
        source: datasetForm.source || undefined,
        record_count: datasetForm.num_samples,
      });
      setShowDatasetModal(false);
      setDatasetForm({
        name: '',
        version: '1.0.0',
        type: 'images',
        description: '',
        source: '',
        path: '',
        size_bytes: 0,
        num_samples: 0,
        metadata: {},
      });
      fetchDatasets();
    } catch (err) {
      console.error('Register dataset error:', err);
      alert('Failed to register dataset. Please try again.');
    } finally {
      setRegistering(false);
    }
  };

  const handleDeleteModel = async (id: string) => {
    if (!confirm('Are you sure you want to delete this model?')) return;
    try {
      await api.deleteModel(id);
      fetchModels();
    } catch (err) {
      console.error('Delete model error:', err);
      alert('Failed to delete model.');
    }
  };

  const handleDownloadModel = async (model: any) => {
    try {
      const blob = await api.downloadModel(model.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${model.name}-v${model.version}.${model.framework === 'onnx' ? 'onnx' : 'pt'}`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Download model error:', err);
      alert('Failed to download model.');
    }
  };

  const handleDeployModel = async (model: any) => {
    try {
      await api.setDefaultModel(String(model.id));
      fetchModels();
    } catch (err) {
      console.error('Deploy model error:', err);
      alert('Failed to deploy model.');
    }
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      training: 'badge-info',
      ready: 'badge-success',
      deployed: 'badge-forestGreen',
      archived: 'badge-neutral',
      failed: 'badge-danger',
    };
    const icons: Record<string, React.ReactNode> = {
      training: <Loader2 className="w-3 h-3 animate-spin" />,
      ready: <CheckCircle className="w-3 h-3" />,
      deployed: <Zap className="w-3 h-3" />,
      archived: <Archive className="w-3 h-3" />,
      failed: <XCircle className="w-3 h-3" />,
    };
    return (
      <span className={cn('badge', badges[status])}>
        {icons[status]}
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  const getTypeBadge = (type: string) => {
    const colors: Record<string, string> = {
      detection: 'badge-info',
      severity: 'badge-warning',
      risk: 'badge-danger',
      nlp: 'badge-purple',
      custom: 'badge-neutral',
    };
    const icons: Record<string, React.ReactNode> = {
      detection: <Eye className="w-3 h-3" />,
      severity: <AlertCircle className="w-3 h-3" />,
      risk: <Zap className="w-3 h-3" />,
      nlp: <Brain className="w-3 h-3" />,
      custom: <Settings className="w-3 h-3" />,
    };
    return (
      <span className={cn('badge', colors[type])}>
        {icons[type]}
        {type.charAt(0).toUpperCase() + type.slice(1)}
      </span>
    );
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getModelIcon = (type: string) => {
    const icons: Record<string, React.ReactNode> = {
      detection: <Eye className="w-8 h-8" />,
      severity: <AlertCircle className="w-8 h-8" />,
      risk: <Zap className="w-8 h-8" />,
      nlp: <Brain className="w-8 h-8" />,
      custom: <Cpu className="w-8 h-8" />,
    };
    return icons[type] || <Cpu className="w-8 h-8" />;
  };

  if (loading && models.length === 0 && datasets.length === 0) {
    return (
      <MainLayout title="Model Center" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'Model Center' }]}>
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-heading font-bold text-display-md text-text">Model Center</h1>
              <p className="text-body text-textMuted mt-1">Manage ML models, versions, and datasets</p>
            </div>
          </div>
          <div className="card p-8 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-forestGreen mx-auto mb-4" />
            <p className="text-textMuted">Loading model registry...</p>
          </div>
        </div>
      </MainLayout>
    );
  }

  const modelStats = [
    {
      title: 'Total Models',
      value: models.length,
      icon: <Brain className="w-6 h-6" />,
      iconColor: 'bg-forestGreenLight text-forestGreen',
    },
    {
      title: 'Deployed',
      value: models.filter(m => m.status === 'deployed').length,
      icon: <Zap className="w-6 h-6" />,
      iconColor: 'bg-accentLimeLight text-accentLimeDark',
    },
    {
      title: 'Training',
      value: models.filter(m => m.status === 'training').length,
      icon: <Loader2 className="w-6 h-6" />,
      iconColor: 'bg-infoLight text-info',
    },
    {
      title: 'Datasets',
      value: datasets.length,
      icon: <BarChart2 className="w-6 h-6" />,
      iconColor: 'bg-purple-100 text-purple-700',
    },
  ];

  return (
    <MainLayout title="Model Center" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'Model Center' }]}>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-heading font-bold text-display-md text-text">Model Center</h1>
            <p className="text-body text-textMuted mt-1">Manage ML models, versions, and datasets</p>
          </div>
          <Button leftIcon={activeTab === 'models' ? <Plus className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
            onClick={activeTab === 'models' ? () => setShowRegisterModal(true) : () => setShowDatasetModal(true)}>
            {activeTab === 'models' ? 'Register Model' : 'Register Dataset'}
          </Button>
        </div>

        {/* Tab Navigation */}
        <div className="card p-1">
          <div className="flex gap-1" role="tablist">
            <button
              role="tab"
              aria-selected={activeTab === 'models'}
              onClick={() => setActiveTab('models')}
              className={cn(
                'flex-1 py-3 px-4 rounded-lg text-body font-medium transition-all',
                activeTab === 'models'
                  ? 'bg-forestGreen text-white shadow-elevation-1'
                  : 'text-textMuted hover:text-text hover:bg-gray-100'
              )}
            >
              <Brain className="w-4 h-4 inline-block mr-2" /> Models
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'datasets'}
              onClick={() => setActiveTab('datasets')}
              className={cn(
                'flex-1 py-3 px-4 rounded-lg text-body font-medium transition-all',
                activeTab === 'datasets'
                  ? 'bg-forestGreen text-white shadow-elevation-1'
                  : 'text-textMuted hover:text-text hover:bg-gray-100'
              )}
            >
              <BarChart2 className="w-4 h-4 inline-block mr-2" /> Datasets
            </button>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {modelStats.map((stat, index) => (
            <StatCard key={index} {...stat} />
          ))}
        </div>

        {/* Models Tab */}
        {activeTab === 'models' && (
          <>
            {/* Filters */}
            <div className="card p-4">
              <div className="flex flex-col lg:flex-row gap-4">
                <div className="flex-1 flex items-center gap-2">
                  <Search className="w-4 h-4 text-textMuted" />
                  <input
                    type="text"
                    placeholder="Search models..."
                    value={filters.search}
                    onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value, page: 1 }))}
                    className="input flex-1"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-body-sm text-textMuted">Type:</label>
                  <select
                    value={filters.type}
                    onChange={(e) => setFilters(prev => ({ ...prev, type: e.target.value, page: 1 }))}
                    className="input w-auto"
                  >
                    <option value="">All Types</option>
                    {MODEL_TYPES.map(t => (
                      <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-body-sm text-textMuted">Status:</label>
                  <select
                    value={filters.status}
                    onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value, page: 1 }))}
                    className="input w-auto"
                  >
                    <option value="">All Status</option>
                    {MODEL_STATUSES.map(s => (
                      <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <Button variant="ghost" size="sm" onClick={fetchModels} disabled={loading} leftIcon={<RefreshCw className="w-4 h-4" />}>
                  Refresh
                </Button>
              </div>
            </div>

            {/* Models Table */}
            <div className="card">
              <div className="p-6 border-b border-border">
                <h2 className="font-heading font-semibold text-heading-md">Registered Models</h2>
              </div>
              {models.length === 0 ? (
                <div className="p-12 text-center">
                  <Brain className="w-16 h-16 text-textMuted mx-auto mb-4" />
                  <h3 className="font-heading font-medium text-heading-sm text-text mb-2">No models registered</h3>
                  <p className="text-body text-textMuted mb-6">Register your first ML model to get started</p>
                  <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => setShowRegisterModal(true)}>
                    Register Model
                  </Button>
                </div>
              ) : (
                <>
                  <div className="table-container">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Model</th>
                          <th>Version</th>
                          <th>Type</th>
                          <th>Framework</th>
                          <th>Status</th>
                          <th>Accuracy</th>
                          <th>Size</th>
                          <th>Created</th>
                          <th className="text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {models.map((model: any) => (
                          <tr key={model.id}>
                            <td>
                              <div className="flex items-center gap-3">
                                <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center', 'bg-forestGreenLight text-forestGreen')}>
                                  {getModelIcon(model.type)}
                                </div>
                                <div>
                                  <p className="font-medium text-text">{model.name}</p>
                                  {model.description && (
                                    <p className="text-body-sm text-textMuted truncate max-w-xs">{model.description}</p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="font-mono text-body-sm">{model.version}</td>
                            <td>{getTypeBadge(model.type)}</td>
                            <td>
                              <span className="badge badge-neutral font-mono text-body-xs">{model.framework.toUpperCase()}</span>
                            </td>
                            <td>{getStatusBadge(model.status)}</td>
                            <td>
                              {model.metrics?.accuracy ? (
                                <span className="font-mono text-forestGreen">{(model.metrics.accuracy * 100).toFixed(1)}%</span>
                              ) : (
                                <span className="text-textMuted">—</span>
                              )}
                            </td>
                            <td className="font-mono text-body-sm">{formatBytes(model.size_bytes)}</td>
                            <td className="font-mono text-body-sm">{formatDate(model.created_at)}</td>
                            <td className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                {model.status === 'ready' && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    leftIcon={<Zap className="w-3 h-3" />}
                                    onClick={() => handleDeployModel(model)}
                                  >
                                    Deploy
                                  </Button>
                                )}
                                {model.status === 'deployed' && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    leftIcon={<Download className="w-3 h-3" />}
                                    onClick={() => handleDownloadModel(model)}
                                  >
                                    Download
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  leftIcon={<Eye className="w-3 h-3" />}
                                  onClick={() => window.open(`/api/models/${model.id}/view`, '_blank')}
                                >
                                  View
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-danger hover:text-danger hover:bg-dangerLight"
                                  leftIcon={<Trash2 className="w-3 h-3" />}
                                  onClick={() => handleDeleteModel(model.id)}
                                >
                                  Delete
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  {pagination.total_pages > 1 && (
                    <div className="p-4 border-t border-border flex items-center justify-between">
                      <p className="text-body-sm text-textMuted">
                        Showing {((pagination.page - 1) * pagination.page_size) + 1} to{' '}
                        {Math.min(pagination.page * pagination.page_size, pagination.total)} of{' '}
                        {pagination.total} models
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={pagination.page === 1}
                          onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                          leftIcon={<ChevronLeft className="w-4 h-4" />}
                        >
                          Previous
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={pagination.page === pagination.total_pages}
                          onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                          rightIcon={<ChevronRight className="w-4 h-4" />}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Register Model Modal */}
            {showRegisterModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fade-in">
                <div className="bg-surface rounded-xl shadow-elevation-3 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                  <div className="p-6 border-b border-border flex items-center justify-between">
                    <h2 className="font-heading font-semibold text-heading-lg">Register New Model</h2>
                    <Button variant="ghost" size="sm" onClick={() => setShowRegisterModal(false)}>
                      <XCircle className="w-5 h-5" />
                    </Button>
                  </div>
                  <form onSubmit={handleRegisterModel} className="p-6 space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="label">Model Name *</label>
                        <input
                          type="text"
                          value={registerForm.name}
                          onChange={(e) => setRegisterForm(prev => ({ ...prev, name: e.target.value }))}
                          className="input"
                          placeholder="e.g., YOLOv8-Pothole-Detector"
                          required
                        />
                      </div>
                      <div>
                        <label className="label">Version *</label>
                        <input
                          type="text"
                          value={registerForm.version}
                          onChange={(e) => setRegisterForm(prev => ({ ...prev, version: e.target.value }))}
                          className="input"
                          placeholder="e.g., 1.0.0"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="label">Type *</label>
                        <select
                          value={registerForm.type}
                          onChange={(e) => setRegisterForm(prev => ({ ...prev, type: e.target.value as any }))}
                          className="input"
                        >
                          {MODEL_TYPES.map(t => (
                            <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="label">Framework *</label>
                        <select
                          value={registerForm.framework}
                          onChange={(e) => setRegisterForm(prev => ({ ...prev, framework: e.target.value }))}
                          className="input"
                        >
                          <option value="pytorch">PyTorch</option>
                          <option value="onnx">ONNX</option>
                          <option value="tensorflow">TensorFlow</option>
                          <option value="sklearn">scikit-learn</option>
                          <option value="xgboost">XGBoost</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="label">Model File Path *</label>
                      <input
                        type="text"
                        value={registerForm.model_path}
                        onChange={(e) => setRegisterForm(prev => ({ ...prev, model_path: e.target.value }))}
                        className="input"
                        placeholder="/models/yolov8_pothole.pt"
                        required
                      />
                    </div>

                    <div>
                      <label className="label">Config File Path (optional)</label>
                      <input
                        type="text"
                        value={registerForm.config_path}
                        onChange={(e) => setRegisterForm(prev => ({ ...prev, config_path: e.target.value }))}
                        className="input"
                        placeholder="/models/yolov8_pothole.yaml"
                      />
                    </div>

                    <div>
                      <label className="label">Description</label>
                      <textarea
                        value={registerForm.description}
                        onChange={(e) => setRegisterForm(prev => ({ ...prev, description: e.target.value }))}
                        className="input"
                        rows={3}
                        placeholder="Brief description of the model's purpose and capabilities"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="label">Hyperparameters (JSON)</label>
                        <textarea
                          value={JSON.stringify(registerForm.hyperparameters, null, 2)}
                          onChange={(e) => {
                            try {
                              setRegisterForm(prev => ({ ...prev, hyperparameters: JSON.parse(e.target.value) }));
                            } catch {}
                          }}
                          className="input font-mono text-body-sm"
                          rows={4}
                          placeholder='{"learning_rate": 0.001, "batch_size": 16, "epochs": 100}'
                        />
                      </div>
                      <div>
                        <label className="label">Metrics (JSON)</label>
                        <textarea
                          value={JSON.stringify(registerForm.metrics, null, 2)}
                          onChange={(e) => {
                            try {
                              setRegisterForm(prev => ({ ...prev, metrics: JSON.parse(e.target.value) }));
                            } catch {}
                          }}
                          className="input font-mono text-body-sm"
                          rows={4}
                          placeholder='{"accuracy": 0.92, "precision": 0.89, "recall": 0.91, "f1": 0.90}'
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-border">
                      <Button type="button" variant="secondary" onClick={() => setShowRegisterModal(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={registering || !registerForm.name || !registerForm.model_path} leftIcon={registering ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}>
                        {registering ? 'Registering...' : 'Register Model'}
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </>
        )}

        {/* Datasets Tab */}
        {activeTab === 'datasets' && (
          <>
            {/* Datasets Table */}
            <div className="card">
              <div className="p-6 border-b border-border">
                <h2 className="font-heading font-semibold text-heading-md">Registered Datasets</h2>
              </div>
              {datasets.length === 0 ? (
                <div className="p-12 text-center">
                  <BarChart2 className="w-16 h-16 text-textMuted mx-auto mb-4" />
                  <h3 className="font-heading font-medium text-heading-sm text-text mb-2">No datasets registered</h3>
                  <p className="text-body text-textMuted mb-6">Register a dataset to track training data</p>
                  <Button leftIcon={<Upload className="w-4 h-4" />} onClick={() => setShowDatasetModal(true)}>
                    Register Dataset
                  </Button>
                </div>
              ) : (
                <div className="table-container">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Dataset</th>
                        <th>Version</th>
                        <th>Type</th>
                        <th>Samples</th>
                        <th>Size</th>
                        <th>Source</th>
                        <th>Created</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {datasets.map((dataset: any) => (
                        <tr key={dataset.id}>
                          <td>
                            <div>
                              <p className="font-medium text-text">{dataset.name}</p>
                              {dataset.description && (
                                <p className="text-body-sm text-textMuted truncate max-w-xs">{dataset.description}</p>
                              )}
                            </div>
                          </td>
                          <td className="font-mono text-body-sm">{dataset.version}</td>
                          <td>
                            <span className="badge badge-info">{dataset.type}</span>
                          </td>
                          <td className="font-mono">{dataset.num_samples?.toLocaleString() ?? 0}</td>
                          <td className="font-mono text-body-sm">{formatBytes(dataset.size_bytes)}</td>
                          <td className="text-body-sm truncate max-w-xs">{dataset.source}</td>
                          <td className="font-mono text-body-sm">{formatDate(dataset.created_at)}</td>
                          <td className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<Download className="w-3 h-3" />}
                                onClick={() => handleDownloadModel(dataset)}
                              >
                                Download
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<Eye className="w-3 h-3" />}
                                onClick={() => window.open(`/api/datasets/${dataset.id}/view`, '_blank')}
                              >
                                View
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-danger hover:text-danger hover:bg-dangerLight"
                                leftIcon={<Trash2 className="w-3 h-3" />}
                                onClick={() => handleDeleteModel(dataset.id)}
                              >
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Register Dataset Modal */}
            {showDatasetModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fade-in">
                <div className="bg-surface rounded-xl shadow-elevation-3 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                  <div className="p-6 border-b border-border flex items-center justify-between">
                    <h2 className="font-heading font-semibold text-heading-lg">Register New Dataset</h2>
                    <Button variant="ghost" size="sm" onClick={() => setShowDatasetModal(false)}>
                      <XCircle className="w-5 h-5" />
                    </Button>
                  </div>
                  <form onSubmit={handleRegisterDataset} className="p-6 space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="label">Dataset Name *</label>
                        <input
                          type="text"
                          value={datasetForm.name}
                          onChange={(e) => setDatasetForm(prev => ({ ...prev, name: e.target.value }))}
                          className="input"
                          placeholder="e.g., City-Pothole-Images"
                          required
                        />
                      </div>
                      <div>
                        <label className="label">Version *</label>
                        <input
                          type="text"
                          value={datasetForm.version}
                          onChange={(e) => setDatasetForm(prev => ({ ...prev, version: e.target.value }))}
                          className="input"
                          placeholder="e.g., 1.0.0"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="label">Type *</label>
                      <select
                        value={datasetForm.type}
                        onChange={(e) => setDatasetForm(prev => ({ ...prev, type: e.target.value as any }))}
                        className="input"
                      >
                        <option value="images">Images</option>
                        <option value="annotations">Annotations</option>
                        <option value="tabular">Tabular</option>
                        <option value="text">Text</option>
                        <option value="geojson">GeoJSON</option>
                      </select>
                    </div>

                    <div>
                      <label className="label">Description</label>
                      <textarea
                        value={datasetForm.description}
                        onChange={(e) => setDatasetForm(prev => ({ ...prev, description: e.target.value }))}
                        className="input"
                        rows={3}
                        placeholder="Brief description of the dataset"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="label">Source *</label>
                        <input
                          type="text"
                          value={datasetForm.source}
                          onChange={(e) => setDatasetForm(prev => ({ ...prev, source: e.target.value }))}
                          className="input"
                          placeholder="e.g., OpenStreetMap, City Open Data Portal"
                          required
                        />
                      </div>
                      <div>
                        <label className="label">File Path *</label>
                        <input
                          type="text"
                          value={datasetForm.path}
                          onChange={(e) => setDatasetForm(prev => ({ ...prev, path: e.target.value }))}
                          className="input"
                          placeholder="/data/pothole_images.zip"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="label">Size (bytes)</label>
                        <input
                          type="number"
                          value={datasetForm.size_bytes}
                          onChange={(e) => setDatasetForm(prev => ({ ...prev, size_bytes: parseInt(e.target.value) || 0 }))}
                          className="input"
                          placeholder="104857600"
                        />
                      </div>
                      <div>
                        <label className="label">Number of Samples</label>
                        <input
                          type="number"
                          value={datasetForm.num_samples}
                          onChange={(e) => setDatasetForm(prev => ({ ...prev, num_samples: parseInt(e.target.value) || 0 }))}
                          className="input"
                          placeholder="10000"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="label">Metadata (JSON)</label>
                      <textarea
                        value={JSON.stringify(datasetForm.metadata, null, 2)}
                        onChange={(e) => {
                          try {
                            setDatasetForm(prev => ({ ...prev, metadata: JSON.parse(e.target.value) }));
                          } catch {}
                        }}
                        className="input font-mono text-body-sm"
                        rows={4}
                        placeholder='{"classes": ["pothole", "crack"], "image_size": [640, 640], "split": {"train": 0.8, "val": 0.2}}'
                      />
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-border">
                      <Button type="button" variant="secondary" onClick={() => setShowDatasetModal(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={registering || !datasetForm.name || !datasetForm.path} leftIcon={registering ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}>
                        {registering ? 'Registering...' : 'Register Dataset'}
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
}