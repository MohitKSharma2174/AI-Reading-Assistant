'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import UrlInputBar from './UrlInputBar';
import NetworkStatus from './NetworkStatus';
import AarcLogo from './AarcLogo';

interface NavbarProps {
  onIngestSuccess?: () => void;
}

export default function Navbar({ onIngestSuccess }: NavbarProps) {
  const pathname = usePathname();
  const logoHref = pathname === '/' || pathname === '/login' ? '/' : '/dashboard';

  return (
    <nav className="w-full bg-background/70 backdrop-blur-xl border-b border-border sticky top-0 z-40 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-between py-4 md:h-16 gap-4">
          {/* Logo Brand */}
          <Link href={logoHref} className="flex items-center shrink-0">
            <AarcLogo showWordmark subtitle="Editorial" size="sm" />
          </Link>

          {/* Ingestion Search Bar */}
          <div className="w-full md:max-w-md">
            <UrlInputBar onIngestSuccess={onIngestSuccess} />
          </div>

          {/* Network Status Badge */}
          <div className="flex items-center shrink-0">
            <NetworkStatus />
          </div>
        </div>
      </div>
    </nav>
  );
}
