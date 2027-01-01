import { PHOTO_MAX_BYTES, PHOTO_MAX_SIDE, PHOTO_QUALITY, THUMB_QUALITY, THUMB_SIDE } from "@/lib/photos";

/** Lower qualities to try if a photo comes out over the upload cap (very rare at 1600px). */
const FALLBACK_QUALITIES = [0.7, 0.55, 0.4];

/**
 * Prepares a photo on the device before upload:
 * - `photo`: longest side ≤ PHOTO_MAX_SIDE, re-encoded as JPEG
 * - `thumb`: a centered THUMB_SIDE square for grids (Year in Pixels, lists)
 * Re-encoding also drops EXIF metadata such as GPS location. Orientation is
 * applied first, so both are upright.
 */
export async function preparePhoto(file: Blob): Promise<{ photo: Blob; thumb: Blob }> {
  const source = await decode(file);
  try {
    const width = "naturalWidth" in source ? source.naturalWidth : source.width;
    const height = "naturalHeight" in source ? source.naturalHeight : source.height;
    if (!width || !height) throw new Error("Empty image");

    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(width, height));
    const encodePhoto = (quality: number) =>
      encode(Math.round(width * scale), Math.round(height * scale), quality, (ctx, w, h) =>
        ctx.drawImage(source, 0, 0, w, h),
      );
    let photo = await encodePhoto(PHOTO_QUALITY);
    for (const quality of FALLBACK_QUALITIES) {
      if (photo.size <= PHOTO_MAX_BYTES) break;
      photo = await encodePhoto(quality);
    }

    const side = Math.min(width, height);
    const thumbSide = Math.min(THUMB_SIDE, side);
    const thumb = await encode(thumbSide, thumbSide, THUMB_QUALITY, (ctx, w, h) =>
      ctx.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, w, h),
    );
    return { photo, thumb };
  } finally {
    if ("close" in source) source.close();
  }
}

async function encode(
  width: number,
  height: number,
  quality: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.imageSmoothingQuality = "high";
  draw(ctx, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("Couldn't encode the photo");
  return blob;
}

async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // Older Safari: fall back to an <img>, which applies EXIF orientation when drawn.
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}
