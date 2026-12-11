'use client';

import React, { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { StatCard } from '@/components/ui/StatCard';
import { api, Incident, PaginatedResponse } from '@/services/api';
import { formatRelativeTime, getSeverityColor, getCategoryColor, getSeverityLabel, getCategoryLabel } from '@/lib/utils';
import {
  AlertTriangle,
  MapPin,
  Camera,
  TrendingUp,
  Brain,
  Clock,
  Loader2,
  ChevronRight,
  Eye,
  MoreVertical,
  Download,
  Filter,
  Search,
  RefreshCw,
  BarChart3,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface OverviewStats {
  total_incidents: number;
  open_incidents: number;
  critical_incidents: number;
  detections_today: number;
  predictions_active: number;
  models_deployed: number;
}

export default function OverviewPage() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [recentIncidents, setRecentIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch stats and recent incidents in parallel
      const [statsRes, incidentsRes] = await Promise.all([
        api.getIncidentStats(),
        api.getIncidents({ page: 1, page_size: 5 }),
      ]);

      setStats(statsRes);
      setRecentIncidents(incidentsRes.items);
    } catch (err) {
      setError('Failed to load dashboard data. Please ensure the backend is running on port 8000.');
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading) {
    return (
      <MainLayout title="Overview" breadcrumbs={[{ label: 'Overview' }]}>
        <div className="space-y-6">
          {/* Stats Grid Skeleton */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <StatCard key={i} title="Loading" value="--" loading />
            ))}
          </div>

          {/* Recent Incidents Skeleton */}
          <div className="card">
            <div className="p-6 border-b border-border">
              <h2 className="font-heading font-semibold text-heading-md">Recent Incidents</h2>
            </div>
            <div className="p-6 space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 animate-pulse">
                  <div className="w-12 h-12 bg-border rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-1/4 bg-border rounded" />
                    <div className="h-3 w-1/2 bg-border rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (error) {
    return (
      <MainLayout title="Overview" breadcrumbs={[{ label: 'Overview' }]}>
        <div className="card p-8 text-center">
          <AlertTriangle className="w-12 h-12 text-danger mx-auto mb-4" />
          <h2 className="font-heading text-heading-lg text-text mb-2">Unable to Load Dashboard</h2>
          <p className="text-textMuted mb-6">{error}</p>
          <button onClick={fetchData} className="btn-primary" disabled={loading}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Retry
          </button>
        </div>
      </MainLayout>
    );
  }

  const statCards = [
    {
      title: 'Total Incidents',
      value: stats?.total_incidents ?? 0,
      icon: <AlertTriangle className="w-6 h-6" />,
      iconColor: 'bg-forestGreenLight text-forestGreen',
      change: 12.5,
      changeLabel: 'vs last month',
      trend: 'up' as const,
    },
    {
      title: 'Open Incidents',
      value: stats?.open_incidents ?? 0,
      icon: <MapPin className="w-6 h-6" />,
      iconColor: 'bg-infoLight text-info',
      change: -3.2,
      changeLabel: 'vs last week',
      trend: 'down' as const,
    },
    {
      title: 'Critical Severity',
      value: stats?.critical_incidents ?? 0,
      icon: <AlertTriangle className="w-6 h-6" />,
      iconColor: 'bg-dangerLight text-danger',
      change: 0,
      changeLabel: 'vs yesterday',
      trend: 'neutral' as const,
    },
    {
      title: 'Detections Today',
      value: stats?.detections_today ?? 0,
      icon: <Camera className="w-6 h-6" />,
      iconColor: 'bg-accentLimeLight text-forestGreen',
      change: 28.7,
      changeLabel: 'vs avg',
      trend: 'up' as const,
    },
    {
      title: 'Active Predictions',
      value: stats?.predictions_active ?? 0,
      icon: <TrendingUp className="w-6 h-6" />,
      iconColor: 'bg-warningLight text-warning',
      change: 5.1,
      changeLabel: 'vs last week',
      trend: 'up' as const,
    },
    {
      title: 'Deployed Models',
      value: stats?.models_deployed ?? 0,
      icon: <Brain className="w-6 h-6" />,
      iconColor: 'bg-purple-100 text-purple-700',
      change: 0,
      changeLabel: 'stable',
      trend: 'neutral' as const,
    },
  ];

  return (
    <MainLayout title="Overview" breadcrumbs={[{ label: 'Overview' }]}>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-heading font-bold text-display-md text-text">Dashboard Overview</h1>
            <p className="text-body text-textMuted mt-1">Real-time monitoring of urban infrastructure health</p>
          </div>
          <div className="flex items-center gap-2">
            <button className="btn-secondary btn-sm" onClick={fetchData} disabled={loading}>
              <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
              Refresh
            </button>
          </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {statCards.map((stat, index) => (
            <StatCard key={index} {...stat} />
          ))}
        </div>

        {/* Recent Incidents & Quick Actions */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Recent Incidents */}
          <div className="xl:col-span-2 card">
            <div className="p-6 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <h2 className="font-heading font-semibold text-heading-md">Recent Incidents</h2>
              <div className="flex items-center gap-2">
                <button className="btn-ghost btn-sm">
                  <Filter className="w-4 h-4" />
                  Filter
                </button>
                <a href="/incidents" className="btn-ghost btn-sm">
                  View All <ChevronRight className="w-4 h-4" />
                </a>
              </div>
            </div>

            {recentIncidents.length === 0 ? (
              <div className="p-12 text-center">
                <MapPin className="w-12 h-12 text-textMuted mx-auto mb-4" />
                <h3 className="font-heading text-heading-sm text-text mb-1">No incidents yet</h3>
                <p className="text-textMuted mb-4">Start by reporting an incident or running a detection</p>
                <a href="/detection" className="btn-primary">
                  <Camera className="w-4 h-4 mr-2" />
                  Run Detection
                </a>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {recentIncidents.map((incident) => (
                  <div key={incident.id} className="p-4 hover:bg-background/50 transition-colors duration-fast flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className={cn('w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0', getCategoryColor(incident.category))}>
                        <MapPin className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-medium text-body text-text truncate">{incident.title}</h3>
                        <p className="text-body-sm text-textMuted truncate">{incident.description}</p>
                        <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                          <span className={cn('badge', getSeverityColor(incident.severity))}>
                            {getSeverityLabel(incident.severity)}
                          </span>
                          <span className={cn('badge', getCategoryColor(incident.category))}>
                            {getCategoryLabel(incident.category)}
                          </span>
                          <span className="badge badge-neutral">{incident.source_type}</span>
                          <time className="text-caption text-textMuted" dateTime={incident.created_at}>
                            {formatRelativeTime(incident.created_at)}
                          </time>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 sm:ml-auto">
                      <a href={`/incidents/${incident.id}`} className="btn-ghost btn-icon btn-sm" aria-label="View incident details">
                        <Eye className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="card p-6">
            <h2 className="font-heading font-semibold text-heading-md mb-6">Quick Actions</h2>
            <div className="space-y-3">
              <a href="/detection" className="btn-accent w-full justify-start gap-3">
                <Camera className="w-5 h-5" />
                <span>Run AI Detection</span>
              </a>
              <a href="/incidents" className="btn-secondary w-full justify-start gap-3">
                <MapPin className="w-5 h-5" />
                <span>Browse Incidents</span>
              </a>
              <a href="/map" className="btn-secondary w-full justify-start gap-3">
                <MapPin className="w-5 h-5" />
                <span>Open City Map</span>
              </a>
              <a href="/risk" className="btn-secondary w-full justify-start gap-3">
                <TrendingUp className="w-5 h-5" />
                <span>View Risk Predictions</span>
              </a>
              <a href="/analytics" className="btn-secondary w-full justify-start gap-3">
                <BarChart3 className="w-5 h-5" />
                <span>Analytics Dashboard</span>
              </a>
              <a href="/models" className="btn-secondary w-full justify-start gap-3">
                <Brain className="w-5 h-5" />
                <span>Manage Models</span>
              </a>
            </div>

            {/* System Status */}
            <div className="mt-8 pt-6 border-t border-border">
              <h3 className="font-heading font-medium text-heading-sm mb-4">System Status</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-body-sm text-text">API Connection</span>
                  <span className="flex items-center gap-1.5 text-body-sm">
                    <span className="w-2 h-2 rounded-full bg-accentLime" />
                    <span className="text-forestGreen font-medium">Connected</span>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-body-sm text-text">ML Models</span>
                  <span className="flex items-center gap-1.5 text-body-sm">
                    <span className="w-2 h-2 rounded-full bg-accentLime" />
                    <span className="text-forestGreen font-medium">{stats?.models_deployed ?? 0} Deployed</span>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-body-sm text-text">Database</span>
                  <span className="flex items-center gap-1.5 text-body-sm">
                    <span className="w-2 h-2 rounded-full bg-accentLime" />
                    <span className="text-forestGreen font-medium">Healthy</span>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-body-sm text-text">Last Sync</span>
                  <span className="text-body-sm text-textMuted">Just now</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}