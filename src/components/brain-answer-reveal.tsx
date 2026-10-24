"use client";
import { useLayoutEffect, useRef, type ReactNode } from "react";

/** Reveals only a completed, verified answer. No partial Markdown or unverified tokens. */
export function BrainAnswerReveal({ animate, onComplete, children }: {
  animate: boolean;
  onComplete: () => void;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = root.current;
    if (!animate || !element) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const words = Array.from(element.querySelectorAll<HTMLElement>(".brain-answer-word"));
    if (motion.matches || !words.length) { onComplete(); return; }
    words.forEach(word => word.removeAttribute("data-revealed"));
    const interval = Math.min(30, 8000 / words.length);
    let next = 0;
    // Future words AND their empty containers stay out of layout, including list markers.
    const timer = window.setInterval(() => {
      words[next++].dataset.revealed = "true";
      if (next === words.length) {
        window.clearInterval(timer);
        onComplete();
      }
    }, interval);
    motion.addEventListener("change", onComplete);
    return () => {
      window.clearInterval(timer);
      motion.removeEventListener("change", onComplete);
    };
  }, [animate, onComplete]);
  return <div ref={root} className="brain-answer-reveal" data-revealing={animate || undefined}
    onFocusCapture={() => { if (animate) onComplete(); }}>{children}</div>;
}
