"use client";

import dynamic from "next/dynamic";
import { ScorePanelSkeleton } from "./Skeleton";

/**
 * "Test with new sensor rows" sits below the fold on the dashboard and the model page, so its
 * code (CSV parsing included) ships as its own chunk. It is still server-rendered, so a first
 * visit paints the real panel; the skeleton only shows when a client-side visit gets here
 * before the chunk does.
 */
export const LazyScorePanel = dynamic(() => import("./ScorePanel").then((m) => m.ScorePanel), {
  loading: () => <ScorePanelSkeleton />,
});
