'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Camera,
  MapPin,
  Map,
  TrendingUp,
  BarChart3,
  FileText,
  Cpu,
  Info,
  ChevronLeft,
  ChevronRight,
  Zap,
  Brain,
} from 'lucide-react';

const navigation = [
  { name: 'Overview', href: '/', icon: LayoutDashboard, description: 'System overview & key metrics' },
  { name: 'Detection Studio', href: '/detection', icon: Camera, description: 'Upload images & run AI detection' },
  { name: 'Incident Explorer', href: '/incidents', icon: MapPin, description: 'Browse & manage incidents' },
  { name: 'City Intelligence Map', href: '/map', icon: Map, description: 'Interactive geospatial visualization' },
  { name: 'Risk Prediction', href: '/risk', icon: TrendingUp, description: 'AI-powered risk forecasting' },
  { name: 'Analytics Lab', href: '/analytics', icon: BarChart3, description: 'Deep-dive analytics & trends' },
  { name: 'Reports', href: '/reports', icon: FileText, description: 'Generate & export reports' },
  { name: 'Model Center', href: '/models', icon: Cpu, description: 'Manage ML models & versions' },
  { name: 'About', href: '/about', icon: Info, description: 'Project info & documentation' },
];

interface SidebarProps {
  collapsed: boolean;
  onCollapseChange: (collapsed: boolean) => void;
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ collapsed, onCollapseChange, isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile sidebar overlay */}
      <div
        className={cn(
          'fixed inset-0 z-fixed bg-black/50 lg:hidden transition-opacity duration-fast',
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed left-0 top-0 z-sticky h-screen bg-surface border-r border-border transition-all duration-normal ease-out-expo flex flex-col lg:translate-x-0',
          collapsed ? 'w-20' : 'w-72',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
        role="navigation"
        aria-label="Main navigation"
      >
        {/* Logo Section */}
        <div className={cn('flex items-center justify-between h-16 px-4 border-b border-border', collapsed && 'justify-center')}>
          <Link href="/" className="flex items-center gap-3" aria-label="NagarLens AI Home" onClick={onClose}>
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-forestGreen">
              <Zap className="w-6 h-6 text-white" aria-hidden="true" />
            </div>
            {!collapsed && (
              <span className="font-heading font-bold text-heading-md text-text">
                NagarLens AI
              </span>
            )}
          </Link>
          <button
            onClick={() => onCollapseChange(!collapsed)}
            className={cn(
              'p-2 rounded-lg text-textMuted hover:bg-background hover:text-text transition-colors duration-fast',
              collapsed && 'ml-auto'
            )}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
          >
            {collapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-3" aria-label="Main menu">
          <ul className="space-y-1" role="list">
            {navigation.map((item) => {
              const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
              const Icon = item.icon;
              return (
                <li key={item.name}>
                  <Link
                    href={item.href}
                    className={cn(
                      'flex items-center gap-3 px-3 py-2.5 rounded-lg text-body-sm font-medium transition-all duration-fast ease-out-expo',
                      isActive
                        ? 'bg-forestGreenLight text-forestGreen'
                        : 'text-textMuted hover:bg-background hover:text-text',
                      collapsed && 'justify-center'
                    )}
                    aria-current={isActive ? 'page' : undefined}
                    title={collapsed ? item.name : undefined}
                    onClick={onClose}
                  >
                    <Icon className={cn('w-5 h-5 flex-shrink-0', isActive && 'text-forestGreen')} aria-hidden="true" />
                    {!collapsed && (
                      <span className="truncate">{item.name}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer */}
        <div className={cn('p-4 border-t border-border', collapsed && 'px-3')}>
          {!collapsed && (
            <div className="space-y-2">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-background">
                <Brain className="w-5 h-5 text-accentLime" aria-hidden="true" />
                <div className="flex-1 min-w-0">
                  <p className="text-caption font-medium text-text">AI Status</p>
                  <p className="text-caption text-textMuted">All models operational</p>
                </div>
                <span className="w-2 h-2 rounded-full bg-accentLime" aria-label="AI status: operational" />
              </div>
              <p className="text-caption text-textMuted text-center">
                v1.0.0 • Built with Next.js & FastAPI
              </p>
            </div>
          )}
          {collapsed && (
            <div className="text-center">
              <Brain className="w-5 h-5 text-accentLime mx-auto" aria-hidden="true" />
            </div>
          )}
        </div>
      </aside>
    </>
  );
}