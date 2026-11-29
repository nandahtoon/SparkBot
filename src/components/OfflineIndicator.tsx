import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBadge({isOnline, compact = false}: {isOnline: boolean; compact?: boolean}) {
  if (isOnline) return null;

  // Inline status only. Never float above the coding or movement controls.
  return (
    <span
      data-testid="offline-indicator"
      role="status"
      aria-live="polite"
      title="Device is offline"
      className="inline-flex shrink-0 items-center gap-1 text-amber-300"
    >
      <WifiOff aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      <span className={compact ? 'sr-only' : 'text-xs font-semibold'}>Offline</span>
    </span>
  );
}

export function OfflineIndicator({compact = false}: {compact?: boolean}) {
  return <OfflineBadge isOnline={useOnlineStatus()} compact={compact} />;
}
