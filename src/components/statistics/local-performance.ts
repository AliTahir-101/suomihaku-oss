"use client";
import { useEffect } from "react";
/** Opt-in localhost diagnostics. No telemetry leaves the browser. */
export function useLocalStatisticsPerformance() {
  useEffect(() => {
    if (
      !["localhost", "127.0.0.1"].includes(location.hostname) ||
      new URLSearchParams(location.search).get("profile") !== "1"
    )
      return;
    let frame = 0,
      timer: ReturnType<typeof setTimeout> | undefined;
    let observer: PerformanceObserver | undefined;
    const measure = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      observer?.disconnect();
      const start = performance.now();
      let previous = start,
        maxFrame = 0,
        longTasks = 0,
        longTaskMs = 0;
      if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
        observer = new PerformanceObserver((entries) => {
          for (const entry of entries.getEntries()) {
            longTasks++;
            longTaskMs += entry.duration;
          }
        });
        observer.observe({ type: "longtask" });
      }
      const tick = (now: number) => {
        maxFrame = Math.max(maxFrame, now - previous);
        previous = now;
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      timer = setTimeout(() => {
        cancelAnimationFrame(frame);
        observer?.disconnect();
        const requests = performance
          .getEntriesByType("resource")
          .filter((e) => e.startTime >= start);
        console.info(
          "[statistics-perf]",
          JSON.stringify({
            maxFrameMs: Math.round(maxFrame),
            longTasks,
            longTaskMs: Math.round(longTaskMs),
            requests: requests.length,
          }),
        );
      }, 2500);
    };
    window.addEventListener("statistics-filter-change", measure);
    return () => {
      window.removeEventListener("statistics-filter-change", measure);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      observer?.disconnect();
    };
  }, []);
}
