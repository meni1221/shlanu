import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  /** Action buttons shown opposite the title, e.g. "new task". */
  children?: ReactNode;
}

/**
 * The header every app screen starts with: a title, an optional line under
 * it, and the screen's actions. One component so the spacing and typography
 * cannot drift from screen to screen.
 */
const PageHeader = ({ title, subtitle, children }: PageHeaderProps) => {
  return (
    <div className="page-header">
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="text-sm text-ink-secondary">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
};

export default PageHeader;
