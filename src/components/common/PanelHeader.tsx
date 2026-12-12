import React from 'react';

interface PanelTitleProps {
  icon: React.ReactNode;
  title: string;
  /** One line under the title: counts, scope. */
  subtitle?: React.ReactNode;
  /** Small count chip beside the title. */
  count?: number;
  className?: string;
}

/**
 * The title block every module panel shares: icon tile, title, count chip and
 * one line of context. Panels whose header also holds view controls put this
 * on the left of their own row; simple panels use `PanelHeader`.
 */
export const PanelTitle: React.FC<PanelTitleProps> = ({ icon, title, subtitle, count, className = '' }) => (
  <div className={`studio-panel-title flex items-center gap-3 min-w-0 ${className}`}>
    <div className="studio-icon-tile [&_svg]:size-[18px]">{icon}</div>
    <div className="min-w-0">
      <h2 className="text-base font-semibold tracking-tight text-ink flex items-center gap-2">
        {title}
        {count !== undefined && (
          <span className="px-2 py-0.5 rounded-md text-xs tabular-nums bg-accent-soft text-accent-ink">{count}</span>
        )}
      </h2>
      {subtitle && <p className="text-xs leading-relaxed text-ink-muted wrap-anywhere">{subtitle}</p>}
    </div>
  </div>
);

interface PanelHeaderProps extends PanelTitleProps {
  /** Buttons on the right: export, add, view toggles. */
  actions?: React.ReactNode;
}

/** Title on the left, actions on the right, a rule underneath. */
export const PanelHeader: React.FC<PanelHeaderProps> = ({ actions, className = '', ...title }) => (
  <div className={`flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line ${className}`}>
    <PanelTitle {...title} />
    {actions && <div className="flex items-center gap-1.5 flex-wrap justify-end">{actions}</div>}
  </div>
);
