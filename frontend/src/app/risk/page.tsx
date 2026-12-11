'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { api, Prediction, PaginatedResponse } from '@/services/api';
import { StatCard } from '@/components/ui/StatCard';
import { Button } from '@/components/ui/Button';
import { formatRelativeTime, getRiskLevelColor, getRiskLevelLabel, cn } from '@/lib/utils';
import {
  TrendingUp,
  AlertTriangle,
  MapPin,
  Brain,
  Loader2,
  RefreshCw,
  Download,
  Filter,
  ChevronLeft,
  ChevronRight,
  Eye,
  Plus,
  Zap,
  BarChart3,
} from 'lucide-react';

const RISK_LEVELS = ['critical', 'high', 'medium', 'low'];

export default function RiskPage() {
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<{
    total_predictions: number;
    high_risk_zones: number;
    avg_risk_score: number;
    by_risk_level: Record<string, number>;
  } | null>(null);
  const [pagination, setPagination] = useState({ page: 1, page_size: 20, total: 0, total_pages: 0 });
  const [filters, setFilters] = useState({
    risk_level: '',
    zone_id: '',
    model_version: '',
  });
  const [heatmapData, setHeatmapData] = useState<any>(null);
  const [showHeatmap, setShowHeatmap] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        page: pagination.page,
        page_size: pagination.page_size,
        ...(filters.risk_level && { risk_level: filters.risk_level }),
        ...(filters.zone_id && { zone_id: filters.zone_id }),
        ...(filters.model_version && { model_version: filters.model_version }),
      };

      const [predictionsRes, statsRes, heatmapRes] = await Promise.all([
        api.getPredictions(params),
        api.getPredictionStats(),
        api.getRiskHeatmap({ risk_level: filters.risk_level }),
      ]);

      setPredictions(predictionsRes.items);
      setStats(statsRes);
      setHeatmapData(heatmapRes);
      setPagination(prev => ({ ...prev, total: predictionsRes.total, total_pages: predictionsRes.total_pages }));
    } catch (err) {
      setError('Failed to load predictions. Please ensure the backend is running.');
      console.error('Fetch predictions error:', err);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.page_size, filters]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (page: number) => {
    setPagination(prev => ({ ...prev, page }));
  };

  const handleBatchPredict = async () => {
    // This would open a modal for batch prediction
    console.log('Batch predict clicked');
  };

  const handleExport = async () => {
    try {
      const blob = await api.generateReport({
        title: 'Risk Predictions Export',
        type: 'predictions',
        format: 'csv',
        filters,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `risk-predictions-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
    }
  };

  if (loading && predictions.length === 0) {
    return (
      <MainLayout title="Risk Prediction" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'Risk Prediction' }]}>
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-heading font-bold text-display-md text-text">Risk Prediction</h1>
              <p className="text-body text-textMuted mt-1">AI-powered infrastructure risk forecasting and zone analysis</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <StatCard key={i} title="Loading" value="--" loading />
            ))}
          </div>
        </div>
      </MainLayout>
    );
  }

  const statCards = [
    {
      title: 'Total Predictions',
      value: stats?.total_predictions ?? 0,
      icon: <TrendingUp className="w-6 h-6" />,
      iconColor: 'bg-forestGreenLight text-forestGreen',
      change: 15.3,
      changeLabel: 'vs last week',
      trend: 'up' as const,
    },
    {
      title: 'High Risk Zones',
      value: stats?.high_risk_zones ?? 0,
      icon: <AlertTriangle className="w-6 h-6" />,
      iconColor: 'bg-dangerLight text-danger',
      change: -2.1,
      changeLabel: 'vs yesterday',
      trend: 'down' as const,
    },
    {
      title: 'Avg Risk Score',
      value: (stats?.avg_risk_score ?? 0).toFixed(2),
      icon: <Brain className="w-6 h-6" />,
      iconColor: 'bg-purple-100 text-purple-700',
      change: 0.05,
      changeLabel: 'improving',
      trend: 'up' as const,
    },
    {
      title: 'Critical Zones',
      value: stats?.by_risk_level?.critical ?? 0,
      icon: <MapPin className="w-6 h-6" />,
      iconColor: 'bg-dangerLight text-danger',
      change: 0,
      changeLabel: 'stable',
      trend: 'neutral' as const,
    },
  ];

  return (
    <MainLayout title="Risk Prediction" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'Risk Prediction' }]}>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-heading font-bold text-display-md text-text">Risk Prediction</h1>
            <p className="text-body text-textMuted mt-1">AI-powered infrastructure risk forecasting and zone analysis</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" leftIcon={<Download className="w-4 h-4" />} onClick={handleExport}>
              Export CSV
            </Button>
            <Button variant="accent" leftIcon={<Plus className="w-4 h-4" />} onClick={handleBatchPredict}>
              Batch Predict
            </Button>
            <Button variant="ghost" size="sm" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={fetchData} disabled={loading}>
              Refresh
            </Button>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((stat, index) => (
            <StatCard key={index} {...stat} />
          ))}
        </div>

        {/* Risk Level Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 card">
            <div className="p-6 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <h2 className="font-heading font-semibold text-heading-md">Risk Predictions</h2>
              <div className="flex items-center gap-2">
                <select
                  value={filters.risk_level}
                  onChange={(e) => handleFilterChange('risk_level', e.target.value)}
                  className="input w-auto min-w-[150px]"
                >
                  <option value="">All Risk Levels</option>
                  {RISK_LEVELS.map(level => (
                    <option key={level} value={level}>{level.charAt(0).toUpperCase() + level.slice(1)}</option>
                  ))}
                </select>
              </div>
            </div>

            {predictions.length === 0 ? (
              <div className="p-12 text-center">
                <Brain className="w-12 h-12 text-textMuted mx-auto mb-4" />
                <h3 className="font-heading text-heading-lg text-text mb-1">No predictions found</h3>
                <p className="text-textMuted mb-4">Generate predictions to see risk forecasts</p>
                <Button variant="primary" leftIcon={<Zap className="w-4 h-4" />} onClick={handleBatchPredict}>
                  Run Batch Prediction
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {predictions.map((prediction) => (
                  <div key={prediction.id} className="p-4 hover:bg-background/50 transition-colors duration-fast">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className={cn('w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0', getRiskLevelColor(prediction.risk_score))}>
                          <AlertTriangle className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-3 flex-wrap">
                            <h3 className="font-medium text-body text-text truncate">{prediction.zone_name}</h3>
                            <span className={cn('badge', getRiskLevelColor(prediction.risk_score))}>
                              {getRiskLevelLabel(prediction.risk_score)}
                            </span>
                            <span className="badge badge-neutral">{prediction.predicted_category.replace(/_/g, ' ')}</span>
                          </div>
                          <div className="flex items-center gap-3 mt-1.5 flex-wrap text-body-sm text-textMuted">
                            <span>Zone: {prediction.zone_id}</span>
                            <span>Horizon: {prediction.prediction_horizon_days} days</span>
                            <span>Model: {prediction.model_version}</span>
                            <time dateTime={prediction.created_at}>{formatRelativeTime(prediction.created_at)}</time>
                          </div>
                          {prediction.explanation && (
                            <p className="text-body-sm text-textMuted mt-2 line-clamp-2">{prediction.explanation}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-4 sm:ml-auto">
                        <div className="text-right hidden sm:block">
                          <p className="font-heading font-bold text-heading-sm text-text">
                            {(prediction.risk_score * 100).toFixed(0)}%
                          </p>
                          <p className="text-caption text-textMuted">Risk Score</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <a href={`/risk/${prediction.id}`} className="btn-ghost btn-icon btn-sm" aria-label="View prediction details">
                            <Eye className="w-4 h-4" />
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Pagination */}
            {pagination.total_pages > 1 && (
              <div className="p-4 border-t border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="text-body-sm text-textMuted">
                  Showing {(pagination.page - 1) * pagination.page_size + 1} to {Math.min(pagination.page * pagination.page_size, pagination.total)} of {pagination.total} predictions
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" leftIcon={<ChevronLeft className="w-4 h-4" />} onClick={() => handlePageChange(pagination.page - 1)} disabled={pagination.page === 1} />
                  {Array.from({ length: Math.min(5, pagination.total_pages) }, (_, i) => {
                    let pageNum: number;
                    if (pagination.total_pages <= 5) pageNum = i + 1;
                    else if (pagination.page <= 3) pageNum = i + 1;
                    else if (pagination.page >= pagination.total_pages - 2) pageNum = pagination.total_pages - 4 + i;
                    else pageNum = pagination.page - 2 + i;
                    return (
                      <Button key={pageNum} variant={pagination.page === pageNum ? 'primary' : 'ghost'} size="sm" onClick={() => handlePageChange(pageNum)}>{pageNum}</Button>
                    );
                  })}
                  <Button variant="ghost" size="sm" rightIcon={<ChevronRight className="w-4 h-4" />} onClick={() => handlePageChange(pagination.page + 1)} disabled={pagination.page === pagination.total_pages} />
                </div>
              </div>
            )}
          </div>

          {/* Risk Heatmap / Summary */}
          <div className="card p-6 space-y-6">
            <h2 className="font-heading font-semibold text-heading-md">Risk Overview</h2>

            {/* Risk Level Breakdown */}
            <div>
              <h3 className="font-medium text-body-sm text-text mb-3">Risk Level Distribution</h3>
              <div className="space-y-2">
                {RISK_LEVELS.map(level => {
                  const count = stats?.by_risk_level?.[level] ?? 0;
                  const percentage = stats?.total_predictions ? (count / stats.total_predictions) * 100 : 0;
                  return (
                    <div key={level} className="space-y-1">
                      <div className="flex items-center justify-between text-body-sm">
                        <span className={cn('font-medium', getRiskLevelColor(0.9))}>{level.charAt(0).toUpperCase() + level.slice(1)}</span>
                        <span className="text-textMuted">{count} ({percentage.toFixed(1)}%)</span>
                      </div>
                      <div className="progress-bar">
                        <div
                          className={cn('progress-bar-fill', getRiskLevelColor(0.9))}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="border-t border-border pt-6 space-y-3">
              <h3 className="font-medium text-body-sm text-text mb-3">Actions</h3>
              <Button variant="secondary" className="w-full justify-start gap-3" leftIcon={<Zap className="w-5 h-5" />} onClick={handleBatchPredict}>
                Run Batch Prediction
              </Button>
              <Button variant="secondary" className="w-full justify-start gap-3" leftIcon={<BarChart3 className="w-5 h-5" />}>
                View Risk Trends
              </Button>
              <Button variant="secondary" className="w-full justify-start gap-3" leftIcon={<Download className="w-5 h-5" />} onClick={handleExport}>
                Export Predictions
              </Button>
              <Button variant="ghost" className="w-full justify-start gap-3" leftIcon={<MapPin className="w-5 h-5" />}>
                Open in Map View
              </Button>
            </div>

            {/* Model Info */}
            <div className="border-t border-border pt-6">
              <h3 className="font-medium text-body-sm text-text mb-3">Active Model</h3>
              <div className="space-y-2 text-body-sm">
                <div className="flex justify-between">
                  <span className="text-textMuted">Model Type</span>
                  <span className="font-medium text-text">Gradient Boosting</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-textMuted">Version</span>
                  <span className="font-medium text-text">v1.2.0</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-textMuted">Accuracy (F1)</span>
                  <span className="font-medium text-text">0.87</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-textMuted">Last Trained</span>
                  <span className="font-medium text-text">2024-01-15</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}