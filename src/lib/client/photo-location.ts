import type { LocationSource, PhotoLocation } from "@/lib/photos";

/** Sets (or, with null, removes) the location of some photos. Throws a readable message on failure. */
export async function savePhotoLocation(
  ids: number[],
  location: PhotoLocation | null,
  source: LocationSource = "map",
): Promise<PhotoLocation | null> {
  let res: Response;
  try {
    res = await fetch("/api/photos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, location, source }),
    });
  } catch {
    throw new Error(navigator.onLine ? "Couldn't reach the server." : "You're offline.");
  }
  const body = (await res.json().catch(() => ({}))) as { location?: PhotoLocation | null; error?: string };
  if (!res.ok) throw new Error(body.error ?? "Couldn't save the location.");
  if (location) rememberPlace(body.location ?? location);
  return body.location ?? null;
}

/** The device's current position (asks for permission the first time). */
export function currentPosition(): Promise<PhotoLocation> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("This device can't share its location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? "Location access is off. Allow it for this site in Settings → Privacy → Location Services, or choose on the map."
              : "Couldn't find your location. Try again, or choose on the map.",
          ),
        ),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  });
}

const LAST_PLACE = "log:last-place";

/** Where the map picker starts next time: the last place you chose (kept on this device only). */
export function rememberPlace(location: PhotoLocation) {
  try {
    localStorage.setItem(LAST_PLACE, JSON.stringify(location));
  } catch {}
}

export function lastPlace(): PhotoLocation | null {
  try {
    const value = JSON.parse(localStorage.getItem(LAST_PLACE) ?? "null") as PhotoLocation | null;
    return value && typeof value.lat === "number" && typeof value.lng === "number" ? value : null;
  } catch {
    return null;
  }
}
