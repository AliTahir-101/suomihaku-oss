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
  organizationId?: string | null;
  summary?: string;
  instructions?: string;
  conditions?: string;
  channelsTruncated?: boolean;
  channels: { id: string; name: string; type: string; contact?: import("../ptv/contacts").ChannelView }[];
};
export type ConnectedData = {
  area: string;
  name: string;
  mode: string;
  metrics: ConnectedMetric[];
  publishedAreas?: string[];
  comparisons?: Record<string, Record<string, Record<string, number | null>>>;
  services: ConnectedService[];
  serviceCount: number | null;
  serviceQuery?: string;
  servicePage?: number;
  buildId?: string;
  relatedTo?: { id: string; name: string; organization: string };
  serviceUpdated: string | null;
};
export type Branch = "population" | "age" | "language" | "services";
export const branches: { id: Branch; label: string }[] = [
  { id: "population", label: "Population" },
  { id: "age", label: "Life stages" },
  { id: "language", label: "Mother tongues" },
  { id: "services", label: "Ways to get help" },
];
export type NetworkKind =
  | "place"
  | "region"
  | "statistic"
  | "observation"
  | "service"
  | "channel"
  | "organization"
  | "source";
export type NetworkPlace = {
  code: string;
  name: string;
  regionCode: string;
  regionName: string;
};
export type NetworkNode = {
  id: string;
  label: string;
  kind: NetworkKind;
  area?: string;
  metric?: string;
  year?: string;
  service?: string;
  summary: string;
};
export type NetworkEdge = {
  id: string;
  source: string;
  target: string;
  relation: string;
};
export const networkGroups: {
  kind: NetworkKind;
  label: string;
  color: string;
}[] = [
  { kind: "place", label: "Municipalities", color: "#5896a5" },
  { kind: "region", label: "Regions & Finland", color: "#83b8aa" },
  { kind: "statistic", label: "Measures", color: "#396779" },
  { kind: "observation", label: "Annual values", color: "#8bbeb0" },
  { kind: "service", label: "Services", color: "#628d94" },
  { kind: "channel", label: "Service channels", color: "#8bbeb0" },
  { kind: "organization", label: "Organisations", color: "#396779" },
  { kind: "source", label: "Sources", color: "#a6c7c4" },
];
export function connectedGraph(data: ConnectedData, places: NetworkPlace[]) {
  const nodes = new Map<string, NetworkNode>();
  const edges: NetworkEdge[] = [];
  const add = (node: NetworkNode) => nodes.set(node.id, node);
  const edge = (source: string, target: string, relation: string) =>
    edges.push({ id: source + ">" + target, source, target, relation });
  add({
    id: "finland",
    label: "Finland",
    kind: "region",
    summary: "2026 municipality and regional classification.",
  });
  add({
    id: "source:statfin",
    label: "Statistics Finland",
    kind: "source",
    summary:
      "Published annual statistics. Links mean a municipality has observations in our published population snapshot, not that every statistic is available.",
  });
  const published = new Set(data.publishedAreas ?? []);
  for (const place of places.slice(0, 308)) {
    const region = "region:" + place.regionCode;
    if (place.regionCode && !nodes.has(region)) {
      add({
        id: region,
        label: place.regionName,
        kind: "region",
        summary: "Official regional membership (2026 classification).",
      });
      edge("finland", region, "contains region");
    }
    const id = "place:" + place.code;
    add({
      id,
      label: place.name,
      kind: "place",
      area: place.code,
      summary: place.regionName
        ? "Municipality in " +
          place.regionName +
          ". Select to explore its published statistics and service examples."
        : "Municipality in Finland. Select to explore its data.",
    });
    edge(place.regionCode ? region : "finland", id, "contains municipality");
    if (published.has(place.code))
      edge("source:statfin", id, "has published population observations");
  }
  const placeId = "place:" + data.area;
  if (!nodes.has(placeId))
    add({
      id: placeId,
      label: data.name,
      kind: "place",
      area: data.area,
      summary: "Selected municipality.",
    });
  for (const metric of data.metrics.slice(0, 8)) {
    add({
      id: metric.id,
      label: metric.label,
      kind: "statistic",
      metric: metric.id,
      summary: metric.unit + " · " + data.name,
    });
    edge(placeId, metric.id, "has published measure");
    edge("source:statfin", metric.id, "publishes measure");
    for (const value of metric.values.slice(-6)) {
      if (value.value === null) continue;
      const id = metric.id + ":" + value.year;
      add({
        id,
        label: metric.label + " · " + value.year,
        kind: "observation",
        metric: metric.id,
        year: value.year,
        summary:
          new Intl.NumberFormat("en", {
            maximumFractionDigits: metric.unit === "residents" ? 0 : 1,
          }).format(value.value) +
          " " +
          metric.unit +
          " · " +
          data.name,
      });
      edge(metric.id, id, "has annual value");
    }
  }
  if (data.services.length)
    add({
      id: "source:ptv",
      label: "Suomi.fi PTV",
      kind: "source",
      summary:
        "Publisher-provided service information. Coverage is not necessarily an office location.",
    });
  for (const service of data.services.slice(0, 10)) {
    add({
      id: service.id,
      label: service.name,
      kind: "service",
      service: service.id,
      summary:
        "Service declaring coverage for " +
        data.name +
        ". Source language: " +
        service.language,
    });
    edge(placeId, service.id, "declares applicable coverage");
    edge("source:ptv", service.id, "lists service");
    if (service.organization && service.organizationId) {
      const id = "organization:" + service.organizationId;
      add({
        id,
        label: service.organization,
        kind: "organization",
        service: service.id,
        summary:
          "Publishing organisation; not necessarily every service producer.",
      });
      edge(id, service.id, "publishes service");
    }
    for (const channel of service.channels.slice(0, 5)) {
      const id = "channel:" + channel.id;
      add({
        id,
        label: channel.name,
        kind: "channel",
        service: service.id,
        summary: channel.type + " · connected service channel",
      });
      edge(service.id, id, "has connected channel");
    }
  }
  return { nodes: [...nodes.values()], edges };
}

export function measureScale(values: Record<string, number | null>) {
  const valid = Object.values(values).filter(
    (v): v is number => v !== null && Number.isFinite(v),
  );
  const min = valid.length ? Math.min(...valid) : null;
  const max = valid.length ? Math.max(...valid) : null;
  const paint = (value: number | null | undefined) => {
    if (
      value == null ||
      !Number.isFinite(value) ||
      min === null ||
      max === null
    )
      return { fill: "#444444", text: "#ffffff", missing: true };
    const t =
      max === min ? 0.5 : Math.max(0, Math.min(1, (value - min) / (max - min)));
    const start = [20, 46, 61],
      end = [139, 190, 176];
    const fill =
      "#" +
      start
        .map((v, i) =>
          Math.round(v + t * (end[i] - v))
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
    return {
      fill,
      text: (() => {
        const rgb = fill
          .slice(1)
          .match(/../g)!
          .map((v) => parseInt(v, 16) / 255)
          .map((v) =>
            v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
          );
        const luminance = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
        return luminance > 0.179 ? "#000000" : "#ffffff";
      })(),
      missing: false,
    };
  };
  return { min, max, count: valid.length, paint };
}
