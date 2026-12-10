'use client';

import React from 'react';

interface PageFlipLoaderProps {
  text?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  layout?: 'vertical' | 'horizontal';
  className?: string;
  textClassName?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'w-4 h-3.5',
  sm: 'w-5 h-4',
  md: 'w-7 h-5.5',
  lg: 'w-10 h-8',
};

/**
 * Minimalist inline SVG open book with a smooth CSS page-turning animation.
 * Styled with `--accent-brand` (`var(--accent)`) so it adapts seamlessly across
 * Light, Sepia, and Dark themes.
 */
export default function PageFlipLoader({
  text,
  size = 'md',
  layout = 'vertical',
  className = '',
  textClassName = '',
}: PageFlipLoaderProps) {
  const isHorizontal = layout === 'horizontal';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex ${
        isHorizontal ? 'flex-row items-center gap-2.5' : 'flex-col items-center justify-center gap-2.5'
      } ${className}`.trim()}
    >
      <svg
        viewBox="0 0 32 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`${SIZE_CLASSES[size]} text-[var(--accent-brand)] shrink-0`}
      >
        {/* Left page & cover contour */}
        <path
          d="M16 7.5C12.5 5.6 8 5.5 4.5 7V18.2C8 16.8 12.5 16.9 16 18.8"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Right page & cover contour */}
        <path
          d="M16 7.5C19.5 5.6 24 5.5 27.5 7V18.2C24 16.8 19.5 16.9 16 18.8"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Center spine */}
        <path
          d="M16 7.5V19.3"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
        />
        {/* Subtle bottom binding cradle */}
        <path
          d="M3.2 19.3C7.6 18 12 18.3 16 20C20 18.3 24.4 18 28.8 19.3"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeOpacity="0.45"
        />
        {/* Animated flipping page leaf */}
        <path
          d="M16 7.5C19.3 5.7 23.2 5.6 26.2 7V17.8C23.2 16.5 19.3 16.6 16 18.5Z"
          fill="currentColor"
          fillOpacity="0.16"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          className="animate-page-flip"
        />
      </svg>

      {text && (
        <span
          className={`text-xs font-medium tracking-wide text-muted ${
            size === 'lg' ? 'font-bold uppercase tracking-widest text-[11px]' : ''
          } ${textClassName}`.trim()}
        >
          {text}
        </span>
      )}
    </div>
  );
}
