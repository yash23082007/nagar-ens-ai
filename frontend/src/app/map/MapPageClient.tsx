'use client';

// Load Leaflet only in the browser; it accesses window during module initialization.
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { api, GeoJSONFeatureCollection, HeatmapData } from '@/services/api';
import { Button } from '@/components/ui/Button';
import { cn, getSeverityColor, getCategoryColor, getSeverityLabel, getCategoryLabel } from '@/lib/utils';
import {
  MapPin,
  Layers,
  SlidersHorizontal,
  Download,
  RefreshCw,
  AlertTriangle,
  Loader2,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import L, { Map as LeafletMap, Marker, CircleMarker, GeoJSON, LayerGroup, TileLayer } from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import 'leaflet.heat';
import { useState as useReactState } from 'react';

// Fix Leaflet default icon issue
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const CATEGORY_COLORS: Record<string, string> = {
  pothole: '#f59e0b',
  streetlight: '#eab308',
  garbage: '#22c55e',
  drainage: '#3b82f6',
  road_damage: '#ef4444',
  sidewalk: '#a855f7',
  traffic_sign: '#6366f1',
  vegetation: '#10b981',
  water_logging: '#06b6d4',
  other: '#6b7280',
};

const SEVERITY_COLORS: Record<string, string> = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#3b82f6',
  low: '#22c55e',
};

const DEFAULT_CENTER: [number, number] = [28.6139, 77.2090]; // Delhi, India
const DEFAULT_ZOOM = 11;

export default function MapPage() {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef<L.MarkerClusterGroup | null>(null);
  const heatmapRef = useRef<any>(null);
  const geojsonRef = useRef<L.GeoJSON | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'markers' | 'heatmap' | 'clusters'>('clusters');
  const [filters, setFilters] = useState({
    category: '',
    severity: '',
    start_date: '',
    end_date: '',
  });
  const [stats, setStats] = useState<{ total: number; byCategory: Record<string, number>; bySeverity: Record<string, number> } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  const initializeMap = useCallback(() => {
    if (mapInstanceRef.current || !mapRef.current) return;

    const map = L.map(mapRef.current, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
      attributionControl: false,
    });

    // Add OpenStreetMap tile layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    // Add zoom control to top-right
    L.control.zoom({ position: 'topright' }).addTo(map);

    mapInstanceRef.current = map;

    // Initialize marker cluster group
    const markers = L.markerClusterGroup({
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      maxClusterRadius: 50,
      iconCreateFunction: (cluster: any) => {
        const count = cluster.getChildCount();
        let color = '#245C48';
        if (count > 100) color = '#ef4444';
        else if (count > 50) color = '#f97316';
        else if (count > 10) color = '#3b82f6';
        return L.divIcon({
          html: `<div style="background-color: ${color}; border: 3px solid white; border-radius: 50%; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 14px;">${count}</div>`,
          className: 'custom-cluster-icon',
          iconSize: L.point(40, 40),
        });
      },
    });
    markersRef.current = markers;
    map.addLayer(markers);

    // Initialize heatmap layer (hidden by default)
    const heatmap = (L as any).heatLayer([], {
      radius: 25,
      blur: 15,
      maxZoom: 17,
      gradient: {
        0.2: '#245C48',
        0.4: '#B7D96A',
        0.6: '#f97316',
        0.8: '#ef4444',
        1.0: '#7f1d1d',
      },
    });
    heatmapRef.current = heatmap;

    // Fit bounds when data loads
    map.on('layeradd', () => {
      if (markers.getLayers().length > 0) {
        map.fitBounds(markers.getBounds(), { padding: [20, 20], maxZoom: 15 });
      }
    });
  }, []);

  const loadMapData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [geojsonRes, heatmapRes, statsRes] = await Promise.all([
        api.getIncidentsGeoJSON(filters),
        api.getIncidentsHeatmap({ ...filters, radius: 25 }),
        api.getIncidentStats(),
      ]);

      // Update stats
      setStats({
        total: statsRes.total_incidents,
        byCategory: statsRes.by_category || {},
        bySeverity: statsRes.by_severity || {},
      });

      // Clear existing layers
      if (markersRef.current) {
        markersRef.current.clearLayers();
      }
      if (heatmapRef.current) {
        heatmapRef.current.setLatLngs([]);
      }

      // Add GeoJSON markers
      if (geojsonRes.features && geojsonRes.features.length > 0) {
        geojsonRes.features.forEach((feature: any) => {
          const props = feature.properties;
          const coords: [number, number] = [feature.geometry.coordinates[1], feature.geometry.coordinates[0]];
          const category = props.category || 'other';
          const severity = props.severity || 'low';

          const marker = L.circleMarker(coords, {
            radius: 8,
            fillColor: SEVERITY_COLORS[severity] || CATEGORY_COLORS[category],
            color: '#fff',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.8,
          });

          marker.bindPopup(`
            <div style="min-width: 200px;">
              <h3 style="margin: 0 0 8px 0; font-size: 14px; font-weight: 600;">${props.title}</h3>
              <p style="margin: 0 0 8px 0; font-size: 12px; color: #666;">${props.description}</p>
              <div style="display: flex; gap: 4px; flex-wrap: wrap;">
                <span style="background: ${CATEGORY_COLORS[category]}20; color: ${CATEGORY_COLORS[category]}; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 500;">${category.replace(/_/g, ' ')}</span>
                <span style="background: ${SEVERITY_COLORS[severity]}20; color: ${SEVERITY_COLORS[severity]}; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 500;">${severity}</span>
                <span style="background: #e5e7eb; color: #6b7280; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 500;">${props.source_type}</span>
              </div>
              <div style="margin-top: 8px; font-size: 11px; color: #9ca3af;">${new Date(props.created_at).toLocaleDateString()}</div>
            </div>
          `);

          markersRef.current?.addLayer(marker);
        });
      }

      // Add heatmap data
      if (heatmapRes.data && heatmapRes.data.length > 0) {
        const heatData = heatmapRes.data.map((d: any) => [d.lat, d.lng, d.intensity]);
        heatmapRef.current?.setLatLngs(heatData);
      }

      // Show appropriate layer based on view mode
      updateViewMode(viewMode);

    } catch (err) {
      setError('Failed to load map data. Please ensure the backend is running.');
      console.error('Map data error:', err);
    } finally {
      setLoading(false);
    }
  }, [filters, viewMode]);

  const updateViewMode = (mode: 'markers' | 'heatmap' | 'clusters') => {
    if (!mapInstanceRef.current) return;

    const map = mapInstanceRef.current;
    const markers = markersRef.current;
    const heatmap = heatmapRef.current;

    // Remove markers and heatmap if they exist
    if (markers) map.removeLayer(markers);
    if (heatmap) map.removeLayer(heatmap);

    switch (mode) {
      case 'clusters':
        if (markers) map.addLayer(markers);
        break;
      case 'markers':
        // Show individual markers (unclustered) - we'd need to recreate them
        if (markers) map.addLayer(markers);
        break;
      case 'heatmap':
        if (heatmap) map.addLayer(heatmap);
        break;
    }
  };

  useEffect(() => {
    initializeMap();
  }, [initializeMap]);

  useEffect(() => {
    if (mapInstanceRef.current) {
      loadMapData();
    }
  }, [loadMapData]);

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleViewModeChange = (mode: 'markers' | 'heatmap' | 'clusters') => {
    setViewMode(mode);
    updateViewMode(mode);
  };

  const handleFullscreenToggle = () => {
    setFullscreen(prev => !prev);
  };

  const handleRefresh = () => {
    loadMapData();
  };

  const handleExportGeoJSON = async () => {
    try {
      const geojson = await api.getIncidentsGeoJSON(filters);
      const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/geo+json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `incidents-${new Date().toISOString().split('T')[0]}.geojson`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
    }
  };

  if (loading && !stats) {
    return (
      <MainLayout title="City Intelligence Map" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'City Intelligence Map' }]}>
        <div className="h-[calc(100vh-120px)] flex items-center justify-center">
          <div className="text-center">
            <Loader2 className="w-12 h-12 text-forestGreen animate-spin mx-auto mb-4" />
            <p className="text-textMuted">Loading map data...</p>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="City Intelligence Map" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'City Intelligence Map' }]}>
      <div className="h-[calc(100vh-120px)] flex flex-col">
        {/* Map Toolbar */}
        <div className="card flex-shrink-0 p-4">
          <div className="flex flex-col lg:flex-row lg:items-center gap-4">
            <div className="flex items-center gap-4 flex-wrap">
              <h2 className="font-heading font-semibold text-heading-md">City Intelligence Map</h2>
              <div className="flex items-center gap-2 border-l border-border pl-4">
                <span className="text-body-sm text-textMuted">{stats?.total || 0} incidents</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* View Mode Toggle */}
              <div className="flex bg-background rounded-lg p-1" role="group" aria-label="Map view mode">
                {(['clusters', 'heatmap', 'markers'] as const).map(mode => (
                  <button
                    key={mode}
                    onClick={() => handleViewModeChange(mode)}
                    className={cn(
                      'px-3 py-1.5 rounded-md text-body-sm font-medium transition-all duration-fast',
                      viewMode === mode
                        ? 'bg-forestGreen text-white shadow-elevation-1'
                        : 'text-textMuted hover:text-text hover:bg-border/50'
                    )}
                    aria-pressed={viewMode === mode}
                  >
                    {mode.charAt(0).toUpperCase() + mode.slice(1)}
                  </button>
                ))}
              </div>

              {/* Filters */}
              <div className="flex items-center gap-2">
                <select
                  value={filters.category}
                  onChange={(e) => handleFilterChange('category', e.target.value)}
                  className="input w-auto min-w-[150px] py-2"
                  aria-label="Filter by category"
                >
                  <option value="">All Categories</option>
                  {Object.keys(CATEGORY_COLORS).map(cat => (
                    <option key={cat} value={cat}>{cat.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</option>
                  ))}
                </select>
                <select
                  value={filters.severity}
                  onChange={(e) => handleFilterChange('severity', e.target.value)}
                  className="input w-auto min-w-[130px] py-2"
                  aria-label="Filter by severity"
                >
                  <option value="">All Severities</option>
                  {Object.keys(SEVERITY_COLORS).map(sev => (
                    <option key={sev} value={sev}>{sev.charAt(0).toUpperCase() + sev.slice(1)}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={handleRefresh} disabled={loading}>
                  Refresh
                </Button>
                <Button variant="ghost" size="sm" leftIcon={<Download className="w-4 h-4" />} onClick={handleExportGeoJSON}>
                  Export GeoJSON
                </Button>
                <Button variant="ghost" size="icon" aria-label={fullscreen ? 'Exit fullscreen map' : 'View fullscreen map'} leftIcon={fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />} onClick={handleFullscreenToggle} />
              </div>
            </div>
          </div>
        </div>

        {/* Map Container */}
        <div className={cn('flex-1 relative', fullscreen && 'fixed inset-0 z-modal-lg')}>
          <div
            ref={mapRef}
            className="w-full h-full map-container"
            role="application"
            aria-label="Interactive map of infrastructure incidents"
          />

          {/* Loading overlay */}
          {loading && (
            <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center z-10">
              <Loader2 className="w-10 h-10 text-forestGreen animate-spin" />
            </div>
          )}

          {/* Error overlay */}
          {error && (
            <div className="absolute inset-0 bg-background/90 flex items-center justify-center z-10 p-8">
              <div className="card p-8 text-center max-w-md">
                <AlertTriangle className="w-12 h-12 text-danger mx-auto mb-4" />
                <h3 className="font-heading text-heading-lg text-text mb-2">Unable to Load Map</h3>
                <p className="text-textMuted mb-4">{error}</p>
                <Button variant="primary" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={handleRefresh}>
                  Retry
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Legend/Stats */}
        {sidebarOpen && !fullscreen && (
          <div className="card fixed bottom-4 right-4 z-dropdown w-80 max-h-64 overflow-hidden animate-slide-up">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <h3 className="font-heading font-semibold text-heading-sm">Map Legend</h3>
              <button
                onClick={() => setSidebarOpen(false)}
                className="p-1 text-textMuted hover:text-text"
                aria-label="Close legend"
              >
                <Maximize2 className="w-5 h-5 rotate-45" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[300px]">
              <div className="space-y-3">
                <div>
                  <h4 className="font-medium text-body-sm text-text mb-2">Severity</h4>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(SEVERITY_COLORS).map(([key, color]) => (
                      <span
                        key={key}
                        className={cn('badge', `bg-${key === 'critical' ? 'danger' : key === 'high' ? 'warning' : key === 'medium' ? 'info' : 'success'}Light text-${key === 'critical' ? 'danger' : key === 'high' ? 'warning' : key === 'medium' ? 'info' : 'forestGreen'}`)}
                      >
                        {key.charAt(0).toUpperCase() + key.slice(1)}
                      </span>
                    ))}
                  </div>
                </div>

                {stats?.byCategory && Object.keys(stats.byCategory).length > 0 && (
                  <div>
                    <h4 className="font-medium text-body-sm text-text mb-2">Categories</h4>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(stats.byCategory).map(([cat, count]) => (
                        <span
                          key={cat}
                          className={cn('badge', getCategoryColor(cat))}
                        >
                          {cat.replace(/_/g, ' ')} ({count})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Fullscreen close button */}
        {fullscreen && (
          <button
            onClick={() => setFullscreen(false)}
            className="fixed top-20 right-4 z-modal p-3 rounded-full bg-surface shadow-elevation-3"
            aria-label="Exit fullscreen"
          >
            <Minimize2 className="w-6 h-6 text-text" />
          </button>
        )}
      </div>
    </MainLayout>
  );
}