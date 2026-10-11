"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { Core, NodeSingular, LayoutOptions } from "cytoscape";
import {
  networkGroups,
  type NetworkNode,
  type connectedGraph,
  type NetworkKind,
} from "@/lib/statistics/connected";
export type NetworkController = {
  zoom: (factor: number) => void;
  fit: () => void;
  layout: (repulsion: number, length: number) => void;
};
export function ForceNetwork({
  model,
  selected,
  onSelect,
  visible,
  query,
  controller,
}: {
  model: ReturnType<typeof connectedGraph>;
  selected: string;
  onSelect: (node: NetworkNode) => void;
  visible: NetworkKind[];
  query: string;
  controller: RefObject<NetworkController | null>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const core = useRef<Core | null>(null);
  const saved = useRef<{
    positions: Map<string, { x: number; y: number }>;
    zoom: number;
    pan: { x: number; y: number };
  } | null>(null);
  const [generation, setGeneration] = useState(0);
  const [status, setStatus] = useState("Preparing network…");
  const [hover, setHover] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let resize: ResizeObserver | undefined;
    const nodes = new Map(model.nodes.map((n) => [n.id, n]));
    void import("cytoscape")
      .then(({ default: cytoscape }) => {
        if (cancelled || !host.current) return;
        const previous = saved.current;
        const cy = cytoscape({
          container: host.current,
          pixelRatio: 1,
          minZoom: 0.1,
          maxZoom: 8,
          wheelSensitivity: 0.2,
          elements: [
            ...model.nodes.map((n, i) => ({
              data: {
                id: n.id,
                label:
                  n.label.length > 72 ? n.label.slice(0, 69) + "…" : n.label,
                kind: n.kind,
                color: networkGroups.find((g) => g.kind === n.kind)!.color,
                size:
                  n.kind === "place"
                    ? 5
                    : n.kind === "observation"
                      ? 3.5
                      : n.kind === "region"
                        ? 10
                        : 8,
              },
              position: previous?.positions.get(n.id) ?? {
                x: Math.sqrt(i + 1) * 24 * Math.cos(i * 2.39996),
                y: Math.sqrt(i + 1) * 24 * Math.sin(i * 2.39996),
              },
            })),
            ...model.edges.map((e) => ({ data: e })),
          ],
          style: [
            {
              selector: "node",
              style: {
                "background-color": "data(color)",
                width: "data(size)",
                height: "data(size)",
                label: "",
                "font-size": 12,
                color: "#e8eff5",
                "text-valign": "bottom",
                "text-margin-y": 7,
                "text-background-color": "#080d14",
                "text-background-opacity": 0.9,
                "text-background-padding": "3px",
                "text-wrap": "wrap",
                "text-max-width": "160px",
              },
            },
            {
              selector: "edge",
              style: {
                width: 0.55,
                "line-color": "#8496a8",
                opacity: 0.21,
                "curve-style": "haystack",
              },
            },
            {
              selector: ".focused",
              style: {
                "border-width": 2,
                "border-color": "#ffffff",
                label: "data(label)",
                "z-index": 10,
              },
            },
            {
              selector: ".neighbor",
              style: { "border-width": 1, "border-color": "#aec4d5" },
            },
            {
              selector: "edge.connected",
              style: { width: 1.5, opacity: 0.85, "line-color": "#72d6ee" },
            },
            {
              selector: ".hovered",
              style: { label: "data(label)", "z-index": 20 },
            },
            { selector: ".filtered", style: { display: "none" } },
            { selector: ".search-dim", style: { opacity: 0.12 } },
          ],
          layout: { name: "preset", fit: false },
        });
        core.current = cy;
        const arrange = (repulsion: number, length: number) => {
          cy.layout({
            name: "cose",
            animate: false,
            randomize: false,
            fit: true,
            padding: 45,
            nodeRepulsion: repulsion,
            idealEdgeLength: length,
            gravity: 0.8,
            numIter: 400,
            initialTemp: 120,
            coolingFactor: 0.94,
            minTemp: 1,
            nodeDimensionsIncludeLabels: false,
          } as LayoutOptions).run();
        };
        if (previous) {
          cy.zoom(previous.zoom);
          cy.pan(previous.pan);
        } else arrange(9000, 60);
        controller.current = {
          zoom: (factor) => {
            cy.zoom({
              level: Math.max(0.1, Math.min(8, cy.zoom() * factor)),
              renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
            });
          },
          fit: () => {
            cy.fit(cy.elements(":visible"), 40);
          },
          layout: arrange,
        };
        cy.on("tap", "node", (event) => {
          const node = nodes.get((event.target as NodeSingular).id());
          if (node) onSelect(node);
        });
        cy.on("mouseover", "node", (event) => {
          const node = event.target as NodeSingular;
          node.addClass("hovered");
          setHover(nodes.get(node.id())?.label ?? null);
        });
        cy.on("mouseout", "node", (event) => {
          (event.target as NodeSingular).removeClass("hovered");
          setHover(null);
        });
        resize = new ResizeObserver(() => cy.resize());
        resize.observe(host.current);
        setStatus("Network ready");
        setGeneration((g) => g + 1);
      })
      .catch(() => {
        if (!cancelled)
          setStatus(
            "Network unavailable. Use the searchable node list and data table.",
          );
      });
    return () => {
      cancelled = true;
      resize?.disconnect();
      if (core.current) {
        const cy = core.current;
        saved.current = {
          positions: new Map(cy.nodes().map((n) => [n.id(), n.position()])),
          zoom: cy.zoom(),
          pan: cy.pan(),
        };
        cy.destroy();
        core.current = null;
      }
      controller.current = null;
    };
  }, [model, onSelect, controller]);
  useEffect(() => {
    const cy = core.current;
    if (!cy) return;
    cy.batch(() => {
      cy.elements().removeClass(
        "focused neighbor connected filtered search-dim",
      );
      const hidden = new Set(
        model.nodes.filter((n) => !visible.includes(n.kind)).map((n) => n.id),
      );
      cy.nodes().forEach((n) => {
        if (hidden.has(n.id())) n.addClass("filtered");
      });
      cy.edges().forEach((e) => {
        if (hidden.has(e.source().id()) || hidden.has(e.target().id()))
          e.addClass("filtered");
      });
      const active = cy.getElementById(selected);
      active.addClass("focused");
      active.neighborhood("node").addClass("neighbor");
      active.connectedEdges().addClass("connected");
      if (query.trim()) {
        const matches = new Set(
          model.nodes
            .filter((n) =>
              n.label
                .toLocaleLowerCase()
                .includes(query.trim().toLocaleLowerCase()),
            )
            .map((n) => n.id),
        );
        cy.nodes().forEach((n) => {
          if (!matches.has(n.id())) n.addClass("search-dim");
        });
      }
    });
  }, [model, selected, visible, query, generation]);
  return (
    <section
      className="network-canvas-shell"
      aria-label="Interactive connections"
    >
      <div
        className="network-canvas"
        ref={host}
        role="img"
        aria-label="Finland relationship network. Drag nodes, pan the background, or zoom. Use the node selector for keyboard access."
        tabIndex={0}
        data-node-count={model.nodes.length}
        data-edge-count={model.edges.length}
        data-ready={status === "Network ready"}
        onKeyDown={(event) => {
          const cy = core.current;
          if (!cy) return;
          const offsets: Record<string, { x: number; y: number }> = {
            ArrowLeft: { x: 40, y: 0 },
            ArrowRight: { x: -40, y: 0 },
            ArrowUp: { x: 0, y: 40 },
            ArrowDown: { x: 0, y: -40 },
          };
          if (offsets[event.key]) {
            event.preventDefault();
            cy.panBy(offsets[event.key]);
          }
          if (event.key === "+" || event.key === "=")
            controller.current?.zoom(1.25);
          if (event.key === "-") controller.current?.zoom(0.8);
          if (event.key === "Escape") controller.current?.fit();
        }}
      />
      <div className="network-caption">
        <span role="status">{hover ?? status}</span>
        <span>
          {model.nodes.filter((n) => visible.includes(n.kind)).length} visible
          nodes · {model.edges.length} total connections
        </span>
      </div>
      <div className="network-navigation">
        <span>Drag to explore · Scroll or pinch to zoom</span>
        <div>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => controller.current?.zoom(0.8)}
          >
            −
          </button>
          <button
            type="button"
            aria-label="Fit network"
            onClick={() => controller.current?.fit()}
          >
            Fit
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => controller.current?.zoom(1.25)}
          >
            +
          </button>
        </div>
      </div>
    </section>
  );
}
