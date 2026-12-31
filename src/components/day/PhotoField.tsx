"use client";

import { useEffect, useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { PlusIcon } from "@/components/ui/icons";
import { compressImage } from "@/lib/client/compress-image";
import { photoUrl } from "@/lib/photos";

type Status = { state: "idle" } | { state: "busy"; label: string } | { state: "error"; message: string };

/**
 * The day's photo (one per day). Compressed on the device, then uploaded right
 * away. If the upload fails, the compressed photo is kept in memory and shown
 * with a Retry button.
 */
export function PhotoField({ date, initialPhoto }: { date: string; initialPhoto: string | null }) {
  const [version, setVersion] = useState(initialPhoto);
  const [status, setStatus] = useState<Status>({ state: "idle" });
  // A photo that isn't uploaded yet, with a local URL to preview it.
  const [pendingState, setPendingState] = useState<{ blob: Blob; url: string } | null>(null);
  const pending = pendingState?.blob ?? null;
  const preview = pendingState?.url ?? null;
  const inputRef = useRef<HTMLInputElement>(null);

  // Always the current pending photo, also inside async handlers started earlier.
  const latest = useRef(pendingState);
  useEffect(() => {
    latest.current = pendingState;
  }, [pendingState]);
  // Free the preview's memory when leaving the page.
  useEffect(
    () => () => {
      if (latest.current) URL.revokeObjectURL(latest.current.url);
    },
    [],
  );

  const setPending = (blob: Blob | null) => {
    if (latest.current) URL.revokeObjectURL(latest.current.url);
    const next = blob ? { blob, url: URL.createObjectURL(blob) } : null;
    latest.current = next;
    setPendingState(next);
  };

  const upload = async (blob: Blob) => {
    setStatus({ state: "busy", label: "Uploading…" });
    try {
      const res = await fetch(`/api/photos/${date}`, {
        method: "POST",
        headers: { "Content-Type": "image/jpeg" },
        body: blob,
      });
      const body = (await res.json().catch(() => ({}))) as { photo?: string; error?: string };
      if (!res.ok || !body.photo) throw new Error(body.error ?? "The photo wasn't saved.");
      setVersion(body.photo);
      setPending(null);
      setStatus({ state: "idle" });
    } catch (err) {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      setStatus({
        state: "error",
        message: offline
          ? "You're offline. The photo is kept here until you retry."
          : `${err instanceof Error && err.message !== "Failed to fetch" ? err.message : "Couldn't reach the server."} Tap Retry.`,
      });
    }
  };

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setStatus({ state: "busy", label: "Preparing…" });
    let blob: Blob;
    try {
      blob = await compressImage(file);
    } catch {
      setStatus({ state: "error", message: "Couldn't read that image. Try a different photo." });
      return;
    }
    setPending(blob);
    await upload(blob);
  };

  const remove = async () => {
    if (pending) {
      setPending(null);
      setStatus({ state: "idle" });
      return;
    }
    if (!window.confirm("Remove this photo?")) return;
    setStatus({ state: "busy", label: "Removing…" });
    try {
      const res = await fetch(`/api/photos/${date}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setVersion(null);
      setStatus({ state: "idle" });
    } catch {
      setStatus({ state: "error", message: "Couldn't remove the photo. Check your connection." });
    }
  };

  const src = preview ?? (version ? photoUrl(date, version) : null);
  const busy = status.state === "busy";

  return (
    <div className="space-y-3 px-4 py-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          void choose(e.target.files?.[0]);
          e.target.value = ""; // allow picking the same file again
        }}
      />

      {src && (
        <div className="relative">
          {/* Authenticated, versioned URL (or a local preview): no next/image optimizer. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt="Photo of the day"
            className={`max-h-80 w-full rounded-control object-cover ${busy ? "opacity-60" : ""}`}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className={buttonClasses({ variant: "secondary", size: "sm" })}
        >
          {!src && <PlusIcon size={16} />}
          {src ? "Replace photo" : "Add photo"}
        </button>
        {src && (
          <Button variant="plain" size="sm" disabled={busy} onClick={() => void remove()} className="text-danger">
            Remove
          </Button>
        )}
        {busy && (
          <span role="status" className="text-footnote text-label-2">
            {status.label}
          </span>
        )}
      </div>

      {status.state === "error" && (
        <p role="alert" className="text-footnote text-danger">
          {status.message}{" "}
          {pending && (
            <button type="button" className="font-semibold underline" onClick={() => void upload(pending)}>
              Retry
            </button>
          )}
        </p>
      )}
    </div>
  );
}
