'use client';

import React, { useSyncExternalStore } from 'react';
import { Wifi, WifiOff } from 'lucide-react';

function subscribeNetwork(callback: () => void): () => void {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

const getNetworkSnapshot = () => navigator.onLine;
const getServerNetworkSnapshot = () => true;

export default function NetworkStatus() {
  const isOnline = useSyncExternalStore(
    subscribeNetwork,
    getNetworkSnapshot,
    getServerNetworkSnapshot
  );

  if (isOnline) {
    return (
      <div className="flex items-center gap-1.5 px-3 py-1 bg-surface border border-border text-[11px] text-body font-semibold rounded-full select-none shadow-sm hover:border-muted transition-colors">
        <Wifi className="w-3.5 h-3.5 text-success-text" />
        <span className="w-1.5 h-1.5 rounded-full bg-success-text animate-pulse"></span>
        <span>Online</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 px-3 py-1 bg-warning-bg border border-warning-border text-[11px] text-warning-text font-semibold rounded-full select-none shadow-sm animate-pulse">
      <WifiOff className="w-3.5 h-3.5 text-warning-text" />
      <span className="w-1.5 h-1.5 rounded-full bg-warning-text"></span>
      <span>Offline Mode</span>
    </div>
  );
}
