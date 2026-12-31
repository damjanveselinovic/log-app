"use client";

import type { ReactNode } from "react";

/** Floating error message above the tab bar, with an optional action. */
export function ErrorToast({
  message,
  actionLabel,
  onAction,
}: {
  message: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div
      role="alert"
      className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+var(--nav-height)+0.75rem)] z-50 px-gutter animate-enter"
    >
      <div className="mx-auto flex max-w-page items-center gap-3 rounded-card bg-surface-2 py-3 pr-3 pl-4 shadow-[0_8px_30px_rgb(0_0_0/0.3)] ring-1 ring-danger/40">
        <span aria-hidden className="size-2 shrink-0 rounded-full bg-danger" />
        <p className="min-w-0 flex-1 text-subhead">{message}</p>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="h-9 shrink-0 rounded-full bg-danger px-4 text-subhead font-semibold text-white active:opacity-80"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
