'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { 
  Clock, Tag as TagIcon, Trash2, BookOpen, AlertCircle, RefreshCw, 
  ChevronRight, Sparkles, X, Globe, BarChart2, PlayCircle, FileText
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { getArticles, deleteArticle, getToken, Article } from '../../lib/api';
import UrlInputBar from '../../components/UrlInputBar';
import Sidebar from '../../components/Sidebar';
import { useAuth } from '../../context/AuthContext';

export default function LibraryPage() {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading } = useAuth();

  const [articles, setArticles] = useState<Article[]>([]);
  const [tagsList, setTagsList] = useState<string[]>([]);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'article' | 'video'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Ingest Modal state
  const [isIngestOpen, setIsIngestOpen] = useState(false);

  // Protect Route: Redirect to /login if unauthenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, authLoading, router]);

  const fetchArticlesData = useCallback(async (tagFilter: string | null = null) => {
    if (authLoading || !isAuthenticated || !getToken()) return;
    setLoading(true);
    setError('');
    try {
      const fetchedArticles = await getArticles(tagFilter || undefined);
      setArticles(fetchedArticles);

      // Extract unique tags
      if (!tagFilter) {
        const tags = new Set<string>();
        fetchedArticles.forEach((art) => {
          art.tags.forEach((t) => tags.add(t.name));
        });
        setTagsList(Array.from(tags));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load articles.');
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated]);

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    if (!getToken()) return;

    let ignore = false;
    getArticles(selectedTag || undefined)
      .then((fetchedArticles) => {
        if (ignore) return;
        setArticles(fetchedArticles);
        setError('');

        if (!selectedTag) {
          const tags = new Set<string>();
          fetchedArticles.forEach((art) => {
            art.tags.forEach((t) => tags.add(t.name));
          });
          setTagsList(Array.from(tags));
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          setError(err instanceof Error ? err.message : 'Failed to load articles.');
        }
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [authLoading, isAuthenticated, selectedTag]);

  const handleSelectTag = (tag: string | null) => {
    setLoading(true);
    setSelectedTag(tag);
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm('Remove this article from your library?')) return;

    try {
      await deleteArticle(id);
      setArticles((prev) => prev.filter((a) => a.id !== id));
      const remaining = articles.filter((a) => a.id !== id);
      const tags = new Set<string>();
      remaining.forEach((art) => {
        art.tags.forEach((t) => tags.add(t.name));
      });
      setTagsList(Array.from(tags));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to delete article.');
    }
  };

  // Metrics for Right Sidebar
  const totalReadingTime = articles.reduce((acc, art) => acc + (art.reading_time || 1), 0);

  // Filter items by active tab (all / article / video)
  const filteredItems = articles.filter((item) =>
    activeTab === 'all' ? true : (item.media_type || 'article') === activeTab
  );

  if (authLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center gap-3 font-sans transition-colors duration-300">
        <RefreshCw className="w-7 h-7 text-accent animate-spin" />
        <p className="text-muted text-xs font-bold uppercase tracking-widest">
          Verifying session...
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-background text-foreground font-sans transition-colors duration-300 overflow-hidden">
      
      {/* 1. LEFT SIDEBAR */}
      <Sidebar onIngestClick={() => setIsIngestOpen(true)} onSelectTag={handleSelectTag} />

      {/* 2. CENTER CANVAS (Flex-1, Reading columns feed list) */}
      <main className="flex-1 flex flex-col h-full bg-background overflow-y-auto">
        <div className="max-w-[720px] w-full mx-auto px-6 py-12 md:py-16 flex flex-col">
          {/* Header */}
          <div className="flex items-baseline justify-between mb-10 pb-6 border-b border-border">
            <div>
              <h2 className="text-3xl sm:text-4xl font-serif font-black tracking-tight text-foreground leading-none">
                Library Feed
              </h2>
              <p className="text-muted text-xs font-bold uppercase tracking-widest mt-2">
                Distraction-Free Editorial Columns
              </p>
            </div>
            <button
              onClick={() => fetchArticlesData(selectedTag)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-body hover:text-accent border border-border rounded-md transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync Feed
            </button>
          </div>

          {/* Active Tag Filtering Alert Banner */}
          {selectedTag && (
            <div className="mb-6 flex items-center justify-between p-3.5 bg-nav-active-bg/60 border border-accent/20 rounded-xl text-xs">
              <div className="flex items-center gap-2">
                <TagIcon className="w-4 h-4 text-accent" />
                <span className="text-body">
                  Filtering columns by tag: <strong className="capitalize text-accent">{selectedTag}</strong>
                </span>
              </div>
              <button 
                onClick={() => handleSelectTag(null)}
                className="text-muted hover:text-foreground text-[10px] font-bold uppercase tracking-wider cursor-pointer"
              >
                Clear Filter
              </button>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="flex items-center gap-3 p-4 bg-danger-bg border border-danger-border rounded-2xl text-danger-text mb-8">
              <AlertCircle className="w-5 h-5 text-danger-text shrink-0" />
              <p className="text-xs font-semibold">{error}</p>
            </div>
          )}

          {/* Smart Folders Tab Navigation (Segmented Control) */}
          <div className="flex space-x-2 mb-6 border-b border-border pb-2">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 text-xs font-semibold cursor-pointer transition-all ${
                activeTab === 'all'
                  ? 'text-foreground border-b-2 border-accent font-medium'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('article')}
              className={`px-3 py-1.5 text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                activeTab === 'article'
                  ? 'text-foreground border-b-2 border-accent font-medium'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Articles
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('video')}
              className={`px-3 py-1.5 text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                activeTab === 'video'
                  ? 'text-foreground border-b-2 border-accent font-medium'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              <PlayCircle className="w-3.5 h-3.5" />
              Videos
            </button>
          </div>

          {/* Loading Feed */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <RefreshCw className="w-6 h-6 text-accent animate-spin" />
              <p className="text-muted text-xs font-bold uppercase tracking-widest">
                Fetching Columns...
              </p>
            </div>
          ) : filteredItems.length === 0 ? (
            /* Empty Feed */
            <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-border rounded-2xl p-8 max-w-md mx-auto mt-6">
              <BookOpen className="w-6 h-6 text-muted/50 mb-3" />
              <h3 className="font-serif font-bold text-foreground text-base">
                {activeTab === 'video' 
                  ? 'No Videos Found' 
                  : activeTab === 'article' 
                  ? 'No Articles Found' 
                  : 'No Columns Ingested'}
              </h3>
              <p className="text-muted text-xs mt-1">
                {articles.length === 0
                  ? 'Click "+ Ingest Link" in the left sidebar to add articles to your personal feed.'
                  : `You do not have any ${activeTab === 'video' ? 'videos' : 'articles'} in this smart folder.`}
              </p>
              {articles.length > 0 && activeTab !== 'all' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('all')}
                  className="mt-4 px-3 py-1.5 bg-nav-active-bg text-nav-active-text hover:bg-accent hover:text-accent-foreground text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  View All Content ({articles.length})
                </button>
              )}
            </div>
          ) : (
            /* Articles list in center canvas */
            <div className="flex flex-col">
              {filteredItems.map((article) => {
                const isVideo = article.media_type === 'video';
                return (
                  <Link
                    key={article.id}
                    href={`/article/${article.id}`}
                    className="group flex flex-col py-8 border-b border-border hover:border-accent/40 transition-all duration-200 relative gap-3.5"
                  >
                    <div className="flex items-baseline justify-between">
                      {/* Media Type Badge & Time */}
                      <div className="flex items-center gap-2.5">
                        {isVideo ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-badge-video-bg text-badge-video-text border border-badge-video-text/20">
                            <PlayCircle className="w-3 h-3" />
                            Video
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-badge-article-bg text-badge-article-text border border-badge-article-text/20">
                            <FileText className="w-3 h-3" />
                            Article
                          </span>
                        )}

                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted uppercase tracking-widest">
                          <Clock className="w-3 h-3 text-accent/80" />
                          <span>{article.reading_time ? `${article.reading_time} MIN READ` : '1 MIN READ'}</span>
                        </div>
                      </div>

                      <button
                        onClick={(e) => handleDelete(article.id, e)}
                        className="p-1 text-muted/60 hover:text-danger-text hover:bg-danger-bg rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-150 cursor-pointer"
                        title="Delete Article"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Title with Media Icon */}
                    <div className="flex items-start gap-2.5">
                      <span className="mt-1 shrink-0">
                        {isVideo ? (
                          <PlayCircle className="w-5 h-5 text-badge-video-text/80 group-hover:text-badge-video-text transition-colors" />
                        ) : (
                          <FileText className="w-5 h-5 text-badge-article-text/80 group-hover:text-badge-article-text transition-colors" />
                        )}
                      </span>
                      <h3 className="font-serif font-bold text-xl sm:text-2xl text-foreground group-hover:text-accent transition-colors duration-200 leading-tight flex-1">
                        {article.title}
                      </h3>
                    </div>

                    {/* Summary Bullets */}
                    {article.summary && article.summary.bullet_points.length > 0 ? (
                      <ul className="space-y-1.5 text-xs sm:text-sm text-body pl-4 list-disc marker:text-accent/70 leading-relaxed max-w-2xl">
                        {article.summary.bullet_points.slice(0, 2).map((bullet, idx) => (
                          <li key={idx} className="line-clamp-2">
                            {bullet}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs italic text-muted">
                        Processing AI summary tags in background...
                      </p>
                    )}

                    {/* Tags list */}
                    {article.tags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {article.tags.map((t) => (
                          <span
                            key={t.id}
                            className="px-2 py-0.5 bg-tag-bg border border-tag-border text-[9px] text-body rounded-md font-bold uppercase tracking-wider"
                          >
                            {t.name}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="absolute right-0 bottom-8 translate-x-1 opacity-0 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200">
                      <ChevronRight className="w-5 h-5 text-accent" />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* 3. RIGHT SIDEBAR (350px, Dynamic Theme) */}
      <aside className="w-80 bg-sidebar text-foreground border-l border-border flex flex-col h-full shrink-0 p-6 overflow-y-auto select-none space-y-8">
        <div>
          <h3 className="font-extrabold text-[10px] text-accent uppercase tracking-widest mb-4 flex items-center gap-1.5">
            <BarChart2 className="w-3.5 h-3.5" />
            Library Analytics
          </h3>
          <div className="grid grid-cols-2 gap-3.5 bg-surface border border-border rounded-2xl p-4 shadow-sm">
            <div className="flex flex-col">
              <span className="text-[20px] font-black text-foreground font-mono">
                {articles.length}
              </span>
              <span className="text-[9px] font-bold text-muted uppercase tracking-wider">
                Total Columns
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[20px] font-black text-foreground font-mono">
                {totalReadingTime}m
              </span>
              <span className="text-[9px] font-bold text-muted uppercase tracking-wider">
                Reading Load
              </span>
            </div>
          </div>
        </div>

        {/* Global Topics Tag Cloud */}
        {tagsList.length > 0 && (
          <div>
            <h3 className="font-extrabold text-[10px] text-accent uppercase tracking-widest mb-4 flex items-center gap-1.5">
              <TagIcon className="w-3.5 h-3.5" />
              Tag Explorer
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {tagsList.map((tag) => (
                <button
                  key={tag}
                  onClick={() => handleSelectTag(selectedTag === tag ? null : tag)}
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase rounded-lg border transition-all cursor-pointer ${
                    selectedTag === tag
                      ? 'bg-accent border-accent text-accent-foreground shadow-sm'
                      : 'bg-tag-bg border-tag-border text-body hover:text-foreground hover:border-accent/40'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Platform Insight Widget */}
        <div className="bg-surface border border-border rounded-2xl p-5 space-y-2 text-body shadow-sm">
          <h4 className="font-extrabold text-[10px] text-accent uppercase tracking-widest flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 fill-accent/20" />
            AARC Assist
          </h4>
          <p className="text-xs text-body leading-relaxed">
            AARC automatically parses details, fetches clean web/YouTube pages, strips trackers, and extracts main headings via Groq AI Llama-3.
          </p>
        </div>
      </aside>

      {/* URL INGEST MODAL DIALOG (Connects with UrlInputBar) */}
      {isIngestOpen && (
        <div className="fixed inset-0 bg-backdrop backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="max-w-md w-full bg-surface border border-border rounded-3xl p-6 shadow-2xl relative animate-scaleUp text-foreground">
            <button 
              onClick={() => setIsIngestOpen(false)}
              className="absolute top-4 right-4 p-1 hover:bg-foreground/5 rounded-lg text-muted hover:text-foreground cursor-pointer"
            >
              <X className="w-4 h-4" />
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

            {/* Embed original UrlInputBar */}
            <UrlInputBar onIngestSuccess={() => {
              setIsIngestOpen(false);
              fetchArticlesData(selectedTag);
            }} />
          </div>
        </div>
      )}
    </div>
  );
}

