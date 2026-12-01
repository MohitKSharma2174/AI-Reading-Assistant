'use client';

import React from 'react';

interface ReadingGlassesIconProps {
  className?: string;
  animated?: boolean;
}

/**
 * Reusable minimalist round editorial reading glasses SVG.
 * Uses `currentColor` for the frame so callers control color via theme classes.
 * When `animated` is true, pupils glance left at rest, blink periodically,
 * and center with a friendly blink on parent `.group` hover/focus.
 */
export function ReadingGlassesIcon({
  className = 'w-10 h-10',
  animated = true,
}: ReadingGlassesIconProps) {
  const pupilFill = animated ? 'var(--foreground)' : 'currentColor';

  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Delicate temple tips */}
      <path
        d="M6.2 20.2L3.5 19"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M33.8 20.2L36.5 19"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Round editorial lens frames */}
      <circle
        cx="12.5"
        cy="21"
        r="6"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <circle
        cx="27.5"
        cy="21"
        r="6"
        stroke="currentColor"
        strokeWidth="1.75"
      />

      {/* Delicate nose bridge */}
      <path
        d="M18.5 20.8C19.3 19.5 20.7 19.5 21.5 20.8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Pupils */}
      {animated ? (
        <g className="assistant-pupils-gaze">
          <g className="animate-assistant-blink">
            <circle cx="12.5" cy="21" r="1.45" fill={pupilFill} />
            <circle cx="27.5" cy="21" r="1.45" fill={pupilFill} />
          </g>
        </g>
      ) : (
        <g>
          <circle cx="12.5" cy="21" r="1.45" fill={pupilFill} />
          <circle cx="27.5" cy="21" r="1.45" fill={pupilFill} />
        </g>
      )}
    </svg>
  );
}

interface ReadingAssistantCharacterProps {
  onClick: () => void;
}

/**
 * Minimalist Round-Glasses Reading Assistant floating trigger.
 * Styled strictly with AARC CSS theme variables so it adapts cleanly across
 * Light, Sepia, and Dark themes.
 */
export default function ReadingAssistantCharacter({ onClick }: ReadingAssistantCharacterProps) {
  return (
    <div className="fixed bottom-6 right-6 z-30 flex items-center gap-3 group">
      {/* Hover / Focus Tooltip */}
      <span
        role="tooltip"
        className="pointer-events-none select-none px-3 py-1.5 rounded-full text-xs font-semibold bg-surface text-foreground border border-border shadow-md whitespace-nowrap opacity-0 translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0 group-focus-within:opacity-100 group-focus-within:translate-x-0 transition-all duration-200"
      >
        Ask Reading Assistant
      </span>

      <button
        type="button"
        onClick={onClick}
        aria-label="Ask Reading Assistant"
        title="Ask Reading Assistant"
        className="relative w-[58px] h-[58px] rounded-full bg-surface border border-border shadow-md hover:shadow-lg hover:border-accent/55 active:scale-95 transition-all duration-300 cursor-pointer flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <ReadingGlassesIcon
          animated
          className="w-10 h-10 text-foreground group-hover:text-accent group-focus-within:text-accent transition-colors duration-300"
        />
      </button>
    </div>
  );
}
