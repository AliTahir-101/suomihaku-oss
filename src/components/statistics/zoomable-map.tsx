"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useMemo,
  type ReactNode,
} from "react";
import { SectionLoading } from "@/components/section-loading";
import { useTranslation } from "@/components/language-provider";
import {
  boundMap,
  wantsMapWheel,
  mapHome,
  mapWidth,
  mapHeight,
  zoomMap,
  type MapView,
} from "@/lib/statistics/map-viewport";
export function ZoomableMap({
  children,
  busy = false,
}: {
  busy?: boolean;
  children: (scale: number) => ReactNode;
}) {
  const tr = useTranslation(),
    hint = useId();
  const [touchNavigation, setTouchNavigation] = useState(false);
  const [view, setView] = useState(mapHome);
  const content = useMemo(() => children(view.scale), [children, view.scale]);
  const current = useRef(mapHome),
    svg = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef({ x: 0, y: 0 }),
    moved = useRef(false);
  const frame = useRef<number | null>(null);
  function update(next: MapView) {
    current.current = boundMap(next);
    if (frame.current === null)
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        setView(current.current);
      });
  }
  function point(x: number, y: number) {
    const matrix = svg.current?.getScreenCTM();
    return matrix ? new DOMPoint(x, y).matrixTransform(matrix.inverse()) : null;
  }
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      if (!wantsMapWheel(event)) return;
      event.preventDefault();
      const anchor = point(event.clientX, event.clientY);
      if (!anchor) return;
      const delta =
        event.deltaY *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1);
      update(
        zoomMap(
          current.current,
          Math.exp(-Math.max(-200, Math.min(200, delta)) * 0.0015),
          anchor,
        ),
      );
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => {
      element.removeEventListener("wheel", wheel);
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, []);
  return (
    <div className="zoomable-map">
      <div className="map-canvas" aria-busy={busy}>
        {busy && (
          <div className="map-loading-overlay">
            <SectionLoading kind="map" />
          </div>
        )}
        <svg
          ref={svg}
          className="finland-map"
          style={{ touchAction: touchNavigation ? "none" : "pan-y pinch-zoom" }}
          viewBox={`${view.x} ${view.y} ${mapWidth / view.scale} ${mapHeight / view.scale}`}
          tabIndex={0}
          role="group"
          aria-label={tr("Interactive municipality map")}
          aria-describedby={hint}
          onKeyDown={(event) => {
            const v = current.current,
              step = 45 / v.scale;
            if (
              [
                "+",
                "=",
                "-",
                "ArrowLeft",
                "ArrowRight",
                "ArrowUp",
                "ArrowDown",
                "Home",
              ].includes(event.key)
            )
              event.preventDefault();
            if (event.key === "+" || event.key === "=") update(zoomMap(v, 1.4));
            if (event.key === "-") update(zoomMap(v, 1 / 1.4));
            if (event.key === "Home") update(mapHome);
            if (event.key === "ArrowLeft") update({ ...v, x: v.x - step });
            if (event.key === "ArrowRight") update({ ...v, x: v.x + step });
            if (event.key === "ArrowUp") update({ ...v, y: v.y - step });
            if (event.key === "ArrowDown") update({ ...v, y: v.y + step });
          }}
          onPointerDown={(event) => {
            if (busy || event.button !== 0) return;
            moved.current = false;
            if (event.pointerType === "touch" && !touchNavigation) return;
            if (!pointers.current.size) {
              start.current = { x: event.clientX, y: event.clientY };
              moved.current = false;
            }
            pointers.current.set(event.pointerId, {
              x: event.clientX,
              y: event.clientY,
            });
          }}
          onPointerMove={(event) => {
            const previous = pointers.current.get(event.pointerId);
            if (!previous) return;
            const next = { x: event.clientX, y: event.clientY };
            const other = [...pointers.current.entries()].find(
              ([id]) => id !== event.pointerId,
            )?.[1];
            if (
              Math.hypot(next.x - start.current.x, next.y - start.current.y) >
                5 ||
              other
            )
              moved.current = true;
            if (!moved.current) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            const matrix = svg.current?.getScreenCTM();
            if (!matrix) return;
            let v = current.current;
            if (other) {
              const oldDistance = Math.hypot(
                  previous.x - other.x,
                  previous.y - other.y,
                ),
                newDistance = Math.hypot(next.x - other.x, next.y - other.y);
              const anchor = point(
                (previous.x + other.x) / 2,
                (previous.y + other.y) / 2,
              );
              if (anchor && oldDistance > 0)
                v = zoomMap(v, newDistance / oldDistance, anchor);
            }
            const ratio = other ? 2 : 1;
            update({
              ...v,
              x: v.x - (next.x - previous.x) / matrix.a / ratio,
              y: v.y - (next.y - previous.y) / matrix.d / ratio,
            });
            pointers.current.set(event.pointerId, next);
          }}
          onPointerUp={(event) => {
            pointers.current.delete(event.pointerId);
            if (event.currentTarget.hasPointerCapture(event.pointerId))
              event.currentTarget.releasePointerCapture(event.pointerId);
          }}
          onPointerCancel={(event) => {
            pointers.current.delete(event.pointerId);
            moved.current = true;
          }}
          onPointerLeave={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId))
              pointers.current.delete(event.pointerId);
          }}
          onClickCapture={(event) => {
            if (moved.current || busy) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
        >
          {content}
        </svg>
      </div>
      <div
        className="map-zoom-controls"
        role="group"
        aria-label={tr("Map navigation")}
      >
        <button
          type="button"
          aria-label={tr("Zoom in")}
          disabled={view.scale >= 16}
          onClick={() => update(zoomMap(current.current, 1.4))}
        >
          +
        </button>
        <span aria-live="polite">{Math.round(view.scale * 100)}%</span>
        <button
          type="button"
          aria-label={tr("Zoom out")}
          disabled={view.scale <= 1}
          onClick={() => update(zoomMap(current.current, 1 / 1.4))}
        >
          −
        </button>
        <button type="button" onClick={() => update(mapHome)}>
          {tr("Reset map")}
        </button>
        <button
          type="button"
          className="map-touch-toggle"
          aria-pressed={touchNavigation}
          onClick={() => {
            pointers.current.clear();
            moved.current = false;
            setTouchNavigation(!touchNavigation);
          }}
        >
          {tr(touchNavigation ? "Finish moving map" : "Move map with touch")}
        </button>
      </div>
      <p id={hint} className="chart-description">
        {tr(
          "Scroll to move down the page. Hold Ctrl or ⌘ while scrolling to zoom the map, or use + / −. Drag with a mouse to move the map. On touch screens, enable Move map with touch to drag or pinch; finish to scroll the page again. Arrow keys move the focused map; Home resets it.",
        )}
      </p>
    </div>
  );
}
