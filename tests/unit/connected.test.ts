import { test } from "node:test";
import assert from "node:assert/strict";
import {
  connectedGraph,
  type ConnectedData,
} from "../../src/lib/statistics/connected";
void test("connected graph caps service examples and every edge has a real endpoint", () => {
  const data: ConnectedData = {
    area: "KU091",
    name: "Helsinki",
    mode: "fixture",
    metrics: [],
    serviceCount: 20,
    serviceUpdated: null,
    services: Array.from({ length: 20 }, (_, i) => ({
      id: "service:" + i,
      name: "Service " + i,
      language: "fi",
      url: "https://www.suomi.fi",
      organization: null,
      channels: [],
    })),
  };
  const graph = connectedGraph(data, []);
  assert.equal(graph.nodes.filter((n) => n.kind === "service").length, 5);
  const ids = new Set(graph.nodes.map((n) => n.id));
  assert.equal(ids.size, graph.nodes.length);
  for (const edge of graph.edges) {
    assert.ok(ids.has(edge.source));
    assert.ok(ids.has(edge.target));
  }
  assert.equal(
    connectedGraph({ ...data, services: [] }, []).nodes.some(
      (n) => n.kind === "service",
    ),
    false,
  );
});
void test("network preserves missing values and uses actual regional relationships", () => {
  const data: ConnectedData = {
    area: "KU091",
    name: "Helsinki",
    mode: "fixture",
    publishedAreas: ["KU091"],
    serviceCount: null,
    serviceUpdated: null,
    services: [],
    metrics: [
      {
        id: "population",
        label: "Residents",
        unit: "residents",
        group: "population",
        source: "https://stat.fi",
        updated: "2026-01-01",
        values: [
          { year: "2024", value: null },
          { year: "2025", value: 0 },
        ],
      },
    ],
  };
  const graph = connectedGraph(data, [
    {
      code: "KU091",
      name: "Helsinki",
      regionCode: "01",
      regionName: "Uusimaa",
    },
  ]);
  assert.equal(graph.nodes.filter((n) => n.kind === "observation").length, 1);
  assert.equal(graph.nodes.find((n) => n.kind === "observation")?.year, "2025");
  assert.ok(
    graph.edges.some(
      (e) => e.source === "region:01" && e.target === "place:KU091",
    ),
  );
  assert.ok(
    graph.edges.some(
      (e) => e.source === "source:statfin" && e.target === "place:KU091",
    ),
  );
  assert.equal(new Set(graph.edges.map((e) => e.id)).size, graph.edges.length);
});

void test("network bounds annual series and deduplicates shared provider entities", () => {
  const shared = { id: "shared", name: "Shared channel", type: "WebPage" };
  const data: ConnectedData = {
    area: "KU000",
    name: "Example",
    mode: "fixture",
    metrics: Array.from({ length: 12 }, (_, i) => ({
      id: "measure:" + i,
      label: "Measure",
      unit: "residents",
      group: "population",
      source: "https://stat.fi",
      updated: "2026-01-01",
      values: Array.from({ length: 10 }, (_, y) => ({
        year: String(2016 + y),
        value: y,
      })),
    })),
    services: Array.from({ length: 10 }, (_, i) => ({
      id: "service:" + i,
      name: "Service",
      language: "fi",
      url: "https://www.suomi.fi",
      organization: "Publisher",
      organizationId: "publisher",
      channels: [
        shared,
        { id: "other", name: "Other", type: "Telephone" },
        { id: "excluded", name: "Excluded", type: "WebPage" },
      ],
    })),
    serviceCount: 10,
    serviceUpdated: null,
  };
  const places = Array.from({ length: 400 }, (_, i) => ({
    code: "KU" + String(i).padStart(3, "0"),
    name: "Place " + i,
    regionCode: "01",
    regionName: "Region",
  }));
  const graph = connectedGraph(data, places);
  assert.equal(graph.nodes.filter((n) => n.kind === "place").length, 308);
  assert.equal(graph.nodes.filter((n) => n.kind === "statistic").length, 8);
  assert.equal(graph.nodes.filter((n) => n.kind === "observation").length, 48);
  assert.equal(graph.nodes.filter((n) => n.kind === "service").length, 5);
  assert.equal(graph.nodes.filter((n) => n.kind === "channel").length, 2);
  assert.equal(graph.nodes.filter((n) => n.kind === "organization").length, 1);
  const ids = new Set(graph.nodes.map((n) => n.id));
  assert.ok(graph.edges.every((e) => ids.has(e.source) && ids.has(e.target)));
  assert.equal(new Set(graph.edges.map((e) => e.id)).size, graph.edges.length);
});
