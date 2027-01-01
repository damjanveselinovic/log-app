import { isValidLocation, isValidTakenAt, type PhotoLocation } from "@/lib/photos";

export type PhotoMetaRead = { takenAt: string | null; location: PhotoLocation | null };

const NONE: PhotoMetaRead = { takenAt: null, location: null };

/*
 * Reads when and where a photo was taken from its EXIF data, on the device and
 * BEFORE compression (re-encoding drops all metadata, which is what we want for
 * the stored file). exifr's "lite" build (~45 KB, JPEG and HEIC) is loaded the
 * first time photos are added.
 *
 * Note: iOS usually removes the location from photos picked in a web page,
 * unless "Options → Location" is switched on in the photo picker.
 */
export async function readPhotoMeta(file: Blob): Promise<PhotoMetaRead> {
  try {
    const { default: exifr } = await import("exifr/dist/lite.esm.mjs");
    const data = (await exifr.parse(file, {
      tiff: true,
      ifd0: false,
      ifd1: false,
      interop: false,
      xmp: false,
      exif: ["DateTimeOriginal", "CreateDate"],
      gps: true,
      // Raw "2026:03:12 14:05:33": the camera's wall-clock time, no time zone guessing.
      reviveValues: false,
    } as never)) as Record<string, unknown> | undefined;
    if (!data) return NONE;

    const raw = (data.DateTimeOriginal ?? data.CreateDate) as unknown;
    const takenAt = typeof raw === "string" ? raw.trim().replace(/^(\d{4}):(\d{2}):(\d{2})[ T]/, "$1-$2-$3T").slice(0, 19) : null;
    const lat = data.latitude;
    const lng = data.longitude;
    return {
      takenAt: isValidTakenAt(takenAt) ? takenAt : null,
      location: isValidLocation(lat, lng) ? { lat: lat as number, lng: lng as number } : null,
    };
  } catch {
    // Unreadable or no EXIF at all: the photo is still added, just without this.
    return NONE;
  }
}
