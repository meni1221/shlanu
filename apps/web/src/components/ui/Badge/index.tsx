import clsx from 'clsx';

interface BadgeProps {
  variant?: 'success' | 'warning' | 'error' | 'neutral';
  children: React.ReactNode;
  className?: string;
}

const Badge = ({ variant = 'neutral', children, className }: BadgeProps) => {
  const variantClasses = {
    success: 'bg-success-light text-success',
    warning: 'bg-warning-light text-warning',
    error: 'bg-error-light text-error',
    neutral: 'bg-cream text-ink-secondary',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-4 px-2 py-0.5 text-xs font-medium',
        variantClasses[variant],
        className,
      )}
    >
      {children}
    </span>
  );
};

export default Badge;
