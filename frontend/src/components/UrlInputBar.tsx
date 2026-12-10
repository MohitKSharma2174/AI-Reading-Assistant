'use client';

import React, { useState } from 'react';
import { Link, Plus, AlertCircle, Check } from 'lucide-react';
import { ingestArticle } from '../lib/api';
import { useToast } from '../context/ToastContext';
import PageFlipLoader from './PageFlipLoader';

interface UrlInputBarProps {
  onIngestSuccess?: () => void;
  autoFocus?: boolean;
}

export default function UrlInputBar({ onIngestSuccess, autoFocus = false }: UrlInputBarProps) {
  const { toast } = useToast();
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'duplicate' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [resultTitle, setResultTitle] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    // Basic URL validation
    try {
      new URL(url);
    } catch {
      const msg = 'Please enter a valid absolute URL (e.g., https://example.com).';
      setStatus('error');
      setErrorMessage(msg);
      toast.error(msg, 'Invalid URL');
      return;
    }

    setStatus('loading');
    setErrorMessage('');
    setResultTitle('');

    try {
      const result = await ingestArticle(url.trim());
      setResultTitle(result.title || '');
      if (result.already_existed) {
        setStatus('duplicate');
        toast.warning(
          result.title
            ? `Already in your library: "${result.title.slice(0, 60)}${result.title.length > 60 ? '…' : ''}"`
            : 'This link is already in your library.'
        );
      } else {
        setStatus('success');
        const label = result.media_type === 'video' ? 'Video' : 'Article';
        toast.success(`${label} added to your library. AI summary processing.`, 'Ingested');
      }
      setUrl('');
      setTimeout(() => {
        setStatus('idle');
        if (!result.already_existed && onIngestSuccess) {
          onIngestSuccess();
        } else if (!result.already_existed) {
          window.location.reload();
        }
      }, 900);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to ingest URL.';
      setStatus('error');
      setErrorMessage(msg);
      toast.error(msg, 'Ingestion Failed');
    }
  };

  return (
    <div className="flex flex-col w-full">
      <form onSubmit={handleSubmit} className="relative flex items-center w-full border-b border-border hover:border-muted focus-within:border-accent transition-colors duration-200">
        <div className="absolute left-0 text-muted">
          <Link className="w-4 h-4" />
        </div>
        <input
          type="text"
          value={url}
          autoFocus={autoFocus}
          onChange={(e) => setUrl(e.target.value)}
          disabled={status === 'loading'}
          placeholder="Ingest URL (Web URL or YouTube)..."
          className="w-full pl-7 pr-24 py-2.5 bg-transparent text-foreground placeholder-muted focus:outline-none text-sm disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={status === 'loading' || !url.trim()}
          className="absolute right-0 px-3.5 py-1 text-body hover:text-accent font-bold rounded-lg text-xs flex items-center gap-1.5 transition-colors duration-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
        >
          {status === 'loading' ? (
            <>
              <PageFlipLoader size="xs" />
              <span>Ingesting</span>
            </>
          ) : status === 'success' ? (
            <>
              <Check className="w-3.5 h-3.5 text-success-text" />
              <span>Saved</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" />
              <span>Ingest</span>
            </>
          )}
        </button>
      </form>

      {status === 'loading' && (
        <div className="mt-3 mx-1 flex items-center px-3 py-2.5 bg-background border border-border rounded-xl animate-fadeIn">
          <PageFlipLoader size="sm" layout="horizontal" text="Extracting editorial text..." />
        </div>
      )}

      {status === 'error' && (
        <div className="mt-2 mx-1 flex items-start gap-2 px-3 py-2 bg-danger-bg border border-danger-border rounded-xl text-danger-text text-xs animate-fadeIn">
          <AlertCircle className="w-4 h-4 shrink-0 text-danger-text mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {status === 'success' && (
        <div className="mt-2 mx-1 flex items-center gap-2 px-3 py-2 bg-success-bg border border-success-border rounded-xl text-success-text text-xs animate-fadeIn">
          <Check className="w-4 h-4 shrink-0 text-success-text" />
          <span>Saved! AI summary processing in background.</span>
        </div>
      )}

      {status === 'duplicate' && (
        <div className="mt-2 mx-1 flex items-start gap-2 px-3 py-2 bg-warning-bg border border-warning-border rounded-xl text-warning-text text-xs animate-fadeIn">
          <AlertCircle className="w-4 h-4 shrink-0 text-warning-text mt-0.5" />
          <span>
            Already in your library{resultTitle ? `: "${resultTitle.slice(0, 50)}${resultTitle.length > 50 ? '…' : ''}"` : '.'}
          </span>
        </div>
      )}
    </div>
  );
}
