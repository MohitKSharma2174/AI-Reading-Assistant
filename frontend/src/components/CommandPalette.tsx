'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Search, FileText, PlayCircle, X, Clock } from 'lucide-react';
import { searchArticles } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import PageFlipLoader from './PageFlipLoader';

export interface SearchResultItem {
  id: number;
  title: string;
  media_type?: string;
  reading_time?: number | null;
}

export function openCommandPalette() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('open-command-palette'));
  }
}

export default function CommandPalette() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const isOpenRef = useRef(false);
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();
  const canUsePalette = isAuthenticated && pathname !== '/' && pathname !== '/login';

  const closePalette = useCallback(() => {
    isOpenRef.current = false;
    setIsOpen(false);
    setQuery('');
    setResults([]);
    setLoading(false);
  }, []);

  const openPalette = useCallback(() => {
    isOpenRef.current = true;
    setIsOpen(true);
  }, []);

  // Listen for Ctrl+K, Cmd+K, and Escape keys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
        if (!canUsePalette) return;
        e.preventDefault();
        e.stopPropagation();
        if (isOpenRef.current) {
          closePalette();
        } else {
          openPalette();
        }
      } else if (e.key === 'Escape' && isOpenRef.current) {
        e.preventDefault();
        e.stopPropagation();
        closePalette();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [canUsePalette, closePalette, openPalette]);

  // Listen for custom trigger event from anywhere (e.g. sidebar button)
  useEffect(() => {
    const handleCustomOpen = () => {
      if (!canUsePalette) return;
      openPalette();
    };

    window.addEventListener('open-command-palette', handleCustomOpen);
    return () => window.removeEventListener('open-command-palette', handleCustomOpen);
  }, [canUsePalette, openPalette]);

  // Focus input on open
  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
    return () => clearTimeout(focusTimer);
  }, [isOpen]);

  // Debounced fetch search results when query changes
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await searchArticles(trimmed);
        if (!cancelled) {
          setResults(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error('CommandPalette search error:', err);
        if (!cancelled) {
          setResults([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (!value.trim()) {
      setResults([]);
      setLoading(false);
    } else {
      setLoading(true);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={closePalette}
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-backdrop backdrop-blur-sm animate-fadeIn"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-surface border border-border rounded-xl shadow-2xl overflow-hidden flex flex-col mx-4 animate-scaleUp"
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border bg-input-bg">
          <Search className="w-5 h-5 text-muted shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Search your library..."
            className="w-full bg-transparent text-foreground placeholder-muted text-sm focus:outline-none"
          />
          {loading && <PageFlipLoader size="xs" className="shrink-0" />}
          {query && !loading && (
            <button
              type="button"
              onClick={() => handleQueryChange('')}
              className="p-1 hover:bg-foreground/5 rounded text-muted hover:text-foreground cursor-pointer"
            >
              <X className="w-4 h-4 icon-close-rotate" />
            </button>
          )}
          <span className="text-[10px] font-bold text-muted border border-border rounded px-1.5 py-0.5 uppercase shrink-0">
            Esc
          </span>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 divide-y divide-border">
          {query.trim() && !loading && results.length === 0 && (
            <div className="p-8 text-center text-muted text-xs">
              No matching articles or videos found for &ldquo;{query}&rdquo;.
            </div>
          )}

          {!query.trim() && (
            <div className="p-6 text-center text-muted text-xs">
              Type keywords to search across titles, summaries, and transcripts.
            </div>
          )}

          {results.map((item) => {
            const isVideo = item.media_type === 'video';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  closePalette();
                  router.push(`/article/${item.id}`);
                }}
                className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-foreground/5 transition-colors text-left group cursor-pointer"
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    isVideo
                      ? 'bg-badge-video-bg text-badge-video-text border border-badge-video-text/20'
                      : 'bg-badge-article-bg text-badge-article-text border border-badge-article-text/20'
                  }`}
                >
                  {isVideo ? <PlayCircle className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground group-hover:text-accent transition-colors truncate">
                    {item.title}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span
                      className={`text-[9px] font-bold uppercase tracking-wider ${
                        isVideo ? 'text-badge-video-text' : 'text-badge-article-text'
                      }`}
                    >
                      {isVideo ? 'Video' : 'Article'}
                    </span>
                    {item.reading_time ? (
                      <>
                        <span className="text-muted/60 text-[9px]">•</span>
                        <span className="text-[10px] text-muted flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {item.reading_time}m read
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

