'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { api } from '@/services/api';
import { StatCard } from '@/components/ui/StatCard';
import { Button } from '@/components/ui/Button';
import { cn, formatDate } from '@/lib/utils';
import {
  BarChart3,
  Loader2,
  RefreshCw,
  Download,
  Calendar,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
} from 'recharts';

const GRANULARITIES = ['daily', 'weekly', 'monthly'] as const;
const METRICS = ['incidents', 'detections', 'predictions'] as const;

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [metric, setMetric] = useState<'incidents' | 'detections' | 'predictions'>('incidents');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [trendsData, setTrendsData] = useState<any[]>([]);
  const [categoryData, setCategoryData] = useState<any[]>([]);
  const [severityData, setSeverityData] = useState<any[]>([]);
  const [sourceData, setSourceData] = useState<any[]>([]);
  const [topZonesData, setTopZonesData] = useState<any[]>([]);
  const [summaryStats, setSummaryStats] = useState<any>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        granularity,
        ...(dateRange.start && { start_date: dateRange.start }),
        ...(dateRange.end && { end_date: dateRange.end }),
        ...(metric !== 'incidents' && { metric }),
      };

      const [trendsRes, categoryRes, severityRes, sourceRes, topZonesRes, summaryRes] = await Promise.all([
        api.getTrends(params),
        api.getCategoryDistribution({ start_date: dateRange.start, end_date: dateRange.end }),
        api.getSeverityDistribution({ start_date: dateRange.start, end_date: dateRange.end }),
        api.getSourceDistribution({ start_date: dateRange.start, end_date: dateRange.end }),
        api.getTopZones({ metric, limit: 10, start_date: dateRange.start, end_date: dateRange.end }),
        api.getSummaryStats(),
      ]);

      setTrendsData(trendsRes.data || []);
      setCategoryData(categoryRes.data || []);
      setSeverityData(severityRes.data || []);
      setSourceData(sourceRes.data || []);
      setTopZonesData(topZonesRes.data || []);
      setSummaryStats(summaryRes);
    } catch (err) {
      setError('Failed to load analytics data. Please ensure the backend is running.');
      console.error('Fetch analytics error:', err);
    } finally {
      setLoading(false);
    }
  }, [granularity, metric, dateRange]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleExport = async (format: 'csv' | 'pdf') => {
    try {
      const blob = await api.generateReport({
        title: 'Analytics Report',
        type: 'analytics',
        format,
        filters: { granularity, metric, ...dateRange },
        include_charts: true,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `analytics-${new Date().toISOString().split('T')[0]}.${format}`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
    }
  };

  const COLORS = ['#245C48', '#B7D96A', '#3b82f6', '#f97316', '#ef4444', '#a855f7', '#06b6d4', '#22c55e', '#eab308', '#6b7280'];

  const getTrendIcon = (change: number) => {
    if (change > 0) return <TrendingUp className="w-4 h-4 text-accentLime" />;
    if (change < 0) return <TrendingDown className="w-4 h-4 text-danger" />;
    return <Minus className="w-4 h-4 text-textMuted" />;
  };

  if (loading && !summaryStats) {
    return (
      <MainLayout title="Analytics Lab" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'Analytics Lab' }]}>
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-heading font-bold text-display-md text-text">Analytics Lab</h1>
              <p className="text-body text-textMuted mt-1">Deep-dive analytics, trends, and insights</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <StatCard key={i} title="Loading" value="--" loading />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[1, 2].map(i => (
              <div key={i} className="card p-6 h-80 animate-pulse">
                <div className="h-8 w-1/4 bg-border rounded mb-4" />
                <div className="h-full bg-border rounded" />
              </div>
            ))}
          </div>
        </div>
      </MainLayout>
    );
  }

  const statCards = [
    {
      title: 'Total Incidents',
      value: summaryStats?.total_incidents ?? 0,
      icon: <BarChart3 className="w-6 h-6" />,
      iconColor: 'bg-forestGreenLight text-forestGreen',
      change: summaryStats?.incidents_change_pct ?? 0,
      changeLabel: 'vs prev period',
      trend: (summaryStats?.incidents_change_pct ?? 0) > 0 ? ('up' as const) : ('down' as const),
    },
    {
      title: 'Avg Daily Incidents',
      value: summaryStats?.avg_daily_incidents?.toFixed(1) ?? '0',
      icon: <TrendingUp className="w-6 h-6" />,
      iconColor: 'bg-infoLight text-info',
      change: 0,
      changeLabel: '',
      trend: 'neutral' as const,
    },
    {
      title: 'Top Category',
      value: categoryData[0]?.category?.replace(/_/g, ' ') ?? 'N/A',
      icon: <BarChart3 className="w-6 h-6" />,
      iconColor: 'bg-purple-100 text-purple-700',
      change: 0,
      changeLabel: `${categoryData[0]?.count ?? 0} incidents`,
      trend: 'neutral' as const,
    },
    {
      title: 'Critical Rate',
      value: `${((summaryStats?.critical_incidents ?? 0) / (summaryStats?.total_incidents ?? 1) * 100).toFixed(1)}%`,
      icon: <TrendingUp className="w-6 h-6" />,
      iconColor: 'bg-dangerLight text-danger',
      change: 0,
      changeLabel: '',
      trend: 'neutral' as const,
    },
  ];

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-surface border border-border rounded-lg shadow-elevation-2 p-3">
          <p className="font-medium text-text">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-body-sm" style={{ color: entry.color }}>
              {entry.name}: {entry.value.toLocaleString()}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <MainLayout title="Analytics Lab" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'Analytics Lab' }]}>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-heading font-bold text-display-md text-text">Analytics Lab</h1>
            <p className="text-body text-textMuted mt-1">Deep-dive analytics, trends, and insights</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" leftIcon={<Download className="w-4 h-4" />} onClick={() => handleExport('csv')}>
              Export CSV
            </Button>
            <Button variant="secondary" leftIcon={<Download className="w-4 h-4" />} onClick={() => handleExport('pdf')}>
              Export PDF
            </Button>
            <Button variant="ghost" size="sm" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={fetchData} disabled={loading}>
              Refresh
            </Button>
          </div>
        </div>

        {/* Controls */}
        <div className="card p-4">
          <div className="flex flex-col lg:flex-row lg:items-center gap-4">
            <div className="flex items-center gap-3">
              <label className="text-body-sm text-textMuted">Granularity:</label>
              <select
                value={granularity}
                onChange={(e) => setGranularity(e.target.value as any)}
                className="input w-auto"
              >
                {GRANULARITIES.map(g => (
                  <option key={g} value={g}>{g.charAt(0).toUpperCase() + g.slice(1)}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-3">
              <label className="text-body-sm text-textMuted">Metric:</label>
              <select
                value={metric}
                onChange={(e) => setMetric(e.target.value as any)}
                className="input w-auto"
              >
                {METRICS.map(m => (
                  <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-3">
              <label className="text-body-sm text-textMuted">Date Range:</label>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={dateRange.start}
                  onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                  className="input w-auto"
                  max={new Date().toISOString().split('T')[0]}
                />
                <span className="text-textMuted">to</span>
                <input
                  type="date"
                  value={dateRange.end}
                  onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                  className="input w-auto"
                  max={new Date().toISOString().split('T')[0]}
                />
              </div>
            </div>
            <div className="flex-1" />
            <Button variant="ghost" size="sm" onClick={fetchData} disabled={loading} leftIcon={<RefreshCw className="w-4 h-4" />}>
              Apply
            </Button>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((stat, index) => (
            <StatCard key={index} {...stat} />
          ))}
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Trends Chart */}
          <div className="card p-6">
            <h2 className="font-heading font-semibold text-heading-md mb-4">
              {metric.charAt(0).toUpperCase() + metric.slice(1)} Trend ({granularity})
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={trendsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8e8e0" />
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 11, fill: '#6b6b63' }}
                    axisLine={{ stroke: '#e8e8e0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#6b6b63' }}
                    axisLine={{ stroke: '#e8e8e0' }}
                    tickLine={false}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#245C48"
                    fill="#245C48"
                    fillOpacity={0.1}
                    strokeWidth={2}
                    name={metric.charAt(0).toUpperCase() + metric.slice(1)}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#245C48"
                    strokeWidth={2}
                    dot={{ r: 4, strokeWidth: 2, fill: '#fff', stroke: '#245C48' }}
                    activeDot={{ r: 6, strokeWidth: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Category Distribution */}
          <div className="card p-6">
            <h2 className="font-heading font-semibold text-heading-md mb-4">Category Distribution</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="count"
                    nameKey="category"
                    label={({ category, count, percent }: any) => (
                      percent > 0.05 && (
                        <span className="text-body-sm font-medium">{category.replace(/_/g, ' ')}: {(percent * 100).toFixed(1)}%</span>
                      )
                    )}
                    labelLine={false}
                  >
                    {categoryData.map((_, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={<CustomTooltip />}
                    formatter={(value: number) => [value.toLocaleString(), 'Incidents']}
                  />
                  <Legend
                    layout="vertical"
                    align="right"
                    verticalAlign="middle"
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ paddingRight: 20 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Severity Distribution */}
          <div className="card p-6">
            <h2 className="font-heading font-semibold text-heading-md mb-4">Severity Distribution</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={severityData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8e8e0" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#6b6b63' }} axisLine={{ stroke: '#e8e8e0' }} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="severity"
                    tick={{ fontSize: 11, fill: '#6b6b63' }}
                    axisLine={{ stroke: '#e8e8e0' }}
                    tickLine={false}
                    width={100}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                    {severityData.map((_, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Source Distribution */}
          <div className="card p-6">
            <h2 className="font-heading font-semibold text-heading-md mb-4">Source Distribution</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sourceData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="count"
                    nameKey="source_type"
                    label={({ source_type, count, percent }: any) => (
                      percent > 0.05 && (
                        <span className="text-body-sm font-medium">{source_type.replace(/_/g, ' ')}: {(percent * 100).toFixed(1)}%</span>
                      )
                    )}
                    labelLine={false}
                  >
                    {sourceData.map((_, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={<CustomTooltip />}
                    formatter={(value: number) => [value.toLocaleString(), 'Reports']}
                  />
                  <Legend
                    layout="vertical"
                    align="right"
                    verticalAlign="middle"
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ paddingRight: 20 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Top Zones */}
        <div className="card">
          <div className="p-6 border-b border-border">
            <h2 className="font-heading font-semibold text-heading-md">Top Risk Zones</h2>
          </div>
          <div className="p-6">
            {topZonesData.length === 0 ? (
              <div className="text-center py-8">
                <BarChart3 className="w-12 h-12 text-textMuted mx-auto mb-4" />
                <p className="text-textMuted">No zone data available</p>
              </div>
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Zone</th>
                      <th>Incidents</th>
                      <th>Detections</th>
                      <th>Avg Risk Score</th>
                      <th>Critical Count</th>
                      <th>Trend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topZonesData.map((zone: any, index: number) => (
                      <tr key={zone.zone_id}>
                        <td className="font-mono font-medium text-forestGreen">#{index + 1}</td>
                        <td>
                          <div>
                            <p className="font-medium text-text">{zone.zone_name}</p>
                            <p className="text-body-sm text-textMuted">{zone.zone_id}</p>
                          </div>
                        </td>
                        <td className="font-medium">{zone.incident_count?.toLocaleString() ?? 0}</td>
                        <td>{zone.detection_count?.toLocaleString() ?? 0}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 progress-bar">
                              <div
                                className="progress-bar-fill bg-forestGreen"
                                style={{ width: `${((zone.avg_risk_score ?? 0) * 100)}%` }}
                              />
                            </div>
                            <span className="font-mono text-body-sm">{(zone.avg_risk_score ?? 0).toFixed(2)}</span>
                          </div>
                        </td>
                        <td>
                          <span className="badge badge-danger">{zone.critical_count ?? 0}</span>
                        </td>
                        <td>
                          <span className={cn('badge', zone.trend > 0 ? 'badge-danger' : zone.trend < 0 ? 'badge-success' : 'badge-neutral')}>
                            {zone.trend > 0 ? '+' : ''}{zone.trend?.toFixed(1) ?? '0'}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}