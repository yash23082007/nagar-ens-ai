'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { Bell, Search, User, Menu, Sun, Moon, Settings, LogOut } from 'lucide-react';

interface HeaderProps {
  onMenuClick: () => void;
  title?: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
}

export function Header({ onMenuClick, title, breadcrumbs }: HeaderProps) {
  return (
    <header
      className={cn(
        'fixed top-0 right-0 z-sticky h-16 bg-surface/80 backdrop-blur-md border-b border-border flex items-center justify-between px-4 sm:px-6',
        'transition-all duration-normal ease-out-expo'
      )}
      role="banner"
    >
      <div className="flex items-center gap-4">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg text-textMuted hover:bg-background hover:text-text transition-colors duration-fast"
          aria-label="Open navigation menu"
        >
          <Menu className="w-6 h-6" aria-hidden="true" />
        </button>

        {breadcrumbs && breadcrumbs.length > 0 && !title && (
          <nav className="hidden md:flex items-center gap-2 text-caption" aria-label="Breadcrumb">
            {breadcrumbs.map((crumb, index) => (
              <React.Fragment key={crumb.label}>
                {index > 0 && <span className="text-textMuted">/</span>}
                {crumb.href ? (
                  <a
                    href={crumb.href}
                    className="text-textMuted hover:text-text transition-colors duration-fast"
                  >
                    {crumb.label}
                  </a>
                ) : (
                  <span className="text-text font-medium">{crumb.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}

        {title && (
          <h1 className="hidden lg:block font-heading font-semibold text-heading-md text-text">
            {title}
          </h1>
        )}
      </div>

      <div className="flex items-center gap-2">
        {/* Search */}
        <div className="hidden md:block relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-textMuted" aria-hidden="true" />
          <input
            type="search"
            placeholder="Search incidents, zones, models..."
            className="w-64 pl-10 pr-4 py-2 bg-background border border-border rounded-lg text-body-sm text-text placeholder-textMuted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forestGreen focus-visible:border-transparent transition-all duration-fast"
            aria-label="Global search"
          />
        </div>

        {/* Notifications */}
        <button className="p-2 rounded-lg text-textMuted hover:bg-background hover:text-text transition-colors duration-fast relative" aria-label="Notifications">
          <Bell className="w-5 h-5" aria-hidden="true" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-danger rounded-full" aria-label="3 unread notifications" />
        </button>

        {/* Theme Toggle */}
        <button className="p-2 rounded-lg text-textMuted hover:bg-background hover:text-text transition-colors duration-fast" aria-label="Toggle theme">
          <Sun className="w-5 h-5 dark:hidden" aria-hidden="true" />
          <Moon className="w-5 h-5 hidden dark:block" aria-hidden="true" />
        </button>

        {/* User Menu */}
        <div className="relative">
          <button className="flex items-center gap-2 p-1.5 rounded-lg text-textMuted hover:bg-background hover:text-text transition-colors duration-fast" aria-label="User menu" aria-expanded="false" aria-haspopup="true">
            <div className="w-8 h-8 rounded-full bg-forestGreenLight flex items-center justify-center">
              <User className="w-5 h-5 text-forestGreen" aria-hidden="true" />
            </div>
            <span className="hidden md:block text-body-sm font-medium text-text">Admin</span>
          </button>
        </div>
      </div>
    </header>
  );
}