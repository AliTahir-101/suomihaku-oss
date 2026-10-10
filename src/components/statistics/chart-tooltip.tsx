"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
type Detail = { name: string; metric: string; value: string; year: string };
/** Shared pointer, keyboard and touch details; exact tables remain available. */
export function ChartTooltip({
  children,
  describe,
  selector = "[data-point]",
}: {
  children: ReactNode;
  describe: (code: string) => Detail;
  selector?: string;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const dismissed = useRef<Element | null>(null);
  const [active, setActive] = useState<{
    code: string;
    x: number;
    y: number;
    target: Element;
  } | null>(null);
  useEffect(() => {
    if (!active) return;
    active.target.setAttribute("aria-describedby", id);
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismissed.current = active.target;
        setActive(null);
      }
    };
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setActive(null);
    };
    window.addEventListener("keydown", dismiss);
    window.addEventListener("pointerdown", outside);
    return () => {
      active.target.removeAttribute("aria-describedby");
      window.removeEventListener("keydown", dismiss);
      window.removeEventListener("pointerdown", outside);
    };
  }, [active, id]);
  function show(target: EventTarget, explicit = false) {
    const element = target instanceof Element ? target.closest(selector) : null;
    const code =
      element?.getAttribute("data-point") ?? element?.getAttribute("data-area");
    if (!element || !code || !root.current) return;
    if (!explicit && dismissed.current === element) return;
    dismissed.current = null;
    const bounds = root.current.getBoundingClientRect(),
      anchor = element.getBoundingClientRect();
    setActive({
      code,
      target: element,
      x: Math.max(
        0,
        Math.min(anchor.right - bounds.left + 12, bounds.width - 240),
      ),
      y: Math.max(
        0,
        Math.min(
          anchor.top - bounds.top + anchor.height / 2 + 12,
          bounds.height - 100,
        ),
      ),
    });
  }
  const detail = active ? describe(active.code) : null;
  return (
    <div
      ref={root}
      className="map-interaction chart-interaction"
      onPointerOver={(event) => {
        if (event.pointerType !== "touch") show(event.target);
      }}
      onPointerLeave={() => {
        dismissed.current = null;
        setActive(null);
      }}
      onFocus={(event) => show(event.target, true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setActive(null);
      }}
      onClick={(event) => show(event.target, true)}
    >
      {children}
      {active && detail && (
        <div
          id={id}
          role="tooltip"
          className="map-tooltip"
          style={{ left: active.x, top: active.y }}
        >
          <strong>{detail.name}</strong>
          <span>
            {detail.metric} · {detail.year}
          </span>
          <b>{detail.value}</b>
        </div>
      )}
    </div>
  );
}
