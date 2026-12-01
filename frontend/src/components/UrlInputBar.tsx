'use client';

import React, { useState } from 'react';
import { Link, Loader2, Plus, AlertCircle, Check } from 'lucide-react';
import { ingestArticle } from '../lib/api';

interface UrlInputBarProps {
  onIngestSuccess?: () => void;
}

export default function UrlInputBar({ onIngestSuccess }: UrlInputBarProps) {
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
      setStatus('error');
      setErrorMessage('Please enter a valid absolute URL (e.g., https://example.com).');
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
      } else {
        setStatus('success');
      }
      setUrl('');
      setTimeout(() => {
        setStatus('idle');
        if (!result.already_existed && onIngestSuccess) {
          onIngestSuccess();
        } else if (!result.already_existed) {
          window.location.reload();
        }
      }, 2200);
    } catch (err: unknown) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Failed to ingest URL.');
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
          onChange={(e) => setUrl(e.target.value)}
          disabled={status === 'loading'}
          placeholder="Ingest URL (Web URL or YouTube)..."
          className="w-full pl-7 pr-24 py-2.5 bg-transparent text-foreground placeholder-muted focus:outline-none text-sm disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={status === 'loading' || !url.trim()}
          className="absolute right-0 px-3.5 py-1 text-body hover:text-accent font-bold rounded-lg text-xs flex items-center gap-1 transition-colors duration-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
        >
          {status === 'loading' ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading
            </>
          ) : status === 'success' ? (
            <>
              <Check className="w-3.5 h-3.5 text-success-text" />
              Success
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" />
              Ingest
            </>
          )}
        </button>
      </form>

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
