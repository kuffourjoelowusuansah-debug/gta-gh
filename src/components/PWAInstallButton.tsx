import React, { useEffect, useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { canInstall, isInstalled, install } = usePWAInstall();

  if (isInstalled || !canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => {
        void install();
      }}
      className={`btn btn-white ${compact ? 'btn-small' : 'short:min-h-[38px]'}`}
    >
      <Download className="w-3.5 h-3.5" />
      <span>Install the game</span>
    </button>
  );
};

export const OfflineIndicator: React.FC = () => {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[7px] bg-night text-mist text-sm font-semibold">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Playing offline</span>
    </div>
  );
};
