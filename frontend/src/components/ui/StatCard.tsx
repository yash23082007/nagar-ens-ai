'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon?: React.ReactNode;
  iconColor?: string;
  trend?: 'up' | 'down' | 'neutral';
  loading?: boolean;
  className?: string;
}

export function StatCard({
  title,
  value,
  change,
  changeLabel,
  icon,
  iconColor = 'text-forestGreen',
  trend = 'neutral',
  loading = false,
  className,
}: StatCardProps) {
  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus;
  const trendColor = trend === 'up' ? 'text-accentLime' : trend === 'down' ? 'text-danger' : 'text-textMuted';

  if (loading) {
    return (
      <div className={cn('card p-6 animate-pulse', className)}>
        <div className="h-4 w-1/4 bg-border rounded mb-4" />
        <div className="h-8 w-1/2 bg-border rounded mb-2" />
        <div className="h-3 w-1/3 bg-border rounded" />
      </div>
    );
  }

  return (
    <div className={cn('card card-hover p-6', className)}>
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-caption text-textMuted font-medium mb-1">{title}</p>
          <p className="font-heading font-bold text-display-md text-text truncate">{value}</p>
          {change !== undefined && (
            <div className="flex items-center gap-1 mt-2">
              <TrendIcon className={cn('w-3 h-3', trendColor)} aria-hidden="true" />
              <span className={cn('text-body-sm font-medium', trendColor)}>
                {change >= 0 ? '+' : ''}{change.toFixed(1)}%
              </span>
              {changeLabel && (
                <span className="text-body-sm text-textMuted">{changeLabel}</span>
              )}
            </div>
          )}
        </div>
        {icon && (
          <div className={cn('p-3 rounded-xl', iconColor)}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}