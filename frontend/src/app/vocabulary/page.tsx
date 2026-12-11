'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BookText, Trash2, RefreshCw, AlertCircle, Search,
  Sparkles, Bookmark, ArrowRight, X, Globe, BarChart2
} from 'lucide-react';
import { getVocabulary, deleteVocabulary, VocabularyItem } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import UrlInputBar from '../../components/UrlInputBar';
import Sidebar from '../../components/Sidebar';
import PageFlipLoader from '../../components/PageFlipLoader';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function VocabularyPage() {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const [vocabulary, setVocabulary] = useState<VocabularyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VocabularyItem | null>(null);

  // Ingest Modal state (consistent with other pages)
  const [isIngestOpen, setIsIngestOpen] = useState(false);

  // Esc closes Ingest modal cleanly (and blurs search input if focused)
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || deleteTarget) return;
      if (isIngestOpen) {
        e.preventDefault();
        setIsIngestOpen(false);
        return;
      }
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && activeEl.tagName?.toUpperCase() === 'INPUT') {
        activeEl.blur();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isIngestOpen, deleteTarget]);

  // Protect Route: Redirect to /login if unauthenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, authLoading, router]);

  const handleManualSync = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getVocabulary();
      setVocabulary(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load vocabulary items.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    if (isAuthenticated) {
      getVocabulary()
        .then((data) => {
          if (!ignore) {
            setVocabulary(Array.isArray(data) ? data : []);
            setLoading(false);
          }
        })
        .catch((err: unknown) => {
          if (!ignore) {
            const msg = err instanceof Error ? err.message : 'Failed to load vocabulary items.';
            setError(msg);
            setLoading(false);
          }
        });
    }
    return () => {
      ignore = true;
    };
  }, [isAuthenticated]);

  const requestDelete = (item: VocabularyItem) => {
    setDeleteTarget(item);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeletingId(target.id);
    try {
      await deleteVocabulary(target.id);
      setVocabulary((prev) => prev.filter((item) => item.id !== target.id));
      setDeleteTarget(null);
      toast.success(`Removed "${target.word}" from Vocabulary Vault.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete vocabulary word.';
      toast.error(msg);
    } finally {
      setDeletingId(null);
    }
  };

  const filteredVocabulary = useMemo(() => {
    if (!searchQuery.trim()) return vocabulary;
    const q = searchQuery.toLowerCase();
    return vocabulary.filter(
      (item) =>
        item.word.toLowerCase().includes(q) ||
        item.definition.toLowerCase().includes(q)
    );
  }, [vocabulary, searchQuery]);

  if (authLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center gap-3 font-sans transition-colors duration-200">
        <PageFlipLoader size="lg" text="Verifying session..." />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-background text-foreground font-sans transition-colors duration-200 overflow-hidden">

      {/* 1. LEFT SIDEBAR */}
      <Sidebar onIngestClick={() => setIsIngestOpen(true)} />

      {/* 2. CENTER CANVAS */}
      <main className="flex-1 flex flex-col h-full bg-background overflow-y-auto">
        <div className="max-w-[840px] w-full mx-auto px-6 py-12 md:py-16 flex flex-col">

          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 mb-8 pb-6 border-b border-border">
            <div>
              <h2 className="text-3xl sm:text-4xl font-serif font-black tracking-tight text-foreground leading-none">
                Vocabulary
              </h2>
              <p className="text-muted text-xs font-bold uppercase tracking-widest mt-2">
                Your saved jargon and AI definitions.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleManualSync}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-body hover:text-accent border border-border rounded-md transition-colors cursor-pointer"
                title="Refresh vocabulary list"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
            </div>
          </div>

          {/* Search bar & quick filter */}
          {vocabulary.length > 0 && (
            <div className="mb-6 flex items-center justify-between gap-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter saved words or definitions..."
                  className="w-full bg-input-bg border border-border rounded-xl pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted focus:outline-none focus:border-accent transition-colors"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-foreground"
                  >
                    <X className="w-3 h-3 icon-close-rotate" />
                  </button>
                )}
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted shrink-0">
                {filteredVocabulary.length} {filteredVocabulary.length === 1 ? 'Word' : 'Words'}
              </span>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-danger-bg border border-danger-border rounded-2xl text-danger-text mb-8">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-danger-text shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold">{error}</p>
                  {error.toLowerCase().includes('backend') || error.toLowerCase().includes('connect') || error.toLowerCase().includes('fetch') || error.toLowerCase().includes('failed') || error.toLowerCase().includes('unreachable') ? (
                    <p className="text-[11px] text-danger-text/80 mt-1">
                      Tip: If running locally, verify the backend is running with <code className="bg-danger-bg px-1 py-0.5 rounded font-mono text-[10px]">uvicorn main:app --port 8000</code>. If deployed, the backend server (e.g. Render) may take 30–50s to wake up on first request.
                    </p>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={handleManualSync}
                className="self-end sm:self-center px-3 py-1.5 text-xs font-bold text-danger-text bg-danger-bg hover:opacity-85 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {/* Loading State */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24">
              <PageFlipLoader size="lg" text="Loading Vocabulary..." />
            </div>
          ) : vocabulary.length === 0 ? (
            /* Empty State */
            <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-border rounded-2xl p-8 max-w-md mx-auto mt-6">
              <div className="w-12 h-12 rounded-2xl bg-nav-active-bg flex items-center justify-center mb-4 text-nav-active-text">
                <BookText className="w-6 h-6" />
              </div>
              <h3 className="font-serif font-bold text-foreground text-lg">
                No Vocabulary Saved
              </h3>
              <p className="text-muted text-xs mt-1.5 max-w-xs leading-relaxed">
                Highlight words in any article to build your vocabulary.
              </p>
              <Link
                href="/dashboard"
                className="mt-6 inline-flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover text-accent-foreground rounded-xl text-xs font-bold transition-colors shadow-sm"
              >
                <span>Read Articles in Library</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : filteredVocabulary.length === 0 ? (
            /* Search filter yielded no results */
            <div className="text-center py-16 text-muted text-xs">
              No vocabulary items match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            /* Notion-Style Vocabulary Cards Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredVocabulary.map((item) => (
                <div
                  key={item.id}
                  className="bg-surface border border-border rounded-xl p-5 hover:border-accent/40 hover:bg-surface/90 transition-all duration-200 group relative flex flex-col justify-between shadow-2xs"
                >
                  {/* Top row: Word and Delete Button */}
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2.5">
                      <h3 className="font-bold text-base sm:text-lg text-foreground capitalize tracking-tight leading-snug">
                        {item.word}
                      </h3>
                      <button
                        type="button"
                        onClick={() => requestDelete(item)}
                        disabled={deletingId === item.id}
                        className="p-1.5 text-muted/60 hover:text-danger-text hover:bg-danger-bg rounded-lg opacity-80 sm:opacity-0 group-hover:opacity-100 transition-all duration-150 cursor-pointer shrink-0 disabled:opacity-50"
                        title="Delete from vocabulary"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Definition */}
                    <p className="text-sm text-body leading-relaxed whitespace-pre-line font-normal">
                      {item.definition}
                    </p>
                  </div>

                  {/* Card Footer: Metadata chip */}
                  <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-[10px] text-muted font-medium">
                    <span className="flex items-center gap-1">
                      <Bookmark className="w-3 h-3 text-accent/80" />
                      <span>Saved Definition</span>
                    </span>
                    {item.created_at && (
                      <span className="text-[9px] uppercase tracking-wider text-muted">
                        {new Date(item.created_at).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* 3. RIGHT SIDEBAR */}
      <aside className="w-80 bg-sidebar text-foreground border-l border-border hidden lg:flex flex-col h-full shrink-0 p-6 overflow-y-auto select-none space-y-8">
        <div>
          <h3 className="font-extrabold text-[10px] text-accent uppercase tracking-widest mb-4 flex items-center gap-1.5">
            <BarChart2 className="w-3.5 h-3.5" />
            Vocabulary Stats
          </h3>
          <div className="grid grid-cols-2 gap-3.5 bg-surface border border-border rounded-2xl p-4 shadow-sm">
            <div className="flex flex-col">
              <span className="text-[20px] font-black text-foreground font-mono">
                {vocabulary.length}
              </span>
              <span className="text-[9px] font-bold text-muted uppercase tracking-wider">
                Total Words
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[20px] font-black text-foreground font-mono">
                {new Set(vocabulary.map((v) => v.word.charAt(0).toUpperCase())).size}
              </span>
              <span className="text-[9px] font-bold text-muted uppercase tracking-wider">
                Unique Initials
              </span>
            </div>
          </div>
        </div>

        {/* Jargon Buster Guide Card */}
        <div className="bg-surface border border-border rounded-2xl p-5 space-y-2.5 text-body shadow-sm">
          <h4 className="font-extrabold text-[10px] text-accent uppercase tracking-widest flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 fill-accent/20" />
            How to Build Vocabulary
          </h4>
          <p className="text-xs text-body leading-relaxed">
            While reading any article, simply select a technical word or phrase. The Jargon Buster Magic Tooltip will explain it with AI.
          </p>
          <p className="text-xs text-body leading-relaxed">
            Tap the <Bookmark className="w-3 h-3 inline text-accent mx-0.5" /> Bookmark icon inside the tooltip to save the explanation straight into this review notebook.
          </p>
        </div>
      </aside>

      {/* URL INGEST MODAL DIALOG */}
      {isIngestOpen && (
        <div
          onClick={() => setIsIngestOpen(false)}
          className="fixed inset-0 bg-backdrop backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-surface border border-border rounded-3xl p-6 shadow-2xl relative animate-scaleUp text-foreground"
          >
            <button
              type="button"
              onClick={() => setIsIngestOpen(false)}
              aria-label="Close ingest modal"
              className="absolute top-4 right-4 p-1 hover:bg-foreground/5 rounded-lg text-muted hover:text-foreground cursor-pointer"
            >
              <X className="w-4 h-4 icon-close-rotate" />
            </button>

            <div className="mb-6">
              <h3 className="font-extrabold text-base text-foreground flex items-center gap-2">
                <Globe className="w-4.5 h-4.5 text-accent" />
                Ingest New Content
              </h3>
              <p className="text-muted text-xs mt-1">
                Paste any standard Web article URL or YouTube video link to scrape, clean, and analyze it.
              </p>
            </div>

            <UrlInputBar
              autoFocus
              onIngestSuccess={() => {
                setIsIngestOpen(false);
                router.push('/');
              }}
            />
          </div>
        </div>
      )}

      {/* Delete Vocabulary Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove word from vault?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.word}" and its saved AI definition from your Vocabulary Vault?`
            : ''
        }
        confirmLabel="Remove"
        loading={deletingId !== null}
        onConfirm={confirmDelete}
        onCancel={() => deletingId === null && setDeleteTarget(null)}
      />
    </div>
  );
}
