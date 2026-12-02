import { AlertTriangle } from 'lucide-react';
import EmptyState from './EmptyState';

export default function ErrorState({ message, onRetry }) {
  return (
    <EmptyState
      icon={AlertTriangle}
      title="Something went wrong"
      message={message}
      action={
        onRetry && (
          <button className="btn-secondary mt-2" onClick={onRetry}>
            Try again
          </button>
        )
      }
    />
  );
}
