"use client";

import dynamic from "next/dynamic";

/** Black screen while the story's code loads. */
export function StoryPlaceholder() {
  return <div aria-busy="true" aria-label="Loading" className="fixed inset-0 z-[45] animate-fade bg-black" />;
}

/** The trip recap story, loaded (with the story player) only when it's opened. */
export const LazyTripRecap = dynamic(() => import("./TripRecapStory"), { ssr: false, loading: StoryPlaceholder });
