'use client';

import React from 'react';
import PageFlipLoader from './PageFlipLoader';

interface DashboardSkeletonProps {
  count?: number;
}

/**
 * Warm, theme-matched loading state for the /dashboard feed.
 * Uses semantic theme variables (`--bg-card`, `--border-subtle`, `--tag-bg`)
 * instead of cold grey/slate shimmers and mirrors the uniform feed card height.
 */
export default function DashboardSkeleton({ count = 4 }: DashboardSkeletonProps) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading library feed">
      <div className="flex items-center justify-between px-1 py-1">
        <PageFlipLoader size="md" layout="horizontal" text="Loading library..." />
      </div>

      <div className="flex flex-col gap-3">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl p-5 sm:p-6 border flex flex-col gap-3.5 animate-pulse"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {/* Row 1: Badge + Reading Time */}
            <div className="flex items-center justify-between h-6">
              <div className="flex items-center gap-2.5">
                <div
                  className="h-5 w-16 rounded-md"
                  style={{ backgroundColor: 'var(--tag-bg)' }}
                />
                <div
                  className="h-3 w-20 rounded-md"
                  style={{ backgroundColor: 'var(--tag-bg)' }}
                />
              </div>
            </div>

            {/* Row 2: 2-line Title slot */}
            <div className="flex items-start gap-2.5 min-h-[3.1rem] sm:min-h-[3.4rem]">
              <div
                className="w-5 h-5 rounded-md mt-1 shrink-0"
                style={{ backgroundColor: 'var(--tag-bg)' }}
              />
              <div className="flex-1 space-y-2 pt-0.5">
                <div
                  className="h-4 w-11/12 rounded-md"
                  style={{ backgroundColor: 'var(--tag-bg)' }}
                />
                <div
                  className="h-4 w-2/3 rounded-md"
                  style={{ backgroundColor: 'var(--tag-bg)' }}
                />
              </div>
            </div>

            {/* Row 3: 2-line Summary slot */}
            <div className="space-y-2 min-h-[2.5rem] sm:min-h-[2.75rem]">
              <div
                className="h-3 w-full rounded-md"
                style={{ backgroundColor: 'var(--tag-bg)' }}
              />
              <div
                className="h-3 w-4/5 rounded-md"
                style={{ backgroundColor: 'var(--tag-bg)' }}
              />
            </div>

            {/* Row 4: Tag row */}
            <div
              className="flex items-center gap-2 pt-2.5 border-t min-h-[2rem]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div
                className="h-5 w-14 rounded-md"
                style={{ backgroundColor: 'var(--tag-bg)' }}
              />
              <div
                className="h-5 w-18 rounded-md"
                style={{ backgroundColor: 'var(--tag-bg)' }}
              />
              <div
                className="h-5 w-12 rounded-md"
                style={{ backgroundColor: 'var(--tag-bg)' }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
