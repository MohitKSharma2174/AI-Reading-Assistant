'use client';

import React, { useEffect } from 'react';
import { AlertCircle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (!loading) onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={() => !loading && onCancel()}
      className="fixed inset-0 z-50 bg-backdrop backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-surface border border-border rounded-2xl p-6 shadow-2xl relative animate-scaleUp text-foreground"
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          aria-label="Close dialog"
          className="absolute top-4 right-4 p-1 hover:bg-foreground/5 rounded-lg text-muted hover:text-foreground transition-colors cursor-pointer disabled:opacity-40"
        >
          <X className="w-4 h-4 icon-close-rotate" />
        </button>

        <div className="flex items-start gap-3 mb-4 pr-6">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
              destructive
                ? 'bg-danger-bg border-danger-border text-danger-text'
                : 'bg-nav-active-bg border-accent/25 text-nav-active-text'
            }`}
          >
            <AlertCircle className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 id="confirm-dialog-title" className="font-serif font-bold text-base text-foreground leading-snug">
              {title}
            </h3>
            <p className="text-xs text-body mt-1.5 leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl border border-border text-xs font-semibold text-body hover:text-foreground hover:bg-foreground/5 transition-colors cursor-pointer disabled:opacity-40"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 ${
              destructive
                ? 'bg-danger-bg border border-danger-border text-danger-text hover:opacity-90'
                : 'bg-accent hover:bg-accent-hover text-accent-foreground'
            }`}
          >
            {loading ? 'Removing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
