"use client";

import dynamic from "next/dynamic";

/** The photo map, loaded (with MapLibre) only when it's shown. */
export const LazyPhotoMap = dynamic(() => import("./PhotoMap"), {
  ssr: false,
  loading: () => <div aria-busy="true" aria-label="Loading map" className="size-full animate-fade bg-fill" />,
});

/** The full-screen place picker, loaded only when it's opened. */
export const LazyMapPicker = dynamic(() => import("./MapPicker"), { ssr: false });
