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
  const graph = connectedGraph(data, "services");
  assert.equal(graph.nodes.filter((n) => n.kind === "leaf").length, 5);
  const ids = new Set(graph.nodes.map((n) => n.id));
  assert.equal(ids.size, graph.nodes.length);
  for (const edge of graph.edges) {
    assert.ok(ids.has(edge.from));
    assert.ok(ids.has(edge.to));
  }
  assert.equal(
    connectedGraph({ ...data, services: [] }, "services").nodes.length,
    5,
  );
  assert.equal(
    connectedGraph(data, "age").nodes.filter((n) => n.kind === "leaf").length,
    0,
  );
});
