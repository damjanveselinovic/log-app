"use client";

import { useEffect, useRef, useState } from "react";
import { LazyPhotoViewer as PhotoViewer } from "@/components/photos/LazyPhotoViewer";
import { buttonClasses } from "@/components/ui/Button";
import { MapPinIcon, PlusIcon, XIcon } from "@/components/ui/icons";
import { LocationSheet } from "@/components/photos/LocationSheet";
import { preparePhoto } from "@/lib/client/compress-image";
import { readPhotoMeta, type PhotoMetaRead } from "@/lib/client/photo-meta";
import { formatDayMonth } from "@/lib/dates";
import { hasLocation, PHOTOS_PER_DAY, photoUrl, type DayPhoto } from "@/lib/photos";

/** A photo picked on this device that isn't saved yet. */
type Upload = {
  key: number;
  photo: Blob;
  thumb: Blob;
  /** When and where it was taken, read from the original file before compression. */
  meta: PhotoMetaRead;
  preview: string;
  state: "uploading" | "error";
  message?: string;
};

let nextKey = 1;

/**
 * The day's photos. Each picked photo is prepared on the device (compressed
 * JPEG + square thumbnail, no metadata) and uploaded right away, one at a
 * time, with the capture time and location read from the original. A failed
 * upload stays in the grid, from memory, with Retry and Discard. Photos that
 * arrive without a location get one question for the whole batch.
 */
export function PhotosField({ date, initialPhotos }: { date: string; initialPhotos: DayPhoto[] }) {
  const [photos, setPhotos] = useState(initialPhotos);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  /** Photos to ask a location for, and why: right after adding them, or from "Add location". */
  const [asking, setAsking] = useState<number[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Free preview memory when leaving the page.
  const live = useRef(uploads);
  useEffect(() => {
    live.current = uploads;
  }, [uploads]);
  useEffect(() => () => live.current.forEach((u) => URL.revokeObjectURL(u.preview)), []);

  const room = PHOTOS_PER_DAY - photos.length - uploads.length;
  const patchUpload = (key: number, patch: Partial<Upload> | null) =>
    setUploads((list) =>
      patch === null ? list.filter((u) => u.key !== key) : list.map((u) => (u.key === key ? { ...u, ...patch } : u)),
    );

  const withoutLocation = photos.filter((p) => !hasLocation(p));
  const updatePhoto = (photo: DayPhoto) => setPhotos((list) => list.map((p) => (p.id === photo.id ? photo : p)));

  /** Uploads one photo. Returns the saved photo, or null if it failed (it stays in the grid to retry). */
  const send = async (upload: Upload): Promise<DayPhoto | null> => {
    patchUpload(upload.key, { state: "uploading", message: undefined });
    try {
      const form = new FormData();
      form.set("date", date);
      form.set("photo", upload.photo, "photo.jpg");
      form.set("thumb", upload.thumb, "thumb.jpg");
      if (upload.meta.takenAt) form.set("takenAt", upload.meta.takenAt);
      if (upload.meta.location) {
        form.set("lat", String(upload.meta.location.lat));
        form.set("lng", String(upload.meta.location.lng));
      }
      const res = await fetch("/api/photos", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { photo?: DayPhoto; error?: string };
      if (!res.ok || !body.photo) throw new Error(body.error ?? "The photo wasn't saved.");
      const saved = body.photo;
      setPhotos((list) => [...list, saved]);
      URL.revokeObjectURL(upload.preview);
      patchUpload(upload.key, null);
      return saved;
    } catch (err) {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      patchUpload(upload.key, {
        state: "error",
        message: offline
          ? "You're offline."
          : err instanceof Error && err.message !== "Failed to fetch"
            ? err.message
            : "Couldn't reach the server.",
      });
      return null;
    }
  };

  /** Retry from the grid; a photo saved now without a location gets the question too. */
  const retry = async (upload: Upload) => {
    const saved = await send(upload);
    if (saved && !hasLocation(saved)) setAsking([saved.id]);
  };

  const choose = async (files: File[]) => {
    setError(null);
    const picked = files.slice(0, Math.max(0, room));
    if (files.length > picked.length) {
      setError(`A day can hold up to ${PHOTOS_PER_DAY} photos, so ${files.length - picked.length} weren't added.`);
    }
    setPreparing(true);
    const missing: number[] = [];
    // Prepare and upload in order, one at a time (phones have little memory to spare).
    for (const file of picked) {
      let prepared: { photo: Blob; thumb: Blob };
      // Metadata first: compression drops it (as it should, for the stored file).
      const meta = await readPhotoMeta(file);
      try {
        prepared = await preparePhoto(file);
      } catch {
        setError("Couldn't read one of those images. Try a different photo.");
        continue;
      }
      const upload: Upload = {
        key: nextKey++,
        ...prepared,
        meta,
        preview: URL.createObjectURL(prepared.thumb),
        state: "uploading",
      };
      setUploads((list) => [...list, upload]);
      const saved = await send(upload);
      if (saved && !hasLocation(saved)) missing.push(saved.id);
    }
    setPreparing(false);
    // One question for the whole batch.
    if (missing.length) setAsking(missing);
  };

  const remove = async (photo: DayPhoto) => {
    if (!window.confirm("Remove this photo?")) return;
    setError(null);
    setRemoving(photo.id);
    try {
      const res = await fetch(`/api/photos/${photo.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setPhotos((list) => list.filter((p) => p.id !== photo.id));
    } catch {
      setError("Couldn't remove the photo. Check your connection.");
    } finally {
      setRemoving(null);
    }
  };

  const discard = (upload: Upload) => {
    URL.revokeObjectURL(upload.preview);
    patchUpload(upload.key, null);
  };

  const tile = "relative aspect-square overflow-hidden rounded-[0.625rem] bg-fill";
  const cornerButton =
    "absolute top-0 right-0 flex size-11 items-start justify-end p-1.5 transition active:scale-90";
  const cornerDot = "flex size-6 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm";

  return (
    <div className="space-y-3 px-4 py-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          void choose([...(e.target.files ?? [])]);
          e.target.value = ""; // allow picking the same files again
        }}
      />

      {(photos.length > 0 || uploads.length > 0) && (
        <ul className="grid grid-cols-3 gap-1.5">
          {photos.map((photo, i) => (
            <li key={photo.id} className={tile}>
              <button
                type="button"
                onClick={() => setViewing(i)}
                aria-label={`Open photo ${i + 1} of ${photos.length}`}
                className="block size-full"
              >
                {/* Authenticated, never-changing URL: no next/image optimizer. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoUrl(photo, "thumb")}
                  alt=""
                  className={`size-full object-cover transition-opacity ${removing === photo.id ? "opacity-40" : ""}`}
                />
              </button>
              <button
                type="button"
                aria-label={`Remove photo ${i + 1}`}
                disabled={removing !== null}
                onClick={() => void remove(photo)}
                className={cornerButton}
              >
                <span className={cornerDot}>
                  <XIcon size={13} strokeWidth={2.6} />
                </span>
              </button>
            </li>
          ))}
          {uploads.map((upload) => (
            <li key={upload.key} className={tile}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={upload.preview} alt="" className="size-full object-cover opacity-60" />
              {upload.state === "uploading" ? (
                <span role="status" className="absolute inset-0 flex items-center justify-center">
                  <span className="size-6 animate-spin rounded-full border-[2.5px] border-white/40 border-t-white" />
                  <span className="sr-only">Uploading…</span>
                </span>
              ) : (
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/45 p-1 text-center">
                  <button
                    type="button"
                    onClick={() => void retry(upload)}
                    className="min-h-9 rounded-full bg-white px-3 text-footnote font-semibold text-black active:scale-95"
                  >
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={() => discard(upload)}
                    className="min-h-8 px-2 text-caption font-medium text-white active:opacity-60"
                  >
                    Discard
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {room > 0 && (
          <button
            type="button"
            disabled={preparing}
            onClick={() => inputRef.current?.click()}
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            <PlusIcon size={16} />
            {photos.length + uploads.length > 0 ? "Add more" : "Add photos"}
          </button>
        )}
        {photos.length + uploads.length > 0 && (
          <span className="text-footnote text-label-2 tabular-nums">
            {photos.length + uploads.length} of {PHOTOS_PER_DAY}
          </span>
        )}
        {withoutLocation.length > 0 && !preparing && (
          <button
            type="button"
            onClick={() => setAsking(withoutLocation.map((p) => p.id))}
            className="ml-auto flex min-h-9 items-center gap-1 text-footnote font-medium text-accent active:opacity-60"
          >
            <MapPinIcon size={15} strokeWidth={2} />
            {photos.length === 1
              ? "Add location"
              : `Add location to ${withoutLocation.length} ${withoutLocation.length === 1 ? "photo" : "photos"}`}
          </button>
        )}
      </div>

      {(error || uploads.some((u) => u.state === "error")) && (
        <p role="alert" className="text-footnote text-danger">
          {error ?? `${uploads.find((u) => u.state === "error")?.message} The photo is kept here until you retry.`}
        </p>
      )}

      {viewing !== null && (
        <PhotoViewer
          photos={photos}
          start={viewing}
          label={`Photos from ${formatDayMonth(date)}`}
          onClose={() => setViewing(null)}
          onPhotoChange={updatePhoto}
        />
      )}

      {asking && (
        <LocationSheet
          ids={asking}
          mode="missing"
          onClose={() => setAsking(null)}
          onSaved={(location) =>
            setPhotos((list) =>
              list.map((p) => (asking.includes(p.id) ? { ...p, lat: location?.lat ?? null, lng: location?.lng ?? null } : p)),
            )
          }
        />
      )}
    </div>
  );
}
