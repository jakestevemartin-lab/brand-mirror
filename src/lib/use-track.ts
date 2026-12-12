import { useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";

import { trackEvent, type TrackedEvent } from "@/lib/track.functions";

/** Fire-and-forget analytics. Never blocks or breaks the screen. */
export function useTrack() {
  const fn = useServerFn(trackEvent);
  return useCallback(
    (name: TrackedEvent, props?: Record<string, string>) => {
      void fn({ data: { name, props } }).catch(() => undefined);
    },
    [fn],
  );
}
