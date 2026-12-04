"use client";

import type { ToolId } from '@/lib/tool-limits';
import { toolVideo } from '@/lib/solutions-pages';
import ScrollClip from '@/components/marketing/ScrollClip';

/** A tool's 4:3 clip on Solutions, played as the visitor scrolls to it. */
export default function ToolVideo({ toolId }: { toolId: ToolId }) {
  const { src, poster } = toolVideo(toolId);
  return <ScrollClip src={src} poster={poster} width={960} height={720} />;
}
