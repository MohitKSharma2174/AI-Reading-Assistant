'use client';

import React, { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { Sliders, ChevronDown, ChevronUp } from 'lucide-react';

export interface TypographyConfig {
  font: 'font-sans' | 'font-serif';
  sizeIndex: number;
  sizeClass: string;
  lineHeight: 'compact' | 'comfort' | 'loose';
  lineHeightClass: string;
  tracking: 'default' | 'wide';
  trackingClass: string;
  // Legacy compatibility fields
  size?: string;
  height?: string;
}

export const FONT_SIZE_STEPS = [
  { label: 'Small', class: 'text-sm md:text-base' },
  { label: 'Medium', class: 'text-base md:text-lg' },
  { label: 'Large', class: 'text-lg md:text-xl' },       // Default step
  { label: 'X-Large', class: 'text-xl md:text-2xl' },
  { label: '2X-Large', class: 'text-2xl md:text-3xl' },
] as const;

export const LINE_HEIGHT_MAP: Record<'compact' | 'comfort' | 'loose', string> = {
  compact: 'leading-normal',
  comfort: 'leading-relaxed',
  loose: 'leading-loose',
};

export const TRACKING_MAP: Record<'default' | 'wide', string> = {
  default: 'tracking-normal',
  wide: 'tracking-wide',
};

const TYPO_STORAGE_KEY = 'aarc_reader_typography_v3';

const DEFAULT_CONFIG: TypographyConfig = {
  font: 'font-sans',
  sizeIndex: 2,
  sizeClass: 'text-lg md:text-xl',
  lineHeight: 'loose',
  lineHeightClass: 'leading-loose',
  tracking: 'default',
  trackingClass: 'tracking-normal',
  size: 'text-lg md:text-xl',
  height: '2.0',
};

let cachedRawTypo: string | null = null;
let cachedParsedTypo: TypographyConfig = DEFAULT_CONFIG;
const typoListeners = new Set<() => void>();

function parseTypographyConfig(raw: string | null): TypographyConfig {
  if (!raw) return DEFAULT_CONFIG;
  if (raw === cachedRawTypo) return cachedParsedTypo;
  try {
    const parsed = JSON.parse(raw);
    const validIndex =
      typeof parsed.sizeIndex === 'number' &&
      parsed.sizeIndex >= 0 &&
      parsed.sizeIndex < FONT_SIZE_STEPS.length
        ? parsed.sizeIndex
        : 2;
    const validLineHeight: 'compact' | 'comfort' | 'loose' =
      ['compact', 'comfort', 'loose'].includes(parsed.lineHeight) ? parsed.lineHeight : 'loose';
    const validTracking: 'default' | 'wide' =
      ['default', 'wide'].includes(parsed.tracking) ? parsed.tracking : 'default';
    const validFont: 'font-sans' | 'font-serif' =
      parsed.font === 'font-serif' ? 'font-serif' : 'font-sans';

    cachedRawTypo = raw;
    cachedParsedTypo = {
      font: validFont,
      sizeIndex: validIndex,
      sizeClass: FONT_SIZE_STEPS[validIndex].class,
      lineHeight: validLineHeight,
      lineHeightClass: LINE_HEIGHT_MAP[validLineHeight],
      tracking: validTracking,
      trackingClass: TRACKING_MAP[validTracking],
      size: FONT_SIZE_STEPS[validIndex].class,
      height: validLineHeight === 'compact' ? '1.5' : validLineHeight === 'comfort' ? '1.75' : '2.0',
    };
    return cachedParsedTypo;
  } catch {
    return DEFAULT_CONFIG;
  }
}

function getStoredTypography(): TypographyConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG;
  try {
    return parseTypographyConfig(localStorage.getItem(TYPO_STORAGE_KEY));
  } catch {
    return DEFAULT_CONFIG;
  }
}

function getServerTypographySnapshot(): TypographyConfig {
  return DEFAULT_CONFIG;
}

function subscribeTypography(callback: () => void): () => void {
  typoListeners.add(callback);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === TYPO_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    typoListeners.delete(callback);
    window.removeEventListener('storage', handleStorage);
  };
}

function writeStoredTypography(updated: TypographyConfig): void {
  const serialized = JSON.stringify(updated);
  cachedRawTypo = serialized;
  cachedParsedTypo = updated;
  try {
    localStorage.setItem(TYPO_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage write errors
  }
  typoListeners.forEach((listener) => listener());
}

interface TypographyToolbarProps {
  onChange: (config: TypographyConfig) => void;
}

export default function TypographyToolbar({ onChange }: TypographyToolbarProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Store onChange in ref to prevent stale closures
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const config = useSyncExternalStore(
    subscribeTypography,
    getStoredTypography,
    getServerTypographySnapshot
  );

  // Notify parent when config is loaded or updated
  useEffect(() => {
    onChangeRef.current(config);
  }, [config]);

  const updateConfig = (patch: Partial<TypographyConfig>) => {
    const updated: TypographyConfig = { ...config, ...patch };
    writeStoredTypography(updated);
    onChangeRef.current(updated);
  };

  const handleSizeChange = (newIndex: number) => {
    if (newIndex < 0 || newIndex >= FONT_SIZE_STEPS.length) return;
    const sizeClass = FONT_SIZE_STEPS[newIndex].class;
    updateConfig({
      sizeIndex: newIndex,
      sizeClass,
      size: sizeClass,
    });
  };

  const handleLineHeightChange = (opt: 'compact' | 'comfort' | 'loose') => {
    updateConfig({
      lineHeight: opt,
      lineHeightClass: LINE_HEIGHT_MAP[opt],
      height: opt === 'compact' ? '1.5' : opt === 'comfort' ? '1.75' : '2.0',
    });
  };

  const handleTrackingChange = (opt: 'default' | 'wide') => {
    updateConfig({
      tracking: opt,
      trackingClass: TRACKING_MAP[opt],
    });
  };

  const handleFontChange = (font: 'font-sans' | 'font-serif') => {
    updateConfig({ font });
  };

  return (
    <div className="w-full">
      {/* Collapsible Trigger */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
          isOpen
            ? 'bg-nav-active-bg border-accent/30 text-nav-active-text font-semibold shadow-xs'
            : 'bg-input-bg hover:bg-foreground/10 border-border text-body hover:text-foreground text-xs font-semibold'
        }`}
        title="Display & Typography Settings"
      >
        <div className="flex items-center gap-2">
          <Sliders className={`w-4 h-4 ${isOpen ? 'text-nav-active-text' : 'text-accent'}`} />
          <span className="text-xs">Adjust Display</span>
        </div>
        {isOpen ? (
          <ChevronUp className="w-3.5 h-3.5 text-nav-active-text transition-transform" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-muted transition-transform" />
        )}
      </button>

      {/* Collapsible Settings Popover Panel */}
      {isOpen && (
        <div className="mt-2.5 w-full bg-surface border border-border rounded-2xl p-3 space-y-4 animate-fadeIn text-foreground font-sans">
          
          {/* 1. Incremental Font Size (A- / A+) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-muted uppercase tracking-wider">
                Font Size
              </span>
              <span className="text-[10px] font-semibold text-muted">
                {FONT_SIZE_STEPS[config.sizeIndex]?.label}
              </span>
            </div>
            <div className="flex items-center gap-2 p-1.5 bg-theme-track border border-theme-track-border rounded-xl">
              <button
                type="button"
                disabled={config.sizeIndex === 0}
                onClick={() => handleSizeChange(config.sizeIndex - 1)}
                className="flex-1 py-1.5 rounded-lg border border-theme-active-border bg-theme-active-bg hover:bg-foreground/5 disabled:opacity-30 disabled:pointer-events-none text-theme-active-text font-bold text-xs flex items-center justify-center gap-1 transition-all cursor-pointer shadow-2xs"
                title="Decrease Font Size (A-)"
              >
                <span className="text-xs font-extrabold">A</span>
                <span className="text-xs font-bold">−</span>
              </button>
              
              {/* Stepper Dots Indicator */}
              <div className="flex items-center gap-1.5 px-1.5" title={`Step ${config.sizeIndex + 1} of 5`}>
                {FONT_SIZE_STEPS.map((_, idx) => (
                  <div
                    key={idx}
                    className={`w-1.5 rounded-full transition-all duration-200 ${
                      idx === config.sizeIndex
                        ? 'h-4 bg-accent'
                        : idx < config.sizeIndex
                        ? 'h-2.5 bg-muted'
                        : 'h-1.5 bg-border'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                disabled={config.sizeIndex === FONT_SIZE_STEPS.length - 1}
                onClick={() => handleSizeChange(config.sizeIndex + 1)}
                className="flex-1 py-1.5 rounded-lg border border-theme-active-border bg-theme-active-bg hover:bg-foreground/5 disabled:opacity-30 disabled:pointer-events-none text-theme-active-text font-bold text-xs flex items-center justify-center gap-1 transition-all cursor-pointer shadow-2xs"
                title="Increase Font Size (A+)"
              >
                <span className="text-sm font-extrabold">A</span>
                <span className="text-xs font-bold">+</span>
              </button>
            </div>
          </div>

          {/* 2. Line Spacing (Compact, Comfort, Loose) */}
          <div>
            <span className="text-[10px] font-bold text-muted uppercase tracking-wider block mb-1.5">
              Line Spacing
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-theme-track border border-theme-track-border rounded-xl">
              {(['compact', 'comfort', 'loose'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleLineHeightChange(opt)}
                  className={`py-1 text-[11px] font-semibold capitalize rounded-lg transition-all cursor-pointer ${
                    config.lineHeight === opt
                      ? 'bg-theme-active-bg text-theme-active-text shadow-2xs border border-theme-active-border font-bold'
                      : 'text-muted hover:text-foreground hover:bg-foreground/5 border border-transparent'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Character Spacing (Default, Wide) */}
          <div>
            <span className="text-[10px] font-bold text-muted uppercase tracking-wider block mb-1.5">
              Character Spacing
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-theme-track border border-theme-track-border rounded-xl">
              {(['default', 'wide'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleTrackingChange(opt)}
                  className={`py-1 text-[11px] font-semibold capitalize rounded-lg transition-all cursor-pointer ${
                    config.tracking === opt
                      ? 'bg-theme-active-bg text-theme-active-text shadow-2xs border border-theme-active-border font-bold'
                      : 'text-muted hover:text-foreground hover:bg-foreground/5 border border-transparent'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Typeface (Clean Sans / Editorial Serif) */}
          <div>
            <span className="text-[10px] font-bold text-muted uppercase tracking-wider block mb-1.5">
              Typeface
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-theme-track border border-theme-track-border rounded-xl">
              <button
                type="button"
                onClick={() => handleFontChange('font-sans')}
                className={`py-1 text-[11px] font-sans rounded-lg transition-all cursor-pointer ${
                  config.font === 'font-sans'
                    ? 'bg-theme-active-bg text-theme-active-text shadow-2xs border border-theme-active-border font-bold'
                    : 'text-muted hover:text-foreground hover:bg-foreground/5 border border-transparent'
                }`}
              >
                Sans
              </button>
              <button
                type="button"
                onClick={() => handleFontChange('font-serif')}
                className={`py-1 text-[11px] font-serif rounded-lg transition-all cursor-pointer ${
                  config.font === 'font-serif'
                    ? 'bg-theme-active-bg text-theme-active-text shadow-2xs border border-theme-active-border font-bold'
                    : 'text-muted hover:text-foreground hover:bg-foreground/5 border border-transparent'
                }`}
              >
                Serif
              </button>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
