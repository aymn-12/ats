import React from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, action }) => (
  <div className="mb-5 flex flex-col gap-4 sm:mb-6 sm:flex-row sm:items-center sm:justify-between print:hidden">
    <div className="min-w-0">
      <h1 className="text-fluid-title break-anywhere font-bold tracking-tight text-ink">
        {title}
      </h1>
      {subtitle && (
        <p className="text-fluid-subtitle mt-1 break-anywhere text-ink-muted">{subtitle}</p>
      )}
    </div>
    {action && (
      <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
        {action}
      </div>
    )}
  </div>
);
