export type ConnectedMetric = {
  id: string;
  label: string;
  unit: "residents" | "% of residents";
  group: "population" | "age" | "language";
  values: { year: string; value: number | null }[];
  source: string;
  updated: string;
};
export type ConnectedService = {
  id: string;
  name: string;
  language: string;
  url: string;
  organization: string | null;
  channels: { id: string; name: string; type: string }[];
};
export type ConnectedData = {
  area: string;
  name: string;
  mode: string;
  metrics: ConnectedMetric[];
  services: ConnectedService[];
  serviceCount: number | null;
  serviceUpdated: string | null;
};
export type Branch = "population" | "age" | "language" | "services";
export const branches: { id: Branch; label: string }[] = [
  { id: "population", label: "Population" },
  { id: "age", label: "Life stages" },
  { id: "language", label: "Mother tongues" },
  { id: "services", label: "Ways to get help" },
];
export function connectedGraph(data: ConnectedData, branch: Branch) {
  const leaves =
    branch === "services"
      ? data.services.slice(0, 5).map((s) => ({ id: s.id, label: s.name }))
      : data.metrics
          .filter((m) => m.group === branch)
          .map((m) => ({ id: m.id, label: m.label }));
  const nodes = [
    { id: "place", label: data.name, x: 110, y: 260, kind: "place" },
    ...branches.map((b, i) => ({
      ...b,
      x: 335,
      y: 80 + i * 120,
      kind: "branch",
    })),
    ...leaves.map((l, i) => ({
      ...l,
      x: 610,
      y: 260 + (i - (leaves.length - 1) / 2) * 90,
      kind: "leaf",
    })),
  ];
  const edges = [
    ...branches.map((b) => ({ from: "place", to: b.id })),
    ...leaves.map((l) => ({ from: branch, to: l.id })),
  ];
  return { nodes, edges };
}
