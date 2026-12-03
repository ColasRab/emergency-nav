import type { NavGraph } from "../astar";
import {
  buildingIds,
  type BuildingConfig,
  type BuildingId,
} from "../buildings";
import { applySimilarity, invertSimilarity, type Vec2 } from "../geo/transform";
import {
  buildingLocationPoints,
  type LocationPoint,
} from "../position/gpsCalibration";
import { pointRouteGraph } from "./pointRoute";

export type CampusBuildings = Record<
  BuildingId,
  { config: BuildingConfig; graph: NavGraph }
>;
/** Schematic placement from the user's road sketch, NOT a GPS survey.
 * Keep these transforms separate from each building's measured GPS calibration.
 * Local +Z is the front walkway. Campus +Z points down the displayed plan.
 */
export const campusPlacement = {
  admin: { dx: -2, dz: -10, rotationDeg: 90, scale: 1 },
  ynares: { dx: 13, dz: 30, rotationDeg: 145, scale: 1 },
} as const;
export const campusRoadWidth = 6;
export const campusApproach = { admin: 900003, ynares: 900005 } as const;
// Ordered along the road: entrance at the top, Admin on the left, then the
// lower bend below Admin leading right toward diagonal Ynares.
export const campusWaypoints: LocationPoint[] = [
  {
    id: "campus:entrance",
    label: "E · Campus entrance / exit",
    buildingId: "campus",
    floor: 0,
    model: [-6, -35],
    nodeId: 900001,
  },
  {
    id: "campus:north-walk",
    label: "Entrance approach",
    buildingId: "campus",
    floor: 0,
    model: [1, -32],
    nodeId: 900002,
  },
  {
    id: "campus:upper-road",
    label: "Road · upper Admin side",
    buildingId: "campus",
    floor: 0,
    model: [3, -25],
    nodeId: 900006,
  },
  {
    id: "campus:admin-upper-passage",
    label: "Admin upper road passage",
    buildingId: "campus",
    floor: 0,
    model: toCampus("admin", [5.9, 5]),
    nodeId: 900011,
  },
  {
    id: "campus:admin-upper-corner",
    label: "Around Admin upper lobby corner",
    buildingId: "campus",
    floor: 0,
    model: toCampus("admin", [5.9, 7.25]),
    nodeId: 900012,
  },
  {
    id: "campus:admin-junction",
    label: "Admin entrance approach",
    buildingId: "campus",
    floor: 0,
    model: toCampus("admin", [0, 7.25]),
    nodeId: 900003,
  },
  {
    id: "campus:admin-lower-corner",
    label: "Around Admin lower lobby corner",
    buildingId: "campus",
    floor: 0,
    model: toCampus("admin", [-5.9, 7.25]),
    nodeId: 900013,
  },
  {
    id: "campus:admin-lower-passage",
    label: "Admin lower road passage",
    buildingId: "campus",
    floor: 0,
    model: toCampus("admin", [-5.9, 5]),
    nodeId: 900014,
  },
  {
    id: "campus:courtyard",
    label: "Road · lower Admin side",
    buildingId: "campus",
    floor: 0,
    model: [3, 6],
    nodeId: 900004,
  },
  {
    id: "campus:lower-bend",
    label: "Road bend below Admin",
    buildingId: "campus",
    floor: 0,
    model: [0, 15],
    nodeId: 900007,
  },
  {
    id: "campus:ynares-turn",
    label: "Turn toward Ynares",
    buildingId: "campus",
    floor: 0,
    model: [4, 18],
    nodeId: 900008,
  },
  {
    id: "campus:ynares-side-passage",
    label: "Road passage beside Ynares",
    buildingId: "campus",
    floor: 0,
    model: toCampus("ynares", [5.85, 5]),
    nodeId: 900009,
  },
  {
    id: "campus:ynares-lobby-corner",
    label: "Around Ynares entrance projection",
    buildingId: "campus",
    floor: 0,
    model: toCampus("ynares", [5.85, 7.25]),
    nodeId: 900010,
  },
  {
    id: "campus:ynares-approach",
    label: "Ynares entrance approach",
    buildingId: "campus",
    floor: 0,
    model: toCampus("ynares", [0, 7.25]),
    nodeId: 900005,
  },
];
export function toCampus(id: BuildingId, p: Vec2): Vec2 {
  return applySimilarity(p, campusPlacement[id]);
}
/** Both front edges meet the road. The lobby projections occupy part of its
 * surface; walking waypoints skirt their outside edges before entering.
 * Local Z=2 is the corridor front, Z=6.5 is the lobby tip in both room models.
 */
export const campusRoadPoints: Vec2[] = [
  ...[900001, 900002, 900006, 900004, 900007, 900008].map(
    (nodeId) => campusWaypoints.find((p) => p.nodeId === nodeId)!.model,
  ),
  toCampus("ynares", [14, 5]),
  toCampus("ynares", [-16, 5]),
];
export const fromCampus = (id: BuildingId, p: Vec2): Vec2 =>
  invertSimilarity(p, campusPlacement[id]);
export const betweenBuildings = (
  from: BuildingId,
  to: BuildingId,
  p: Vec2,
): Vec2 => fromCampus(to, toCampus(from, p));
export function campusLocationPoints(
  buildings: CampusBuildings,
): LocationPoint[] {
  return [
    ...campusWaypoints,
    ...buildingIds.flatMap((id) =>
      buildingLocationPoints(buildings[id].config, buildings[id].graph).map(
        (p) => ({ ...p, buildingId: id }),
      ),
    ),
  ];
}

/** Merge room-aware local graphs in the active building's MODEL frame. This keeps
 * camera bearings local while connecting only the real ground-floor entrances.
 * Floors stay local and nodeBuildings disambiguates Admin 0 from Ynares 0.
 */
export function campusRouteGraph(
  buildings: CampusBuildings,
  active: BuildingId,
  start: Vec2 | null,
  floor: number,
  destination: LocationPoint | null,
  outdoorStart: number | null = null,
): { graph: NavGraph; startId: number | null; goalId: number | null } {
  const out: NavGraph = {
    meta: { buildingId: "campus", units: "estimated meters" },
    nodes: {},
    edges: {},
    zones: {},
    exits: [900001],
    nodeAliases: {},
    nodeBuildings: {},
  };
  let startId: number | null = outdoorStart,
    goalId: number | null =
      destination?.buildingId === "campus"
        ? (destination.nodeId ?? null)
        : null;
  for (const id of buildingIds) {
    const { config, graph } = buildings[id],
      attached = pointRouteGraph(
        graph,
        config,
        id === active && outdoorStart === null ? start : null,
        floor,
        destination && (destination.buildingId ?? active) === id
          ? destination
          : null,
      ),
      // Furniture-aware temporary nodes start at 1e9 in BOTH local graphs.
      remap = (n: number) => (n >= 1e9 ? n + (id === "ynares" ? 1e6 : 0) : n);
    if (id === active && outdoorStart === null)
      startId = attached.startId === null ? null : remap(attached.startId);
    if (destination && (destination.buildingId ?? active) === id)
      goalId = attached.goalId === null ? null : remap(attached.goalId);
    for (const [key, [x, z, f]] of Object.entries(attached.graph.nodes)) {
      const node = remap(Number(key)),
        local = config.graphToModel
          ? applySimilarity([x, z], config.graphToModel)
          : ([x, z] as Vec2),
        p = betweenBuildings(id, active, local);
      if (out.nodes[node]) throw new Error("Duplicate campus node ID");
      out.nodes[node] = [p[0], p[1], f];
      out.edges[node] = attached.graph.edges[key].map(([n, cost]) => [
        remap(n),
        cost * (config.graphToModel?.scale ?? 1),
      ]);
      const tag = attached.graph.zones[key];
      if (tag)
        out.zones[node] = { ...tag, label: `${config.name} · ${tag.label}` };
      out.nodeBuildings![node] = id;
      if (attached.graph.nodeAliases?.[key])
        out.nodeAliases![node] = attached.graph.nodeAliases[key].map(remap);
    }
  }
  for (const point of campusWaypoints) {
    const p = fromCampus(active, point.model),
      node = point.nodeId!;
    out.nodes[node] = [p[0], p[1], 0];
    out.edges[node] = [];
    out.zones[node] = {
      label: point.label,
      type: node === 900001 ? "entrance" : "waypoint",
    };
    out.nodeBuildings![node] = null;
  }
  const link = (a: number, b: number) => {
    if (!out.nodes[a] || !out.nodes[b]) return;
    const p = out.nodes[a],
      q = out.nodes[b],
      cost = Math.hypot(p[0] - q[0], p[1] - q[1]);
    out.edges[a].push([b, cost]);
    out.edges[b].push([a, cost]);
  };
  for (let i = 1; i < campusWaypoints.length; i++)
    link(campusWaypoints[i - 1].nodeId!, campusWaypoints[i].nodeId!);
  // Refuse to guess another entrance if a future model has no ground exit.
  for (const id of buildingIds) {
    const entrance = buildings[id].graph.exits.find(
      (n) => buildings[id].graph.nodes[n]?.[2] === 0,
    );
    if (entrance !== undefined) link(entrance, campusApproach[id]);
  }
  return { graph: out, startId, goalId };
}

export function localModelConfig(config: BuildingConfig): BuildingConfig {
  return {
    ...config,
    graphToModel: { dx: 0, dz: 0, scale: 1, rotationDeg: 0 },
  };
}
