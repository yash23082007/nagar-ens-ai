'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { api, Incident, PaginatedResponse } from '@/services/api';
import { formatRelativeTime, getSeverityColor, getCategoryColor, getSeverityLabel, getCategoryLabel, cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import {
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Edit,
  Trash2,
  MapPin,
  AlertTriangle,
  Loader2,
  MoreVertical,
  X,
} from 'lucide-react';

const CATEGORIES = [
  'pothole', 'streetlight', 'garbage', 'drainage', 'road_damage',
  'sidewalk', 'traffic_sign', 'vegetation', 'water_logging', 'other'
];

const SEVERITIES = ['critical', 'high', 'medium', 'low'];
const SOURCE_TYPES = ['citizen_report', 'camera_feed', 'drone_survey', 'mobile_app', 'iot_sensor'];
const STATUSES = ['open', 'acknowledged', 'in_progress', 'resolved', 'closed'];

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({ page: 1, page_size: 20, total: 0, total_pages: 0 });
  const [filters, setFilters] = useState({
    search: '',
    category: '',
    severity: '',
    source_type: '',
    status: '',
  });
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'created_at', direction: 'desc' });
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [selectedIncidents, setSelectedIncidents] = useState<string[]>([]);

  const fetchIncidents = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        page: pagination.page,
        page_size: pagination.page_size,
        ...(filters.category && { category: filters.category }),
        ...(filters.severity && { severity: filters.severity }),
        ...(filters.source_type && { source_type: filters.source_type }),
        ...(filters.status && { status: filters.status }),
        ...(filters.search && { search: filters.search }),
      };
      const res = await api.getIncidents(params);
      setIncidents(res.items);
      setPagination(prev => ({ ...prev, total: res.total, total_pages: res.total_pages }));
    } catch (err) {
      setError('Failed to load incidents. Please ensure the backend is running.');
      console.error('Fetch incidents error:', err);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.page_size, filters]);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handleSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const handlePageChange = (page: number) => {
    setPagination(prev => ({ ...prev, page }));
  };

  const toggleSelect = (id: string) => {
    setSelectedIncidents(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIncidents.length === incidents.length) {
      setSelectedIncidents([]);
    } else {
      setSelectedIncidents(incidents.map(i => i.id));
    }
  };

  const handleExport = async () => {
    try {
      const blob = await api.generateReport({
        title: 'Incidents Export',
        type: 'incidents',
        format: 'csv',
        filters,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `incidents-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
    }
  };

  if (loading && incidents.length === 0) {
    return (
      <MainLayout title="Incident Explorer" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'Incident Explorer' }]}>
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-heading font-bold text-display-md text-text">Incident Explorer</h1>
              <p className="text-body text-textMuted mt-1">Browse, filter, and manage reported infrastructure incidents</p>
            </div>
          </div>
          <div className="card animate-pulse p-6">
            <div className="h-10 w-1/4 bg-border rounded mb-6" />
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="h-16 bg-border rounded" />
              ))}
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Incident Explorer" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'Incident Explorer' }]}>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-heading font-bold text-display-md text-text">Incident Explorer</h1>
            <p className="text-body text-textMuted mt-1">Browse, filter, and manage reported infrastructure incidents</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" leftIcon={<Download className="w-4 h-4" />} onClick={handleExport}>
              Export CSV
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="card p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-textMuted" />
              <input
                type="search"
                placeholder="Search incidents..."
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                className="input pl-10"
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <select
                value={filters.category}
                onChange={(e) => handleFilterChange('category', e.target.value)}
                className="input w-auto min-w-[150px]"
              >
                <option value="">All Categories</option>
                {CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>{cat.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</option>
                ))}
              </select>
              <select
                value={filters.severity}
                onChange={(e) => handleFilterChange('severity', e.target.value)}
                className="input w-auto min-w-[140px]"
              >
                <option value="">All Severities</option>
                {SEVERITIES.map(sev => (
                  <option key={sev} value={sev}>{getSeverityLabel(sev)}</option>
                ))}
              </select>
              <select
                value={filters.source_type}
                onChange={(e) => handleFilterChange('source_type', e.target.value)}
                className="input w-auto min-w-[160px]"
              >
                <option value="">All Sources</option>
                {SOURCE_TYPES.map(src => (
                  <option key={src} value={src}>{src.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</option>
                ))}
              </select>
              <select
                value={filters.status}
                onChange={(e) => handleFilterChange('status', e.target.value)}
                className="input w-auto min-w-[150px]"
              >
                <option value="">All Statuses</option>
                {STATUSES.map(st => (
                  <option key={st} value={st}>{getSeverityLabel(st)}</option>
                ))}
              </select>
              {(filters.category || filters.severity || filters.source_type || filters.status || filters.search) && (
                <Button variant="ghost" size="sm" leftIcon={<X className="w-4 h-4" />} onClick={() => setFilters({ search: '', category: '', severity: '', source_type: '', status: '' })}>
                  Clear
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Results Table */}
        <div className="card">
          <div className="table-container">
            <table className="table" role="grid">
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>
                    <input
                      type="checkbox"
                      checked={selectedIncidents.length === incidents.length && incidents.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded border-border text-forestGreen focus:ring-forestGreen"
                      aria-label="Select all incidents"
                    />
                  </th>
                  <th onClick={() => handleSort('title')} className="cursor-pointer select-none flex items-center gap-1">
                    Title
                    {sortConfig.key === 'title' && (sortConfig.direction === 'asc' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />)}
                  </th>
                  <th onClick={() => handleSort('category')} className="cursor-pointer select-none flex items-center gap-1">
                    Category
                    {sortConfig.key === 'category' && (sortConfig.direction === 'asc' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />)}
                  </th>
                  <th onClick={() => handleSort('severity')} className="cursor-pointer select-none flex items-center gap-1">
                    Severity
                    {sortConfig.key === 'severity' && (sortConfig.direction === 'asc' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />)}
                  </th>
                  <th onClick={() => handleSort('source_type')} className="cursor-pointer select-none flex items-center gap-1">
                    Source
                    {sortConfig.key === 'source_type' && (sortConfig.direction === 'asc' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />)}
                  </th>
                  <th onClick={() => handleSort('status')} className="cursor-pointer select-none flex items-center gap-1">
                    Status
                    {sortConfig.key === 'status' && (sortConfig.direction === 'asc' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />)}
                  </th>
                  <th onClick={() => handleSort('created_at')} className="cursor-pointer select-none flex items-center gap-1">
                    Reported
                    {sortConfig.key === 'created_at' && (sortConfig.direction === 'asc' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />)}
                  </th>
                  <th style={{ width: '80px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {incidents.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center">
                      <MapPin className="w-12 h-12 text-textMuted mx-auto mb-4" />
                      <h3 className="font-heading text-heading-sm text-text mb-1">No incidents found</h3>
                      <p className="text-textMuted">Try adjusting your filters or create a new incident</p>
                    </td>
                  </tr>
                ) : (
                  incidents.map((incident) => (
                    <tr key={incident.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedIncidents.includes(incident.id)}
                          onChange={() => toggleSelect(incident.id)}
                          className="rounded border-border text-forestGreen focus:ring-forestGreen"
                          aria-label={`Select incident ${incident.title}`}
                        />
                      </td>
                      <td>
                        <div>
                          <p className="font-medium text-body text-text truncate max-w-xs">{incident.title}</p>
                          <p className="text-body-sm text-textMuted truncate max-w-xs">{incident.description}</p>
                        </div>
                      </td>
                      <td>
                        <span className={cn('badge', getCategoryColor(incident.category))}>
                          {getCategoryLabel(incident.category)}
                        </span>
                      </td>
                      <td>
                        <span className={cn('badge', getSeverityColor(incident.severity))}>
                          {getSeverityLabel(incident.severity)}
                        </span>
                      </td>
                      <td>
                        <span className="badge badge-neutral">{incident.source_type.replace(/_/g, ' ')}</span>
                      </td>
                      <td>
                        <span className={cn('badge', incident.status === 'resolved' || incident.status === 'closed' ? 'badge-success' : incident.status === 'in_progress' ? 'badge-info' : incident.status === 'acknowledged' ? 'badge-warning' : 'badge-neutral')}>
                          {getSeverityLabel(incident.status)}
                        </span>
                      </td>
                      <td>
                        <time className="text-body-sm text-textMuted" dateTime={incident.created_at}>
                          {formatRelativeTime(incident.created_at)}
                        </time>
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          <a href={`/incidents/${incident.id}`} className="btn-ghost btn-icon btn-sm" aria-label="View incident">
                            <Eye className="w-4 h-4" />
                          </a>
                          <button className="btn-ghost btn-icon btn-sm" aria-label="Edit incident">
                            <Edit className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.total_pages > 1 && (
            <div className="p-4 border-t border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="text-body-sm text-textMuted">
                Showing {(pagination.page - 1) * pagination.page_size + 1} to {Math.min(pagination.page * pagination.page_size, pagination.total)} of {pagination.total} incidents
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<ChevronLeft className="w-4 h-4" />}
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={pagination.page === 1}
                />
                {Array.from({ length: Math.min(5, pagination.total_pages) }, (_, i) => {
                  let pageNum: number;
                  if (pagination.total_pages <= 5) {
                    pageNum = i + 1;
                  } else if (pagination.page <= 3) {
                    pageNum = i + 1;
                  } else if (pagination.page >= pagination.total_pages - 2) {
                    pageNum = pagination.total_pages - 4 + i;
                  } else {
                    pageNum = pagination.page - 2 + i;
                  }
                  return (
                    <Button
                      key={pageNum}
                      variant={pagination.page === pageNum ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => handlePageChange(pageNum)}
                    >
                      {pageNum}
                    </Button>
                  );
                })}
                <Button
                  variant="ghost"
                  size="sm"
                  rightIcon={<ChevronRight className="w-4 h-4" />}
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={pagination.page === pagination.total_pages}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}