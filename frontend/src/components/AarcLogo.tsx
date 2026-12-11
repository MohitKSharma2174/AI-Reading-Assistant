'use client';

import React from 'react';

/**
 * Exact Playfair Display Bold "A" vector path extracted from the AARC Brand Kit.
 * Coordinates live in a 512x512 artboard with the glyph at (113, 138)
 * and the baseline accent dot at (376, 348, r=23).
 */
export const AARC_MONOGRAM_PATH =
  'M125.62 0L205.33 205.33C208.39 213.2 211.78 218.67 215.5 221.73C219.43 224.57 222.93 226.1 225.99 226.32V232.88C219.43 232.44 211.67 232.22 202.7 232.22C193.96 232.01 185.1 231.9 176.14 231.9C166.08 231.9 156.57 232.01 147.6 232.22C138.63 232.22 131.53 232.44 126.28 232.88V226.32C137.43 225.88 144.43 224.02 147.27 220.74C150.33 217.25 149.68 209.92 145.3 198.77L89.54 46.25L95.45 37.72L45.59 167.61C40.78 179.63 37.83 189.47 36.74 197.13C35.86 204.78 36.41 210.69 38.38 214.84C40.56 218.99 43.95 221.95 48.54 223.7C53.35 225.23 59.04 226.1 65.6 226.32V232.88C58.38 232.44 51.5 232.22 44.94 232.22C38.38 232.01 31.71 231.9 24.93 231.9C20.12 231.9 15.53 232.01 11.15 232.22C7 232.22 3.28 232.44 0 232.88V226.32C4.59 225.45 9.29 222.49 14.1 217.46C18.91 212.43 23.62 203.91 28.21 191.88L102.99 0C106.49 0.22 110.21 0.33 114.14 0.33C118.3 0.33 122.13 0.22 125.62 0ZM148.58 138.42V144.98H50.84L54.12 138.42H148.58Z';

interface AarcMonogramSvgProps {
  className?: string;
  dotClassName?: string;
  /** Optional expanded viewBox (tight crop around glyph + dot for small 24x24 slots) */
  tight?: boolean;
}

export function AarcMonogramSvg({
  className = 'w-6 h-6',
  dotClassName = 'aarc-logo-dot',
  tight = false,
}: AarcMonogramSvgProps) {
  return (
    <svg
      viewBox={tight ? '70 96 372 320' : '0 0 512 512'}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <g transform="translate(113, 138)">
        <path d={AARC_MONOGRAM_PATH} fill="currentColor" fillRule="nonzero" />
      </g>
      <circle
        cx="376"
        cy="348"
        r="24"
        fill="var(--accent-brand)"
        className={dotClassName}
      />
    </svg>
  );
}

interface AarcLogoProps {
  showWordmark?: boolean;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const BADGE_SIZE: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-8 h-8 rounded-[10px]',
  md: 'w-9 h-9 rounded-xl',
  lg: 'w-11 h-11 rounded-2xl',
};

const MARK_SIZE: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-5 h-5',
  md: 'w-5.5 h-5.5',
  lg: 'w-6.5 h-6.5',
};

/**
 * Editorial "A." monogram and optional "AARC" wordmark.
 * On hover, the "A" stays grounded while the accent dot performs a springy scale-pop.
 */
export default function AarcLogo({
  showWordmark = true,
  subtitle,
  size = 'md',
  className = '',
}: AarcLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 group select-none ${className}`.trim()}>
      <span
        className={`${BADGE_SIZE[size]} flex items-center justify-center shrink-0 shadow-xs transition-colors duration-200 border`}
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <AarcMonogramSvg className={MARK_SIZE[size]} tight />
      </span>

      {showWordmark && (
        <span className="flex flex-col whitespace-nowrap overflow-hidden">
          <span
            className={`font-serif font-bold tracking-[0.14em] leading-none inline-flex items-baseline ${
              size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-lg' : 'text-base'
            }`}
            style={{ color: 'var(--text-primary)' }}
          >
            AARC
            <span
              aria-hidden="true"
              className="inline-block w-1.5 h-1.5 rounded-full ml-0.5 aarc-logo-dot"
              style={{ backgroundColor: 'var(--accent-brand)' }}
            />
          </span>
          {subtitle && (
            <span className="text-[8.5px] text-muted font-bold uppercase tracking-widest mt-1 leading-none">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
