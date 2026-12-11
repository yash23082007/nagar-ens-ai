'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { api } from '@/services/api';
import { StatCard } from '@/components/ui/StatCard';
import { Button } from '@/components/ui/Button';
import { cn, formatDate } from '@/lib/utils';
import {
  FileText,
  Loader2,
  RefreshCw,
  Download,
  Calendar,
  ChevronLeft,
  ChevronRight,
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
} from 'lucide-react';

const REPORT_TYPES = ['analytics', 'incidents', 'detections', 'predictions', 'risk', 'custom'] as const;
const REPORT_FORMATS = ['pdf', 'csv', 'geojson'] as const;
const REPORT_STATUSES = ['pending', 'generating', 'completed', 'failed'] as const;

export default function ReportsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, page_size: 10, total: 0, total_pages: 1 });
  const [filters, setFilters] = useState({
    type: '',
    status: '',
    start_date: '',
    end_date: '',
    search: '',
  });
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generateForm, setGenerateForm] = useState({
    title: '',
    type: 'analytics' as any,
    format: 'pdf' as any,
    filters: {} as any,
    include_charts: true,
    include_raw_data: false,
  });

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        page: pagination.page,
        page_size: pagination.page_size,
        ...(filters.type && { type: filters.type }),
        ...(filters.status && { status: filters.status }),
        ...(filters.start_date && { start_date: filters.start_date }),
        ...(filters.end_date && { end_date: filters.end_date }),
        ...(filters.search && { search: filters.search }),
      };
      const res = await api.getReports(params);
      setReports(res.data || []);
      if (res.pagination) {
        setPagination(prev => ({ ...prev, ...res.pagination }));
      }
    } catch (err) {
      setError('Failed to load reports. Please ensure the backend is running.');
      console.error('Fetch reports error:', err);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.page_size, filters]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleGenerateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setGenerating(true);
      const blob = await api.generateReport({
        ...generateForm,
        filters: {
          ...generateForm.filters,
          ...(filters.start_date && { start_date: filters.start_date }),
          ...(filters.end_date && { end_date: filters.end_date }),
        },
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${generateForm.title}-${new Date().toISOString().split('T')[0]}.${generateForm.format}`;
      a.click();
      window.URL.revokeObjectURL(url);
      setShowGenerateModal(false);
      setGenerateForm({
        title: '',
        type: 'analytics',
        format: 'pdf',
        filters: {},
        include_charts: true,
        include_raw_data: false,
      });
      fetchReports();
    } catch (err) {
      console.error('Generate report error:', err);
      alert('Failed to generate report. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadReport = async (report: any) => {
    try {
      const blob = await api.downloadReport(report.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report.title}.${report.format}`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Download report error:', err);
      alert('Failed to download report.');
    }
  };

  const handleDeleteReport = async (id: string) => {
    if (!confirm('Are you sure you want to delete this report?')) return;
    try {
      await api.deleteReport(id);
      fetchReports();
    } catch (err) {
      console.error('Delete report error:', err);
      alert('Failed to delete report.');
    }
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      pending: 'badge-neutral',
      generating: 'badge-info',
      completed: 'badge-success',
      failed: 'badge-danger',
    };
    const icons: Record<string, React.ReactNode> = {
      pending: <Clock className="w-3 h-3" />,
      generating: <Loader2 className="w-3 h-3 animate-spin" />,
      completed: <CheckCircle className="w-3 h-3" />,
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
      analytics: 'badge-forestGreen',
      incidents: 'badge-warning',
      detections: 'badge-info',
      predictions: 'badge-purple',
      risk: 'badge-danger',
      custom: 'badge-neutral',
    };
    return <span className={cn('badge', colors[type])}>{type.charAt(0).toUpperCase() + type.slice(1)}</span>;
  };

  if (loading && reports.length === 0) {
    return (
      <MainLayout title="Reports Center" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'Reports Center' }]}>
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-heading font-bold text-display-md text-text">Reports Center</h1>
              <p className="text-body text-textMuted mt-1">Generate, manage, and export reports</p>
            </div>
          </div>
          <div className="card p-8 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-forestGreen mx-auto mb-4" />
            <p className="text-textMuted">Loading reports...</p>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Reports Center" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'Reports Center' }]}>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-heading font-bold text-display-md text-text">Reports Center</h1>
            <p className="text-body text-textMuted mt-1">Generate, manage, and export reports</p>
          </div>
          <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => setShowGenerateModal(true)}>
            Generate Report
          </Button>
        </div>

        {/* Filters */}
        <div className="card p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 flex items-center gap-2">
              <Search className="w-4 h-4 text-textMuted" />
              <input
                type="text"
                placeholder="Search reports..."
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
                {REPORT_TYPES.map(t => (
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
                {REPORT_STATUSES.map(s => (
                  <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-body-sm text-textMuted">From:</label>
              <input
                type="date"
                value={filters.start_date}
                onChange={(e) => setFilters(prev => ({ ...prev, start_date: e.target.value, page: 1 }))}
                className="input w-auto"
                max={new Date().toISOString().split('T')[0]}
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-body-sm text-textMuted">To:</label>
              <input
                type="date"
                value={filters.end_date}
                onChange={(e) => setFilters(prev => ({ ...prev, end_date: e.target.value, page: 1 }))}
                className="input w-auto"
                max={new Date().toISOString().split('T')[0]}
              />
            </div>
            <Button variant="ghost" size="sm" onClick={fetchReports} disabled={loading} leftIcon={<RefreshCw className="w-4 h-4" />}>
              Refresh
            </Button>
          </div>
        </div>

        {/* Reports Table */}
        <div className="card">
          <div className="p-6 border-b border-border">
            <h2 className="font-heading font-semibold text-heading-md">Reports</h2>
          </div>
          {reports.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="w-16 h-16 text-textMuted mx-auto mb-4" />
              <h3 className="font-heading font-medium text-heading-sm text-text mb-2">No reports found</h3>
              <p className="text-body text-textMuted mb-6">Get started by generating your first report</p>
              <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => setShowGenerateModal(true)}>
                Generate Report
              </Button>
            </div>
          ) : (
            <>
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Type</th>
                      <th>Format</th>
                      <th>Status</th>
                      <th>Created</th>
                      <th>Size</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reports.map((report: any) => (
                      <tr key={report.id}>
                        <td>
                          <div>
                            <p className="font-medium text-text">{report.title}</p>
                            {report.description && (
                              <p className="text-body-sm text-textMuted truncate max-w-xs">{report.description}</p>
                            )}
                          </div>
                        </td>
                        <td>{getTypeBadge(report.type)}</td>
                        <td>
                          <span className="badge badge-neutral font-mono text-body-xs">{report.format.toUpperCase()}</span>
                        </td>
                        <td>{getStatusBadge(report.status)}</td>
                        <td className="font-mono text-body-sm">{formatDate(report.created_at)}</td>
                        <td className="font-mono text-body-sm">{report.file_size ? `${(report.file_size / 1024).toFixed(1)} KB` : '—'}</td>
                        <td className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {report.status === 'completed' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<Download className="w-3 h-3" />}
                                onClick={() => handleDownloadReport(report)}
                              >
                                Download
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              leftIcon={<Eye className="w-3 h-3" />}
                              onClick={() => window.open(`/api/reports/${report.id}/view`, '_blank')}
                              disabled={report.status !== 'completed'}
                            >
                              View
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-danger hover:text-danger hover:bg-dangerLight"
                              leftIcon={<Trash2 className="w-3 h-3" />}
                              onClick={() => handleDeleteReport(report.id)}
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
                    {pagination.total} reports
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

        {/* Generate Report Modal */}
        {showGenerateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fade-in">
            <div className="bg-surface rounded-xl shadow-elevation-3 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-border flex items-center justify-between">
                <h2 className="font-heading font-semibold text-heading-lg">Generate New Report</h2>
                <Button variant="ghost" size="sm" onClick={() => setShowGenerateModal(false)}>
                  <XCircle className="w-5 h-5" />
                </Button>
              </div>
              <form onSubmit={handleGenerateReport} className="p-6 space-y-6">
                <div>
                  <label className="label">Report Title *</label>
                  <input
                    type="text"
                    value={generateForm.title}
                    onChange={(e) => setGenerateForm(prev => ({ ...prev, title: e.target.value }))}
                    className="input"
                    placeholder="e.g., Monthly Incident Analytics Report"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">Report Type *</label>
                    <select
                      value={generateForm.type}
                      onChange={(e) => setGenerateForm(prev => ({ ...prev, type: e.target.value as any }))}
                      className="input"
                    >
                      {REPORT_TYPES.map(t => (
                        <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Format *</label>
                    <select
                      value={generateForm.format}
                      onChange={(e) => setGenerateForm(prev => ({ ...prev, format: e.target.value as any }))}
                      className="input"
                    >
                      {REPORT_FORMATS.map(f => (
                        <option key={f} value={f}>{f.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="label">Date Range</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="label">Start Date</label>
                      <input
                        type="date"
                        value={generateForm.filters.start_date || ''}
                        onChange={(e) => setGenerateForm(prev => ({
                          ...prev,
                          filters: { ...prev.filters, start_date: e.target.value }
                        }))}
                        className="input"
                        max={new Date().toISOString().split('T')[0]}
                      />
                    </div>
                    <div>
                      <label className="label">End Date</label>
                      <input
                        type="date"
                        value={generateForm.filters.end_date || ''}
                        onChange={(e) => setGenerateForm(prev => ({
                          ...prev,
                          filters: { ...prev.filters, end_date: e.target.value }
                        }))}
                        className="input"
                        max={new Date().toISOString().split('T')[0]}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="label">Categories (optional)</label>
                  <input
                    type="text"
                    value={generateForm.filters.categories || ''}
                    onChange={(e) => setGenerateForm(prev => ({
                      ...prev,
                      filters: { ...prev.filters, categories: e.target.value }
                    }))}
                    className="input"
                    placeholder="comma-separated: pothole,streetlight,graffiti"
                  />
                  <p className="text-body-sm text-textMuted mt-1">Leave empty for all categories</p>
                </div>

                <div>
                  <label className="label">Zones (optional)</label>
                  <input
                    type="text"
                    value={generateForm.filters.zones || ''}
                    onChange={(e) => setGenerateForm(prev => ({
                      ...prev,
                      filters: { ...prev.filters, zones: e.target.value }
                    }))}
                    className="input"
                    placeholder="comma-separated: zone_001,zone_002"
                  />
                  <p className="text-body-sm text-textMuted mt-1">Leave empty for all zones</p>
                </div>

                <div>
                  <label className="label">Severities (optional)</label>
                  <input
                    type="text"
                    value={generateForm.filters.severities || ''}
                    onChange={(e) => setGenerateForm(prev => ({
                      ...prev,
                      filters: { ...prev.filters, severities: e.target.value }
                    }))}
                    className="input"
                    placeholder="comma-separated: critical,high,medium,low"
                  />
                  <p className="text-body-sm text-textMuted mt-1">Leave empty for all severities</p>
                </div>

                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={generateForm.include_charts}
                      onChange={(e) => setGenerateForm(prev => ({ ...prev, include_charts: e.target.checked }))}
                      className="checkbox"
                    />
                    <span className="text-body">Include charts and visualizations</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={generateForm.include_raw_data}
                      onChange={(e) => setGenerateForm(prev => ({ ...prev, include_raw_data: e.target.checked }))}
                      className="checkbox"
                    />
                    <span className="text-body">Include raw data tables</span>
                  </label>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-border">
                  <Button type="button" variant="secondary" onClick={() => setShowGenerateModal(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={generating || !generateForm.title} leftIcon={generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}>
                    {generating ? 'Generating...' : 'Generate Report'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}