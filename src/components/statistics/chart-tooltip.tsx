"use client";
import { useTranslation } from "@/components/language-provider";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
type Detail = { name: string; metric: string; value: string; year: string };
/** Shared pointer, keyboard and touch details; exact tables remain available. */
export function ChartTooltip({
  children,
  describe,
  details,
  floating = false,
  selector = "[data-point]",
}: {
  children: ReactNode;
  describe?: (code: string) => Detail;
  details?: Record<string, Detail>;
  floating?: boolean;
  selector?: string;
}) {
  const tr = useTranslation();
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
    if (active?.target === element) return;
    if (!floating) {
      setActive({ code, target: element, x: 0, y: 0 });
      return;
    }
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
  const detail = active
    ? (describe?.(active.code) ?? details?.[active.code])
    : null;
  return (
    <div
      ref={root}
      onKeyDownCapture={(event) => {
        if (event.key === "Escape" && active) {
          dismissed.current = active.target;
          setActive(null);
        }
      }}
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
      {floating && children}
      <div className={floating ? undefined : "chart-detail-slot"}>
        {!floating && !active && (
          <p className="chart-detail-hint">
            {tr("Hover, tap or focus a chart value to see details.")}
          </p>
        )}
        {active && detail && (
          <div
            id={id}
            role="tooltip"
            className={
              floating ? "map-tooltip" : "map-tooltip chart-tooltip-docked"
            }
            style={floating ? { left: active.x, top: active.y } : undefined}
          >
            <strong>{detail.name}</strong>
            <span>
              {detail.metric} · {detail.year}
            </span>
            <b>{detail.value}</b>
          </div>
        )}
      </div>
      {!floating && children}
    </div>
  );
}
