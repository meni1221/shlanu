import { t } from '../../../lib/i18n';
interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const LoadingSpinner = ({ size = 'md', className = '' }: LoadingSpinnerProps) => {
  const sizeClasses = {
    sm: 'h-4 w-4 border-2',
    md: 'h-8 w-8 border-3',
    lg: 'h-12 w-12 border-4',
  };

  return (
    <div
      className={`animate-spin rounded-full border-forest-text border-t-transparent ${sizeClasses[size]} ${className}`}
      role="status"
      aria-label={t('טוען')}
    />
  );
};

export default LoadingSpinner;
