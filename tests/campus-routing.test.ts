import { describe, it, expect } from "vitest";
import { buildingSchema, type BuildingId } from "../lib/buildings";
import { parseGraph } from "../lib/graph";
import { astar } from "../lib/astar";
import {
  campusLocationPoints,
  campusRouteGraph,
  campusWaypoints,
  campusRoadPoints,
  campusRoadWidth,
  betweenBuildings,
  fromCampus,
  toCampus,
  type CampusBuildings,
} from "../lib/navigation/campus";
import { routeWithHazards } from "../lib/hazards/routing";
import { crossesRect } from "../lib/navigation/roomStart";
import type { Hazard } from "../lib/hazards/model";
import admin from "../public/models/admin.json";
import ynares from "../public/models/ynares.json";
import adminGraph from "../public/graphs/admin-rooms.json";
import ynaresGraph from "../public/graphs/ynares-rooms.json";

const buildings: CampusBuildings = {
    admin: {
      config: buildingSchema.parse(admin),
      graph: parseGraph(adminGraph),
    },
    ynares: {
      config: buildingSchema.parse(ynares),
      graph: parseGraph(ynaresGraph),
    },
  },
  points = campusLocationPoints(buildings),
  marsden = points.find((p) => p.label === "Marsden 201 · Back right")!,
  itHub = points.find((p) => p.label === "ICT 101 · Back right")!,
  darwin = points.find((p) => p.label === "Darwin 302/303 · Right door")!,
  entry = campusWaypoints[0];

describe("combined campus navigation", () => {
  for (const id of ["admin", "ynares"] as const) {
    const roadStart =
        id === "admin" ? campusRoadPoints[2] : campusRoadPoints.at(-2)!,
      roadEnd = id === "admin" ? campusRoadPoints[3] : campusRoadPoints.at(-1)!;
    it(`places ${id} against the road edge with its lobby projecting into the road`, () => {
      const a = roadStart,
        b = roadEnd,
        distance = (p: [number, number]) => {
          const vx = b[0] - a[0],
            vz = b[1] - a[1],
            t = Math.max(
              0,
              Math.min(
                1,
                ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / (vx * vx + vz * vz),
              ),
            );
          return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vz);
        },
        d = buildings[id].config.layoutDimensions!;
      expect(distance(toCampus(id, [-10, d.corridorDepth]))).toBeCloseTo(
        campusRoadWidth / 2,
        8,
      );
      expect(
        distance(toCampus(id, [0, d.corridorDepth + d.projectionDepth])),
      ).toBeLessThan(campusRoadWidth / 2);
      expect(distance(toCampus(id, [0, 0]))).toBeGreaterThan(
        campusRoadWidth / 2,
      );
    });
    it(`routes around the ${id} lobby footprint before entering through its open front`, () => {
      const d = buildings[id].config.layoutDimensions!,
        lobby: [number, number, number, number] = [
          -d.projectionWidth / 2,
          d.corridorDepth,
          d.projectionWidth / 2,
          d.corridorDepth + d.projectionDepth,
        ];
      expect(
        crossesRect(fromCampus(id, roadStart), fromCampus(id, roadEnd), lobby),
      ).toBe(true);
      for (let i = 1; i < campusWaypoints.length; i++)
        expect(
          crossesRect(
            fromCampus(id, campusWaypoints[i - 1].model),
            fromCampus(id, campusWaypoints[i].model),
            lobby,
          ),
        ).toBe(false);
      const approach = fromCampus(
        id,
        campusWaypoints.find(
          (p) => p.nodeId === (id === "admin" ? 900003 : 900005),
        )!.model,
      );
      expect(approach[0]).toBeCloseTo(0, 8);
      expect(approach[1]).toBeGreaterThan(lobby[3] + 0.5);
      expect(approach[1]).toBeLessThan(d.corridorDepth + campusRoadWidth - 0.5);
    });
  }
  it("matches the sketch: vertical Admin left of the road, upper entrance, lower bend and diagonal Ynares", () => {
    const top = toCampus("admin", [18, 0]),
      bottom = toCampus("admin", [-18, 0]),
      entrance = campusWaypoints.find((p) => p.nodeId === 900001)!,
      beside = campusWaypoints.find((p) => p.nodeId === 900003)!,
      lower = campusWaypoints.find((p) => p.nodeId === 900007)!,
      turn = campusWaypoints.find((p) => p.nodeId === 900008)!,
      yLeft = toCampus("ynares", [16, 0]),
      yRight = toCampus("ynares", [-16, 0]);
    expect(top[0]).toBeCloseTo(bottom[0], 10);
    expect(entrance.model[1]).toBeLessThan(top[1]);
    expect(beside.model[0]).toBeGreaterThan(top[0]);
    expect(lower.model[1]).toBeGreaterThan(bottom[1]);
    expect(turn.model[0]).toBeGreaterThan(lower.model[0]);
    expect(yLeft[0]).toBeLessThan(yRight[0]);
    expect(yLeft[1]).toBeLessThan(yRight[1]);
    expect(Math.min(yLeft[1], yRight[1])).toBeGreaterThan(lower.model[1]);
  });
  it("keeps every outdoor walking segment outside the ground-floor rooms", () => {
    for (const id of ["admin", "ynares"] as const) {
      for (let i = 1; i < campusWaypoints.length; i++) {
        const a = fromCampus(id, campusWaypoints[i - 1].model),
          b = fromCampus(id, campusWaypoints[i].model);
        for (const room of buildings[id].config.rooms!.filter(
          (r) => r.floor === 0,
        ))
          expect(
            crossesRect(a, b, room.rect),
            `${id}: outdoor route crosses ${room.label}`,
          ).toBe(false);
      }
    }
  });
  it("retains both buildings' named points and adds E and outdoor approaches with unique IDs", () => {
    expect(points.some((p) => p.buildingId === "admin" && p.roomId)).toBe(true);
    expect(points.some((p) => p.buildingId === "ynares" && p.floor === 2)).toBe(
      true,
    );
    expect(points.find((p) => p.id === "campus:entrance")).toEqual(entry);
    expect(new Set(points.map((p) => p.id)).size).toBe(points.length);
  });
  it("keeps campus transforms reversible without altering building GPS settings", () => {
    for (const id of ["admin", "ynares"] as const)
      for (const p of [
        [0, 0],
        [-12, 6.35],
        [13, -3.4],
      ] as [number, number][]) {
        const result = fromCampus(id, toCampus(id, p));
        expect(result[0]).toBeCloseTo(p[0], 10);
        expect(result[1]).toBeCloseTo(p[1], 10);
      }
    expect(buildings.admin.config.georef).toBeNull();
    expect(buildings.ynares.config.georef).toBeNull();
  });
  for (const [a, b] of [
    [marsden, itHub],
    [itHub, marsden],
    [darwin, entry],
    [entry, darwin],
  ] as const) {
    it(`connects ${a.label} to ${b.label} through ground entrances and outdoor waypoints`, () => {
      const active = (
          a.buildingId === "campus" ? "admin" : a.buildingId
        ) as BuildingId,
        result = campusRouteGraph(
          buildings,
          active,
          a.buildingId === "campus" ? fromCampus(active, a.model) : a.model,
          a.floor,
          b,
          a.buildingId === "campus" ? a.nodeId! : null,
        ),
        path = astar(result.graph, result.startId!, [result.goalId!]).path!;
      expect(path).not.toBeNull();
      expect(path).toContain(900003);
      expect(path).toContain(900005);
      if (a.buildingId !== "campus" && b.buildingId !== "campus") {
        expect(path).toContain(100026);
        expect(path).toContain(200026);
        const temporary = Object.keys(result.graph.nodes)
          .map(Number)
          .filter((n) => n >= 1e9);
        expect(temporary.some((n) => n < 1.001e9)).toBe(true);
        expect(temporary.some((n) => n >= 1.001e9)).toBe(true);
      }
      for (let i = 1; i < path.length; i++) {
        const previous = path[i - 1],
          next = path[i],
          ownerA = result.graph.nodeBuildings![previous],
          ownerB = result.graph.nodeBuildings![next];
        if (ownerA !== ownerB) {
          expect(result.graph.nodes[previous][2]).toBe(0);
          expect(result.graph.nodes[next][2]).toBe(0);
          expect(ownerA === null || ownerB === null).toBe(true);
          expect(
            [100026, 200026].includes(previous) ||
              [100026, 200026].includes(next),
          ).toBe(true);
        }
      }
    });
  }
  it("progresses point by point across both buildings and floors without losing the destination", () => {
    let active: BuildingId = "ynares",
      position = marsden.model,
      floor = marsden.floor,
      outdoor: number | null = null,
      arrived = false;
    for (let step = 0; step < 150; step++) {
      const result = campusRouteGraph(
          buildings,
          active,
          position,
          floor,
          itHub,
          outdoor,
        ),
        path = astar(result.graph, result.startId!, [result.goalId!]).path!;
      expect(path).not.toBeNull();
      const next = path.slice(1).find((id) => {
        const n = result.graph.nodes[id];
        return (
          n[2] !== floor ||
          Math.hypot(n[0] - position[0], n[1] - position[1]) > 0.03
        );
      });
      if (next === undefined) {
        arrived = true;
        break;
      }
      const node = result.graph.nodes[next],
        owner = result.graph.nodeBuildings![next],
        nextBuilding: BuildingId = owner ?? active;
      position = betweenBuildings(active, nextBuilding, [node[0], node[1]]);
      active = nextBuilding;
      floor = node[2];
      outdoor = owner === null ? next : null;
    }
    expect(arrived).toBe(true);
    expect(active).toBe("admin");
    expect(floor).toBe(0);
    expect(
      Math.hypot(position[0] - itHub.model[0], position[1] - itHub.model[1]),
    ).toBeLessThan(0.05);
  });
  it("applies hazards in the destination building and ignores the same node with the wrong building scope", () => {
    const result = campusRouteGraph(
        buildings,
        "ynares",
        marsden.model,
        1,
        itHub,
      ),
      hazard: Hazard = {
        id: "campus-entry-block",
        buildingId: "admin",
        floor: 0,
        nodeIds: [100026],
        type: "fire",
        severity: 3,
        confidence: 1,
        source: "user",
        confirmations: 1,
        dismissals: 0,
        createdAt: 0,
        expiresAt: 10000,
      },
      route = (h: Hazard) =>
        routeWithHazards(
          result.graph,
          result.startId!,
          [result.goalId!],
          [h],
          buildings.ynares.config,
          100,
          null,
          Object.values(buildings).map((b) => b.config),
        );
    expect(route(hazard).fallback).toBe(true);
    expect(route(hazard).hazardIds).toEqual([hazard.id]);
    expect(route({ ...hazard, buildingId: "ynares" }).fallback).toBe(false);
  });
  it("cannot exit upstairs or skip to the other building when a ground entrance is absent", () => {
    const disconnected = {
        ...buildings,
        admin: {
          ...buildings.admin,
          graph: { ...buildings.admin.graph, exits: [] },
        },
      },
      result = campusRouteGraph(
        disconnected,
        "ynares",
        marsden.model,
        1,
        itHub,
      );
    expect(
      astar(result.graph, result.startId!, [result.goalId!]).path,
    ).toBeNull();
  });
});
