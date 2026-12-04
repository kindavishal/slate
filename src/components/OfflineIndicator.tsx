import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-lg border border-[#E6E8EB] bg-[#111315] px-3.5 py-2 text-xs font-medium text-white shadow-lg dark:border-[#2A2F38] dark:bg-[#1B1E24] dark:text-[#F3F4F6]"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#D1D5DB]" aria-hidden="true" />
      <span>Offline mode — local media and drafts remain available.</span>
    </div>
  );
};
