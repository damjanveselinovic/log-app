"use client";

import dynamic from "next/dynamic";
import { StoryPlaceholder } from "@/components/trips/LazyTripRecap";

/** Log Wrapped, loaded (with the story player) only when it's opened. */
export const LazyWrapped = dynamic(() => import("./WrappedStory"), { ssr: false, loading: StoryPlaceholder });