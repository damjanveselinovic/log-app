// exifr's "lite" build (JPEG + HEIC, EXIF/GPS) has the same API as the package's main entry.
declare module "exifr/dist/lite.esm.mjs" {
  const exifr: typeof import("exifr");
  export default exifr;
}
