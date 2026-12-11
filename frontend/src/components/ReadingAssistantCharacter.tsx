'use client';

import React from 'react';
import { AarcMonogramSvg } from './AarcLogo';

interface AssistantMonogramIconProps {
  className?: string;
  thinking?: boolean;
}

/**
 * Compact 24x24 flat "A." monogram mark for the open AI panel header.
 * When `thinking` is true, the accent dot breathes calmly.
 */
export function AssistantMonogramIcon({
  className = 'w-6 h-6',
  thinking = false,
}: AssistantMonogramIconProps) {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 ${className}`.trim()}
      style={{ color: 'var(--text-primary)' }}
    >
      <AarcMonogramSvg
        tight
        className="w-full h-full"
        dotClassName={thinking ? 'assistant-dot-thinking' : 'aarc-logo-dot'}
      />
    </span>
  );
}

interface ReadingAssistantCharacterProps {
  onClick: () => void;
  thinking?: boolean;
}

/**
 * Minimal 56x56 soft-squircle "A." monogram floating Reading Assistant trigger.
 * Styled with AARC semantic CSS variables across Light, Sepia, and Dark themes.
 */
export default function ReadingAssistantCharacter({
  onClick,
  thinking = false,
}: ReadingAssistantCharacterProps) {
  return (
    <div className="fixed bottom-6 right-6 z-30 flex items-center gap-3 group">
      {/* Hover / Focus Tooltip */}
      <span
        role="tooltip"
        className="pointer-events-none select-none px-3 py-1.5 rounded-full text-xs font-semibold shadow-md whitespace-nowrap opacity-0 translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0 group-focus-within:opacity-100 group-focus-within:translate-x-0 transition-[opacity,transform] duration-200 border"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {thinking ? 'Thinking...' : 'Ask Reading Assistant'}
      </span>

      <button
        type="button"
        onClick={onClick}
        aria-label="Ask Reading Assistant"
        title="Ask Reading Assistant"
        className="assistant-trigger-btn relative w-14 h-14 rounded-2xl border shadow-md hover:shadow-lg hover:-translate-y-0.5 active:scale-95 transition-[transform,box-shadow,border-color,background-color] duration-200 cursor-pointer flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <AarcMonogramSvg
          tight
          className="w-8 h-8"
          dotClassName={thinking ? 'assistant-dot-thinking' : 'assistant-dot-interactive'}
        />
      </button>
    </div>
  );
}
