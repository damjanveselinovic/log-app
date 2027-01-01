"use client";

import dynamic from "next/dynamic";

/** The full-screen viewer, loaded the first time a photo is opened (not with the page). */
export const LazyPhotoViewer = dynamic(() => import("./PhotoViewer").then((m) => m.PhotoViewer), { ssr: false });
