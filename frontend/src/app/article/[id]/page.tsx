'use client';

import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { 
  ArrowLeft, Clock, Tag as TagIcon, Sparkles, BookOpen, AlertCircle, 
  MessageSquare, Trash2, X, Library, BookMarked, User as UserIcon, Plus, 
  Globe, MessageCircle, Send, Check, LogOut, Sun, Moon, Eye, Bookmark, BookText,
  PanelLeftClose, PanelLeftOpen, PanelRightClose, PlayCircle, FileText, Search,
  Copy, Link2
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { 
  getArticle, getHighlights, createHighlight, deleteHighlight, askArticleAI, summarizePassageAI,
  explainText, saveVocabulary,
  Article, Highlight 
} from '../../../lib/api';
import TypographyToolbar, { TypographyConfig } from '../../../components/TypographyToolbar';
import UrlInputBar from '../../../components/UrlInputBar';
import AudioPlayer from '../../../components/AudioPlayer';
import PageFlipLoader from '../../../components/PageFlipLoader';
import ConfirmDialog from '../../../components/ConfirmDialog';
import ReadingAssistantCharacter, { ReadingGlassesIcon } from '../../../components/ReadingAssistantCharacter';
import { useTheme } from '../../../lib/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { openCommandPalette } from '../../../components/CommandPalette';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  context?: string;
}

export default function ReaderPage() {
  const params = useParams();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { user, isAuthenticated, loading: authLoading, logout } = useAuth();
  const { toast } = useToast();
  
  const idStr = params.id as string;
  const id = parseInt(idStr, 10);

  const [article, setArticle] = useState<Article | null>(null);
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Focus Mode Sidebar States
  const [isLeftExpanded, setIsLeftExpanded] = useState(true);
  const [isRightExpanded, setIsRightExpanded] = useState(false);

  // Ensure the AI Companion panel starts collapsed whenever a new article opens
  useEffect(() => {
    setIsRightExpanded(false);
  }, [id]);

  // Ingest Modal state
  const [isIngestOpen, setIsIngestOpen] = useState(false);

  // Highlight deletion confirmation state
  const [deleteHighlightTargetId, setDeleteHighlightTargetId] = useState<number | null>(null);
  const [deletingHighlight, setDeletingHighlight] = useState(false);

  // Typography Config (Font, Size, Line Height, Tracking)
  const [typoConfig, setTypoConfig] = useState<TypographyConfig>({
    font: 'font-sans',
    sizeIndex: 2,
    sizeClass: 'text-lg md:text-xl',
    lineHeight: 'loose',
    lineHeightClass: 'leading-loose',
    tracking: 'default',
    trackingClass: 'tracking-normal',
    size: 'text-lg md:text-xl',
    height: '2.0',
  });

  // Text Selection and Jargon Buster Magic Tooltip State
  interface TooltipState {
    visible: boolean;
    x: number;
    y: number;
    text: string;
    loading: boolean;
    result: string;
    error: string;
    saved: boolean;
  }

  const [tooltipState, setTooltipState] = useState<TooltipState>({
    visible: false,
    x: 0,
    y: 0,
    text: '',
    loading: false,
    result: '',
    error: '',
    saved: false,
  });
  const [selectedText, setSelectedText] = useState('');
  
  // Note/Summarize State
  const [noteText, setNoteText] = useState('');
  const [selectedColor, setSelectedColor] = useState('yellow');
  const [summarizeLoading, setSummarizeLoading] = useState(false);

  // Ask AI & Chat State
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const aiInputRef = useRef<HTMLInputElement>(null);

  // Active Highlight & Chat Mode state
  const activeHighlight = selectedText.trim();
  const isChatMode = Boolean(activeHighlight || chatHistory.length > 0);

  // Audio Player and Word Tracking Highlighting State
  const [highlight, setHighlight] = useState({ index: -1, length: 0 });
  const [isPlaying, setIsPlaying] = useState(false);
  const activeWordRef = useRef<HTMLElement | null>(null);

  const handleAudioHighlight = useCallback((index: number, length: number) => {
    setHighlight((prev) => {
      if (prev.index === index && prev.length === length) return prev;
      return { index, length };
    });
    if (index > -1) {
      setIsPlaying(true);
    }
  }, []);

  // Auto-scroll the reading canvas when speech position changes
  useEffect(() => {
    if (highlight.index > -1 && activeWordRef.current) {
      activeWordRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [highlight.index]);

  // Extract clean plain text for audio player (stripping HTML tags to prevent reading tag names)
  const cleanText = useMemo(() => {
    if (!article?.clean_content) return '';
    return article.clean_content
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/[^\S\r\n]+/g, ' ')
      .replace(/\n\s*\n+/g, '\n\n')
      .trim();
  }, [article?.clean_content]);

  // Synchronized text slicing for real-time speech boundary highlighting
  const { beforeAudioText, highlightedAudioText, afterAudioText } = useMemo(() => {
    if (!cleanText || highlight.index < 0) {
      return { beforeAudioText: cleanText, highlightedAudioText: '', afterAudioText: '' };
    }
    const start = Math.max(0, highlight.index);
    const len =
      highlight.length > 0
        ? highlight.length
        : (cleanText.slice(start).match(/^\S+/)?.[0]?.length || 1);
    const end = Math.min(cleanText.length, start + len);

    return {
      beforeAudioText: cleanText.slice(0, start),
      highlightedAudioText: cleanText.slice(start, end),
      afterAudioText: cleanText.slice(end),
    };
  }, [cleanText, highlight]);

  const isInvalidId = Number.isNaN(id);

  const fetchArticleDetails = useCallback(async () => {
    if (isInvalidId || authLoading || !isAuthenticated) return;
    setLoading(true);
    setError('');
    try {
      const art = await getArticle(id);
      setArticle(art);

      const hlList = await getHighlights(id);
      setHighlights(hlList);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load article.');
    } finally {
      setLoading(false);
    }
  }, [id, isInvalidId, authLoading, isAuthenticated]);

  // Protect Route: Redirect to /login if unauthenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, authLoading, router]);

  useEffect(() => {
    if (isInvalidId || authLoading || !isAuthenticated) return;

    let ignore = false;
    Promise.all([getArticle(id), getHighlights(id)])
      .then(([art, hlList]) => {
        if (ignore) return;
        setArticle(art);
        setHighlights(hlList);
        setError('');
      })
      .catch((err: unknown) => {
        if (!ignore) {
          setError(err instanceof Error ? err.message : 'Failed to load article.');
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
  }, [id, isInvalidId, authLoading, isAuthenticated]);

  // Selection Handler for Jargon Buster Magic Tooltip
  const handleMouseUp = async (e: React.MouseEvent) => {
    // If clicked inside the magic tooltip itself, do not close or retrigger
    const target = e.target as HTMLElement | null;
    if (target?.closest('#magic-tooltip')) {
      return;
    }

    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) {
      setTooltipState((prev) => ({ ...prev, visible: false, saved: false }));
      return;
    }

    const rawText = selection.toString();
    const text = rawText.trim();
    if (!text) {
      setTooltipState((prev) => ({ ...prev, visible: false, saved: false }));
      return;
    }

    setSelectedText(text);

    // Strict character limit check (> 200 chars: show tooltip at cursor with error, DO NOT call backend)
    if (text.length > 200) {
      setTooltipState({
        visible: true,
        x: e.clientX,
        y: e.clientY,
        text,
        loading: false,
        result: '',
        error: 'Selection too long. Highlight a specific word or short sentence.',
        saved: false,
      });
      return;
    }

    // <= 200 chars: Calculate bounding client rect to set coordinates just above the text
    try {
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      const posX = rect.left + rect.width / 2;
      const posY = rect.top;

      setTooltipState({
        visible: true,
        x: posX,
        y: posY,
        text,
        loading: true,
        result: '',
        error: '',
        saved: false,
      });

      const res = await explainText(text);
      const explanation = typeof res === 'string' ? res : (res?.explanation || '');

      setTooltipState((prev) => {
        if (!prev.visible || prev.text !== text) return prev;
        return {
          ...prev,
          loading: false,
          result: explanation,
          error: '',
        };
      });
    } catch (err: unknown) {
      setTooltipState((prev) => {
        if (!prev.visible || prev.text !== text) return prev;
        return {
          ...prev,
          loading: false,
          result: '',
          error: err instanceof Error ? err.message : 'Failed to explain text. Please try again.',
        };
      });
    }
  };

  // Close tooltip on document clicks where selection is collapsed
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('#magic-tooltip')) {
        return;
      }
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) {
        setTooltipState((prev) => ({ ...prev, visible: false, saved: false }));
      }
    };
    document.addEventListener('mousedown', handleDocumentClick);
    return () => document.removeEventListener('mousedown', handleDocumentClick);
  }, []);

  // Action: Summarize selected text into Right Sidebar
  const triggerSummarize = async () => {
    if (!selectedText) return;
    
    setIsRightExpanded(true);
    setNoteText('');
    setSelectedColor('yellow');
    setTooltipState((prev) => ({ ...prev, visible: false, saved: false }));
    setSummarizeLoading(true);

    try {
      const res = await summarizePassageAI(id, { context: selectedText });
      setNoteText(res.summary);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not generate summary.';
      setNoteText(`[Summary failed: ${msg}]`);
    } finally {
      setSummarizeLoading(false);
    }
  };

  const handleAddNoteSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedText && !noteText) return;

    try {
      const newHl = await createHighlight(id, {
        selected_text: selectedText || (article ? article.title : 'Article Note'),
        note: noteText.trim() || undefined,
        color: selectedColor
      });
      setHighlights((prev) => [...prev, newHl]);
      window.getSelection()?.removeAllRanges();
      setNoteText('');
      setSelectedText('');
      toast.success('Highlight saved to notebook.');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to save highlight.');
    }
  };

  // Action: Ask AI (focuses sidebar chat input with active passage)
  const triggerAskAI = () => {
    setIsRightExpanded(true);
    setTooltipState((prev) => ({ ...prev, visible: false, saved: false }));
    setTimeout(() => {
      aiInputRef.current?.focus();
    }, 100);
  };

  const handleAskAISubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiQuestion.trim()) return;

    const currentQ = aiQuestion.trim();
    const currentCtx = selectedText;
    setAiQuestion('');
    setAiLoading(true);
    setAiError('');

    // Append user question to chat history
    setChatHistory((prev) => [...prev, { role: 'user', content: currentQ, context: currentCtx }]);

    try {
      const result = await askArticleAI(id, {
        question: currentQ,
        context: currentCtx || (article?.clean_content ? article.clean_content.slice(0, 2000) : ''),
      });
      setChatHistory((prev) => [...prev, { role: 'assistant', content: result.answer, context: currentCtx }]);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Failed to get AI response. Please try again.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveChatAnswerToNotebook = async (answer: string, context?: string) => {
    try {
      const newHl = await createHighlight(id, {
        selected_text: context || (article ? article.title : 'Article Q&A'),
        note: answer,
        color: 'blue'
      });
      setHighlights((prev) => [...prev, newHl]);
      toast.success('AI response saved to notebook.');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to save AI response.');
    }
  };

  const requestDeleteHighlight = (hlId: number) => {
    setDeleteHighlightTargetId(hlId);
  };

  const confirmDeleteHighlight = async () => {
    if (deleteHighlightTargetId === null) return;
    setDeletingHighlight(true);
    try {
      await deleteHighlight(deleteHighlightTargetId);
      setHighlights((prev) => prev.filter((h) => h.id !== deleteHighlightTargetId));
      setDeleteHighlightTargetId(null);
      toast.success('Highlight removed.');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete highlight.');
    } finally {
      setDeletingHighlight(false);
    }
  };

  const handleCopyToClipboard = async (text: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(successMessage);
    } catch {
      toast.error('Failed to copy to clipboard.');
    }
  };

  // Keyboard-first Esc handler:
  // 1. Close Ingest modal when open (even if its input is focused)
  // 2. Respect text inputs/textareas when clearing focus (blur without collapsing sidebar)
  // 3. Collapse right-side AI Assistant panel and dismiss tooltip when open
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteHighlightTargetId !== null) return;

      if (isIngestOpen) {
        e.preventDefault();
        setIsIngestOpen(false);
        return;
      }

      const activeEl = document.activeElement as HTMLElement | null;
      const tagName = activeEl?.tagName?.toUpperCase();
      const isTextInput =
        tagName === 'INPUT' ||
        tagName === 'TEXTAREA' ||
        tagName === 'SELECT' ||
        Boolean(activeEl?.isContentEditable);

      if (isTextInput) {
        activeEl?.blur();
        return;
      }

      if (tooltipState.visible) {
        setTooltipState((prev) => ({ ...prev, visible: false, saved: false }));
      }
      if (isRightExpanded) {
        setIsRightExpanded(false);
      }
    };

    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isIngestOpen, isRightExpanded, deleteHighlightTargetId, tooltipState.visible]);

  // Paragraph highlights parser
  const renderParagraphWithHighlights = (paragraphText: string) => {
    const matchingHighlights = highlights.filter((h) => 
      paragraphText.includes(h.selected_text)
    );

    if (matchingHighlights.length === 0) {
      return paragraphText;
    }

    const sorted = [...matchingHighlights].sort((a, b) => b.selected_text.length - a.selected_text.length);
    const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const patterns = sorted.map((h) => escapeRegExp(h.selected_text));
    const regex = new RegExp(`(${patterns.join('|')})`, 'g');

    const parts = paragraphText.split(regex);
    return (
      <>
        {parts.map((part, index) => {
          const match = sorted.find((h) => h.selected_text === part);
          if (match) {
            let colorClass = 'bg-yellow-400/30 text-foreground border-b border-yellow-500/80';
            if (match.color === 'pink') colorClass = 'bg-pink-400/30 text-foreground border-b border-pink-500/80';
            if (match.color === 'green') colorClass = 'bg-emerald-400/30 text-foreground border-b border-emerald-500/80';
            if (match.color === 'blue') colorClass = 'bg-accent/25 text-foreground border-b border-accent/80';

            return (
              <mark
                key={index}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedText(part);
                  if (match.note) {
                    setNoteText(match.note);
                  }
                }}
                className={`${colorClass} px-0.5 rounded cursor-pointer relative group transition-colors duration-150`}
                title={match.note || undefined}
              >
                {part}
                {match.note && (
                  <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 hidden group-hover:block w-64 p-3.5 bg-surface border border-border text-foreground text-xs rounded-xl shadow-2xl z-30 font-sans pointer-events-none leading-relaxed">
                    <span className="font-bold text-[9px] text-accent block uppercase tracking-wider mb-1">
                      Annotation Note
                    </span>
                    {match.note}
                  </span>
                )}
              </mark>
            );
          }
          return part;
        })}
      </>
    );
  };

  const effectiveError = isInvalidId ? 'Invalid ID' : error;

  if (!isInvalidId && loading) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center gap-3 font-sans transition-colors duration-200">
        <PageFlipLoader size="lg" text="Opening editorial column..." />
      </div>
    );
  }

  if (effectiveError || !article) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 font-sans transition-colors duration-200">
        <div className="max-w-md w-full text-center bg-surface border border-border rounded-2xl p-8 shadow-md">
          <AlertCircle className="w-12 h-12 text-danger-text mx-auto mb-4" />
          <h3 className="text-lg font-bold text-foreground">Reader loading failed</h3>
          <p className="text-body text-sm mt-2 mb-6">{effectiveError || 'Article not found.'}</p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-foreground font-semibold rounded-full text-sm transition-colors duration-200 shadow-md"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Library
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-background text-foreground font-sans transition-colors duration-200 overflow-hidden relative">
      
      {/* 1. LEFT SIDEBAR (Navigation) */}
      <aside 
        className={`transition-all duration-300 ${isLeftExpanded ? 'w-64' : 'w-16'} bg-sidebar border-r border-border flex flex-col h-full shrink-0 select-none overflow-hidden`}
      >
        {/* Header Title */}
        <div className={`p-4 border-b border-border flex items-center ${isLeftExpanded ? 'justify-between' : 'justify-center'}`}>
          <Link 
            href="/dashboard"
            className={`flex items-center gap-2.5 group ${!isLeftExpanded ? 'justify-center' : ''}`} 
            title="AARC Reading Companion — Back to Library"
          >
            <div className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center shadow-md group-hover:scale-105 transition-transform duration-200 shrink-0">
              <BookOpen className="w-4.5 h-4.5 text-accent-foreground" />
            </div>
            {isLeftExpanded && (
              <div className="flex flex-col whitespace-nowrap overflow-hidden">
                <span className="font-extrabold text-foreground text-base tracking-tight leading-none">
                  AARC
                </span>
                <span className="text-[9px] text-muted font-bold uppercase tracking-widest mt-0.5">
                  Reading Companion
                </span>
              </div>
            )}
          </Link>
          {isLeftExpanded && (
            <button
              type="button"
              onClick={() => setIsLeftExpanded(false)}
              className="p-1.5 hover:bg-foreground/5 text-muted hover:text-foreground rounded-lg transition-colors cursor-pointer"
              title="Collapse Sidebar"
              aria-label="Collapse Sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation Section */}
        <div className="flex-1 py-6 px-3 space-y-7 overflow-y-auto overflow-x-hidden">
          {/* Global Search Trigger */}
          <div>
            {isLeftExpanded ? (
              <button
                type="button"
                onClick={() => openCommandPalette()}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-body bg-input-bg hover:bg-foreground/10 hover:text-foreground rounded-md transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>Search...</span>
                <span className="ml-auto text-xs opacity-50">Ctrl K</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsLeftExpanded(true);
                  openCommandPalette();
                }}
                title="Search... (Ctrl K)"
                className="flex items-center justify-center w-full py-2 text-body hover:text-foreground hover:bg-foreground/5 rounded-md transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4 text-accent shrink-0" />
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {isLeftExpanded && (
              <span className="text-[10px] font-bold text-muted uppercase tracking-widest px-3 block mb-2 whitespace-nowrap">
                Discover
              </span>
            )}
            <Link 
              href="/dashboard"
              title="Library"
              onClick={(e) => { if (!isLeftExpanded) { e.preventDefault(); setIsLeftExpanded(true); } }}
              className={`flex items-center ${isLeftExpanded ? 'gap-3 px-3' : 'justify-center px-0'} py-2 text-body hover:text-foreground hover:bg-foreground/5 font-semibold rounded-xl text-sm transition-colors cursor-pointer`}
            >
              <Library className="w-4 h-4 text-accent shrink-0" />
              {isLeftExpanded && <span className="whitespace-nowrap">Library</span>}
            </Link>
            <Link 
              href="/vocabulary"
              title="Vocabulary"
              onClick={(e) => { if (!isLeftExpanded) { e.preventDefault(); setIsLeftExpanded(true); } }}
              className={`flex items-center ${isLeftExpanded ? 'gap-3 px-3' : 'justify-center px-0'} py-2 text-body hover:text-foreground hover:bg-foreground/5 font-semibold rounded-xl text-sm transition-colors cursor-pointer`}
            >
              <BookText className="w-4 h-4 text-accent shrink-0" />
              {isLeftExpanded && <span className="whitespace-nowrap">Vocabulary</span>}
            </Link>
            <button
              type="button"
              onClick={() => {
                if (!isLeftExpanded) {
                  setIsLeftExpanded(true);
                } else {
                  setIsIngestOpen(true);
                }
              }}
              title="Ingest Link"
              className={`w-full flex items-center ${isLeftExpanded ? 'gap-3 px-3' : 'justify-center px-0'} py-2 text-body hover:text-foreground hover:bg-foreground/5 font-semibold rounded-xl text-sm transition-colors text-left cursor-pointer`}
            >
              <Plus className="w-4 h-4 text-accent shrink-0" />
              {isLeftExpanded && <span className="whitespace-nowrap">Ingest Link</span>}
            </button>
          </div>

          <div className="space-y-1.5">
            {isLeftExpanded && (
              <span className="text-[10px] font-bold text-muted uppercase tracking-widest px-3 block mb-2 whitespace-nowrap">
                Saved Archives
              </span>
            )}
            <Link 
              href="/dashboard"
              title="All Articles"
              onClick={(e) => { if (!isLeftExpanded) { e.preventDefault(); setIsLeftExpanded(true); } }}
              className={`flex items-center ${isLeftExpanded ? 'gap-3 px-3' : 'justify-center px-0'} py-2 text-body hover:text-foreground hover:bg-foreground/5 font-semibold rounded-xl text-sm transition-colors cursor-pointer`}
            >
              <BookMarked className="w-4 h-4 text-accent shrink-0" />
              {isLeftExpanded && <span className="whitespace-nowrap">All Articles</span>}
            </Link>
          </div>

          {/* Settings Toolbar Popover (Typography settings is embedded in Left Navigation bar) */}
          {isLeftExpanded && (
            <div className="space-y-1.5 pt-4 border-t border-border">
              <span className="text-[10px] font-bold text-muted uppercase tracking-widest px-3 block mb-2 whitespace-nowrap">
                Display Adjuster
              </span>
              <div className="px-2">
                <TypographyToolbar onChange={(conf) => setTypoConfig(conf)} />
              </div>
            </div>
          )}
        </div>

        {/* Bottom Theme Selector Dock */}
        {isLeftExpanded ? (
          <div className="p-3 border-t border-border bg-sidebar">
            <div className="flex items-center justify-between px-1 mb-1.5">
              <span className="text-[10px] font-bold text-muted uppercase tracking-widest">
                Theme
              </span>
              <span className="text-[10px] font-semibold text-muted capitalize">
                {theme}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-theme-track border border-theme-track-border rounded-xl">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  theme === 'light'
                    ? 'bg-theme-active-bg text-theme-active-text shadow-2xs font-bold border border-theme-active-border'
                    : 'text-muted hover:text-foreground hover:bg-foreground/5 border border-transparent'
                }`}
                title="Light theme"
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('sepia')}
                className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  theme === 'sepia'
                    ? 'bg-theme-active-bg text-theme-active-text shadow-2xs font-bold border border-theme-active-border'
                    : 'text-muted hover:text-foreground hover:bg-foreground/5 border border-transparent'
                }`}
                title="Sepia theme"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Sepia</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-theme-active-bg text-theme-active-text shadow-2xs font-bold border border-theme-active-border'
                    : 'text-muted hover:text-foreground hover:bg-foreground/5 border border-transparent'
                }`}
                title="Dark theme"
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-2 border-t border-border flex justify-center">
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : theme === 'light' ? 'sepia' : 'dark')}
              className="p-2 text-muted hover:text-foreground hover:bg-foreground/5 rounded-xl transition-colors cursor-pointer"
              title={`Current: ${theme}. Click to switch theme.`}
            >
              {theme === 'dark' ? <Moon className="w-4 h-4" /> : theme === 'sepia' ? <Eye className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        )}

        {/* Bottom User Profile & Logout Section */}
        <div className={`p-3 border-t border-border bg-sidebar flex items-center ${isLeftExpanded ? 'justify-between gap-2' : 'justify-center'}`}>
          <div className="flex items-center gap-2.5 min-w-0" title={user ? user.email : 'System Reader'}>
            <div className="w-8 h-8 rounded-full bg-nav-active-bg flex items-center justify-center border border-accent/25 text-nav-active-text font-bold shrink-0">
              <UserIcon className="w-4 h-4" />
            </div>
            {isLeftExpanded && (
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-xs text-foreground truncate">
                  {user ? user.email.split('@')[0] : 'System Reader'}
                </span>
                <span className="text-[9px] text-muted truncate">
                  {user ? user.email : 'Online'}
                </span>
              </div>
            )}
          </div>
          {isLeftExpanded && (
            <button
              onClick={logout}
              className="p-1.5 hover:bg-danger-bg text-muted hover:text-danger-text rounded-lg transition-colors cursor-pointer"
              title="Log Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Bottom Toggle Button for Left Sidebar */}
        <div className={`p-2.5 border-t border-border bg-sidebar flex items-center ${isLeftExpanded ? 'justify-between px-3' : 'justify-center'}`}>
          {isLeftExpanded && (
            <span className="text-[10px] font-bold text-muted uppercase tracking-widest">
              Collapse Sidebar
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsLeftExpanded(!isLeftExpanded)}
            className="p-1.5 hover:bg-foreground/5 text-muted hover:text-foreground rounded-lg transition-colors cursor-pointer flex items-center justify-center"
            title={isLeftExpanded ? "Collapse Sidebar" : "Expand Sidebar"}
            aria-label={isLeftExpanded ? "Collapse Sidebar" : "Expand Sidebar"}
          >
            {isLeftExpanded ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>
        </div>
      </aside>

      {/* 2. CENTER CANVAS (Flex-1, Distraction-free reader text layout) */}
      <main 
        onMouseUp={handleMouseUp}
        className={`flex-1 w-full px-6 md:px-12 transition-all duration-300 overflow-y-auto h-full bg-background flex flex-col ${
          isRightExpanded ? 'mr-80' : 'mr-0'
        }`}
      >
        <div className="w-full max-w-5xl mx-auto py-12 md:py-16 flex flex-col">
          <article 
            onMouseUp={handleMouseUp}
            className="flex flex-col"
          >
          {/* Source url meta */}
          <div className="flex flex-wrap items-center gap-3 mb-4">
            {article.media_type === 'video' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-badge-video-bg text-badge-video-text border border-badge-video-text/20">
                <PlayCircle className="w-3 h-3" />
                Video
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-badge-article-bg text-badge-article-text border border-badge-article-text/20">
                <FileText className="w-3 h-3" />
                Article
              </span>
            )}
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-accent uppercase tracking-widest">
              <Clock className="w-3.5 h-3.5" />
              <span>{article.reading_time ? `${article.reading_time} MIN READ` : '1 MIN READ'}</span>
            </div>
            <span className="text-muted/60 text-xs">•</span>
            <a
              href={article.original_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-bold text-muted hover:text-accent uppercase tracking-wider transition-colors"
            >
              View Source URL
            </a>
            <button
              type="button"
              onClick={() => handleCopyToClipboard(article.original_url, 'Link copied to clipboard.')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider text-muted hover:text-accent hover:bg-foreground/5 border border-transparent hover:border-border transition-colors cursor-pointer"
              title="Copy Source Link"
              aria-label="Copy source link"
            >
              <Link2 className="w-3 h-3" />
              <span>Copy Link</span>
            </button>
          </div>

          {/* Title */}
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-8 text-foreground font-serif">
            {article.title}
          </h1>

          {/* Sticky Read Aloud Audio Player */}
          <AudioPlayer
            articleText={cleanText}
            onHighlight={handleAudioHighlight}
            onPlayingChange={setIsPlaying}
          />

          {/* Article Content Container with clean, readable typography */}
          {isPlaying || highlight.index > -1 ? (
            <div 
              className={`max-w-none ${typoConfig.font} ${typoConfig.sizeClass || 'text-lg md:text-xl'} ${typoConfig.lineHeightClass || 'leading-loose'} ${typoConfig.trackingClass || 'tracking-normal'} text-foreground whitespace-pre-line antialiased transition-all duration-200`}
            >
              {highlight.index > -1 && highlightedAudioText ? (
                <>
                  <span>{beforeAudioText}</span>
                  <mark 
                    ref={activeWordRef}
                    className="bg-accent/25 text-foreground rounded-sm px-1 py-0.5 transition-all duration-200"
                  >
                    {highlightedAudioText}
                  </mark>
                  <span>{afterAudioText}</span>
                </>
              ) : (
                <span>{cleanText}</span>
              )}
            </div>
          ) : (
            <div 
              className={`max-w-none ${typoConfig.font} ${typoConfig.sizeClass || 'text-lg md:text-xl'} ${typoConfig.lineHeightClass || 'leading-loose'} ${typoConfig.trackingClass || 'tracking-normal'} text-foreground/90 space-y-6 antialiased transition-all duration-200`}
            >
              {article.clean_content ? (
                article.clean_content.split('\n\n').map((paragraph, index) => {
                  const trimmed = paragraph.trim();
                  if (!trimmed) return null;
                  
                  return (
                    <p key={index}>
                      {renderParagraphWithHighlights(trimmed)}
                    </p>
                  );
                })
              ) : (
                <p className="italic text-muted">No content available.</p>
              )}
            </div>
          )}
        </article>
        </div>
      </main>

      {/* 3. RIGHT SIDEBAR (Anchored Permanent AI Assistant & Notes Sidebar) */}
      <aside className={`transition-all duration-300 fixed right-0 top-0 h-screen z-40 ${isRightExpanded ? 'translate-x-0 w-80' : 'translate-x-full w-80'} bg-sidebar/95 backdrop-blur-md text-foreground border-l border-border flex flex-col shrink-0 select-none overflow-hidden shadow-2xl`}>
        {/* Sidebar Header */}
        <div className="p-4 border-b border-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
              isChatMode ? 'bg-accent text-accent-foreground shadow-sm' : 'bg-nav-active-bg text-nav-active-text'
            }`}>
              <ReadingGlassesIcon animated={false} className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-xs text-foreground tracking-tight leading-none">
                AARC Assistant
              </h3>
              <span className="text-[9px] text-muted font-bold uppercase tracking-widest">
                {isChatMode ? 'Chat Mode Active' : 'AI Chat & Notes'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {activeHighlight && (
              <span className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-md bg-nav-active-bg text-nav-active-text border border-accent/25">
                Passage Active
              </span>
            )}
            {chatHistory.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setChatHistory([]);
                  setSelectedText('');
                  setAiError('');
                }}
                className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-md text-muted hover:text-foreground hover:bg-foreground/5 transition-colors cursor-pointer"
                title="Reset chat to article summary"
              >
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsRightExpanded(false)}
              className="p-1.5 hover:bg-foreground/5 text-muted hover:text-foreground rounded-lg transition-colors cursor-pointer ml-1"
              title="Collapse Reading Assistant"
              aria-label="Collapse Reading Assistant"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Chat History & Annotations Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5 scrollbar-thin flex flex-col">
          {/* Active Selected Passage Context Card */}
          {activeHighlight && (
            <div className="bg-surface border border-accent/25 rounded-2xl p-3 text-xs space-y-1.5 animate-fadeIn">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold text-accent uppercase tracking-widest flex items-center gap-1">
                  <BookOpen className="w-3 h-3" />
                  Selected Passage Context
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedText('')}
                  className="text-[9px] text-muted hover:text-foreground font-semibold uppercase tracking-wider cursor-pointer"
                >
                  Clear
                </button>
              </div>
              <p className="text-body italic text-[11px] leading-relaxed line-clamp-3">
                &ldquo;{activeHighlight}&rdquo;
              </p>
            </div>
          )}

          {/* Passage Summary Text Box */}
          {(summarizeLoading || noteText) && (
            <div className="bg-surface border border-border rounded-2xl p-3.5 space-y-2.5 shadow-sm animate-fadeIn">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold text-accent uppercase tracking-widest flex items-center gap-1">
                  <Sparkles className="w-3 h-3 fill-accent/20" />
                  Passage Summary
                </span>
                {summarizeLoading && (
                  <PageFlipLoader size="xs" layout="horizontal" text="Summarizing..." textClassName="text-[10px] text-accent" />
                )}
              </div>
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={summarizeLoading ? "Generating AI summary of passage..." : "Review or modify summary notes..."}
                disabled={summarizeLoading}
                rows={3}
                className="w-full bg-input-bg border border-border text-foreground placeholder-muted rounded-xl p-2.5 focus:outline-none focus:ring-1 focus:ring-accent text-xs resize-none"
              />
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-1.5">
                  {['yellow', 'pink', 'green', 'blue'].map((color) => {
                    let cBg = 'bg-yellow-400';
                    if (color === 'pink') cBg = 'bg-pink-400';
                    if (color === 'green') cBg = 'bg-emerald-400';
                    if (color === 'blue') cBg = 'bg-accent';
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setSelectedColor(color)}
                        className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${cBg} ${
                          selectedColor === color ? 'ring-2 ring-accent scale-110' : 'hover:scale-105 opacity-70'
                        }`}
                      />
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={handleAddNoteSubmit}
                  disabled={!noteText.trim()}
                  className="px-3 py-1 bg-accent hover:bg-accent-hover text-accent-foreground font-bold rounded-lg text-[10px] uppercase tracking-wider transition-colors disabled:opacity-40 cursor-pointer shadow-sm"
                >
                  Save Highlight
                </button>
              </div>
            </div>
          )}

          {/* Chat Conversation History (Expands to take up the space where summary was) */}
          {chatHistory.length > 0 && (
            <div className="space-y-3 flex-1 animate-fadeIn">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-muted uppercase tracking-widest block">
                  Conversation
                </span>
                <button
                  type="button"
                  onClick={() => setChatHistory([])}
                  className="text-[9px] font-bold uppercase tracking-wider text-muted hover:text-foreground transition-colors cursor-pointer"
                >
                  Clear Chat
                </button>
              </div>
              {chatHistory.map((msg, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl p-3.5 space-y-1.5 text-xs ${
                    msg.role === 'user'
                      ? 'bg-nav-active-bg border border-accent/20 ml-4'
                      : 'bg-surface border border-border mr-2 shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-accent">
                      {msg.role === 'user' ? 'You' : 'AARC AI'}
                    </span>
                    {msg.role === 'assistant' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyToClipboard(msg.content, 'AI response copied to clipboard.')}
                          className="text-[9px] text-muted hover:text-accent flex items-center gap-1 font-bold uppercase tracking-wider cursor-pointer"
                          title="Copy AI response"
                        >
                          <Copy className="w-2.5 h-2.5" />
                          Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveChatAnswerToNotebook(msg.content, msg.context)}
                          className="text-[9px] text-muted hover:text-accent flex items-center gap-1 font-bold uppercase tracking-wider cursor-pointer"
                          title="Save response to highlights notebook"
                        >
                          <Check className="w-2.5 h-2.5" />
                          Save Note
                        </button>
                      </div>
                    )}
                  </div>
                  {msg.context && msg.role === 'user' && (
                    <p className="text-[10px] text-muted italic line-clamp-1 border-l-2 border-accent/40 pl-1.5">
                      &ldquo;{msg.context}&rdquo;
                    </p>
                  )}
                  <p className="text-foreground leading-relaxed whitespace-pre-line">
                    {msg.content}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Active Highlight Empty Chat Prompt */}
          {chatHistory.length === 0 && activeHighlight && !noteText && !summarizeLoading && (
            <div className="bg-surface border border-dashed border-accent/30 rounded-2xl p-4 text-center space-y-2 animate-fadeIn">
              <div className="w-8 h-8 rounded-full bg-nav-active-bg flex items-center justify-center text-nav-active-text mx-auto">
                <MessageCircle className="w-4 h-4" />
              </div>
              <p className="text-xs font-semibold text-foreground">Passage Linked to Chat</p>
              <p className="text-[11px] text-body leading-relaxed max-w-[220px] mx-auto">
                Ask a question about this selection below or choose an action.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={triggerSummarize}
                  className="px-2.5 py-1 bg-warning-bg hover:opacity-90 text-warning-text border border-warning-border rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  📝 Summarize
                </button>
                <button
                  type="button"
                  onClick={triggerAskAI}
                  className="px-2.5 py-1 bg-nav-active-bg hover:bg-accent hover:text-accent-foreground text-nav-active-text border border-accent/25 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  💬 Ask AI
                </button>
              </div>
            </div>
          )}

          {aiLoading && (
            <div className="flex items-center p-3 bg-nav-active-bg border border-accent/25 rounded-2xl animate-fadeIn">
              <PageFlipLoader
                size="sm"
                layout="horizontal"
                text="Thinking..."
                textClassName="text-nav-active-text font-semibold"
              />
            </div>
          )}
          {aiError && (
            <div className="p-3 bg-danger-bg border border-danger-border rounded-2xl text-xs text-danger-text animate-fadeIn">
              {aiError}
            </div>
          )}

          {/* Groq Article Executive Summary: ONLY visible if user has NOT highlighted text AND user has NOT started a chat */}
          {!activeHighlight && chatHistory.length === 0 && article?.summary && article.summary.bullet_points.length > 0 && (
            <div className="pt-2 border-t border-border animate-fadeIn">
              <h3 className="font-extrabold text-[10px] text-accent uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 fill-accent/20" />
                Article Executive Summary
              </h3>
              <ul className="space-y-2.5 text-xs text-body pl-4 list-disc marker:text-accent/80 leading-relaxed">
                {article.summary.bullet_points.map((bullet, idx) => (
                  <li key={idx}>{bullet}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Topic Tags */}
          {article && article.tags.length > 0 && (
            <div>
              <h3 className="font-extrabold text-[10px] text-accent uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <TagIcon className="w-3.5 h-3.5" />
                Topic Tags
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {article.tags.map((t) => (
                  <span
                    key={t.id}
                    className="px-2.5 py-1 text-[10px] font-bold uppercase rounded-lg bg-tag-bg border border-tag-border text-body"
                  >
                    {t.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Digital Notebook Annotations / Highlights */}
          <div>
            <h3 className="font-extrabold text-[10px] text-accent uppercase tracking-widest mb-3 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5" />
              Saved Highlights ({highlights.length})
            </h3>
            {highlights.length === 0 ? (
              <div className="text-center py-6 text-muted text-xs italic border border-dashed border-border rounded-2xl p-4">
                Select text in the reader canvas to summarize, ask AI, or highlight.
              </div>
            ) : (
              <div className="space-y-3">
                {highlights.map((hl) => {
                  let dotColor = 'bg-yellow-400';
                  if (hl.color === 'pink') dotColor = 'bg-pink-400';
                  if (hl.color === 'green') dotColor = 'bg-emerald-400';
                  if (hl.color === 'blue') dotColor = 'bg-accent';

                  return (
                    <div
                      key={hl.id}
                      className="bg-surface border border-border rounded-2xl p-3.5 relative group hover:border-accent/40 transition-colors shadow-sm"
                    >
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <span className={`w-2 h-2 rounded-full ${dotColor}`}></span>
                        <span className="text-[9px] text-muted font-bold uppercase tracking-wider">
                          Annotated Highlight
                        </span>
                        <button
                          type="button"
                          onClick={() => requestDeleteHighlight(hl.id)}
                          className="absolute top-3 right-3 p-1 text-muted/60 hover:text-danger-text rounded-lg opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                          title="Delete Highlight"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs italic text-body border-l border-border pl-2 mb-1.5 line-clamp-3 leading-relaxed">
                        &ldquo;{hl.selected_text}&rdquo;
                      </p>
                      {hl.note && (
                        <div className="mt-2 pt-2 border-t border-border">
                          <p className="text-xs text-foreground font-medium leading-relaxed whitespace-pre-line">
                            {hl.note}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Bottom Chat Input Bar */}
        <form onSubmit={handleAskAISubmit} className="p-3 border-t border-border bg-sidebar shrink-0 space-y-2">
          <div className="flex items-center gap-2 bg-input-bg border border-border rounded-2xl px-3 py-1.5 focus-within:border-accent transition-colors">
            <input
              ref={aiInputRef}
              type="text"
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              placeholder={activeHighlight ? "Ask about selected passage..." : "Ask AARC about this article..."}
              className="flex-1 bg-transparent text-foreground placeholder-muted text-xs focus:outline-none py-1"
              disabled={aiLoading}
            />
            <button
              type="submit"
              disabled={aiLoading || !aiQuestion.trim()}
              className={`p-1.5 rounded-xl transition-colors disabled:opacity-40 cursor-pointer shadow-sm shrink-0 ${
                aiLoading
                  ? 'bg-nav-active-bg border border-accent/25'
                  : 'bg-accent hover:bg-accent-hover text-accent-foreground'
              }`}
              title="Send message"
            >
              {aiLoading ? (
                <PageFlipLoader size="xs" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
          <div className="flex items-center justify-between px-1">
            <span className="text-[9px] text-muted font-medium truncate max-w-[200px]">
              {activeHighlight ? "Grounded on selection" : "Grounded on article"}
            </span>
            {activeHighlight && (
              <span className="text-[9px] text-accent font-bold uppercase tracking-wider shrink-0">
                Context Active
              </span>
            )}
          </div>
        </form>
      </aside>

      {/* Custom Reading Assistant Character Trigger when Right Sidebar is collapsed */}
      {!isRightExpanded && (
        <ReadingAssistantCharacter onClick={() => setIsRightExpanded(true)} />
      )}

      {/* JARGON BUSTER MAGIC TOOLTIP */}
      {tooltipState.visible && (
        <div 
          id="magic-tooltip"
          style={{ 
            left: tooltipState.x, 
            top: tooltipState.y - 10,
          }}
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute z-50 max-w-sm bg-surface text-foreground p-3 rounded-xl shadow-2xl border border-border text-sm animate-tooltipAppear -translate-x-1/2 -translate-y-full pointer-events-auto"
        >
          {tooltipState.loading && (
            <div className="flex items-center gap-2.5 py-1 px-1">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-hover opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-accent"></span>
              </span>
              <span className="text-body font-medium text-xs animate-pulse">Analyzing...</span>
            </div>
          )}

          {!tooltipState.loading && tooltipState.error && (
            <p className="text-muted text-xs leading-relaxed py-0.5">
              {tooltipState.error}
            </p>
          )}

          {!tooltipState.loading && !tooltipState.error && tooltipState.result && (
            <div className="relative pr-6">
              <button
                type="button"
                onClick={async (e) => {
                  e.stopPropagation();
                  try {
                    await saveVocabulary(tooltipState.text, tooltipState.result);
                    setTooltipState((prev) => ({ ...prev, saved: true }));
                    toast.success(
                      `"${tooltipState.text.slice(0, 32)}${tooltipState.text.length > 32 ? '…' : ''}" saved to Vocabulary Vault.`
                    );
                  } catch (err: unknown) {
                    toast.error(err instanceof Error ? err.message : 'Failed to save to vocabulary.');
                  }
                }}
                className={`absolute top-0 right-0 p-1 rounded-md transition-colors cursor-pointer ${
                  tooltipState.saved
                    ? 'text-accent'
                    : 'text-muted hover:text-foreground'
                }`}
                title={tooltipState.saved ? 'Saved to Vocabulary' : 'Save to Vocabulary'}
              >
                <Bookmark className={`w-4 h-4 ${tooltipState.saved ? 'fill-accent text-accent' : ''}`} />
              </button>
              <p className="text-foreground text-xs leading-relaxed whitespace-pre-line">
                {tooltipState.result}
              </p>
            </div>
          )}
        </div>
      )}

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
            <UrlInputBar
              autoFocus
              onIngestSuccess={() => {
                setIsIngestOpen(false);
                fetchArticleDetails();
              }}
            />
          </div>
        </div>
      )}

      {/* Delete Highlight Confirmation Dialog */}
      <ConfirmDialog
        open={deleteHighlightTargetId !== null}
        title="Delete highlight?"
        description="This will remove the highlight and any attached annotation note from this article."
        confirmLabel="Delete"
        loading={deletingHighlight}
        onConfirm={confirmDeleteHighlight}
        onCancel={() => !deletingHighlight && setDeleteHighlightTargetId(null)}
      />

    </div>
  );
}
