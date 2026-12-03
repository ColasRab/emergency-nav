"use client";
import { useState } from "react";
import AppSheet from "./AppSheet";
import {
  buildingIds,
  floorLabel,
  roomLabel,
  type BuildingId,
} from "@/lib/buildings";
import type { NavGraph } from "@/lib/astar";
import type { Vec2 } from "@/lib/geo/transform";
import type { LocationPoint } from "@/lib/position/gpsCalibration";
import {
  campusPlacement,
  campusRoadWidth,
  campusRoadPoints,
  campusWaypoints,
  toCampus,
  type CampusBuildings,
} from "@/lib/navigation/campus";

export type CampusView = {
  buildings: CampusBuildings;
  active: BuildingId;
  outdoorNodeId: number | null;
};
export default function CampusMiniMap({
  campus,
  graph,
  path,
  floor,
  position,
  heading,
  uncertainty,
  destination,
  onZoomLocal,
}: {
  campus: CampusView;
  graph: NavGraph;
  path: number[] | null;
  floor: number;
  position: Vec2 | null;
  heading: number;
  uncertainty?: number;
  destination?: LocationPoint | null;
  onZoomLocal: () => void;
}) {
  const [expanded, setExpanded] = useState(false),
    [ynaresFloor, setYnaresFloor] = useState<number | null>(null),
    shownFloor =
      campus.active === "ynares" && campus.outdoorNodeId === null
        ? floor
        : destination?.buildingId === "ynares"
          ? destination.floor
          : 0,
    yf = expanded ? (ynaresFloor ?? shownFloor) : shownFloor;
  const current =
      position &&
      (campus.outdoorNodeId !== null ||
        campus.active === "admin" ||
        floor === yf)
        ? toCampus(campus.active, position)
        : null,
    goal =
      destination &&
      (destination.buildingId !== "ynares" || destination.floor === yf)
        ? destination.buildingId === "campus"
          ? destination.model
          : toCampus(destination.buildingId ?? campus.active, destination.model)
        : null,
    point = (n: number) =>
      toCampus(campus.active, [graph.nodes[n][0], graph.nodes[n][1]]),
    visible = (n: number) =>
      graph.nodeBuildings?.[n] === "ynares"
        ? graph.nodes[n][2] === yf
        : graph.nodes[n][2] === 0,
    routeEdges = (path ?? []).slice(1).flatMap((to, i) => {
      const from = path![i];
      return visible(from) &&
        visible(to) &&
        graph.nodes[from][2] === graph.nodes[to][2]
        ? [[point(from), point(to)]]
        : [];
    });
  const renderMap = (large: boolean) => (
    <svg
      viewBox="-16 -43 56 95"
      role="img"
      aria-label="Combined Admin and Ynares campus map with E entrance and exit"
    >
      <rect x="-16" y="-43" width="56" height="95" fill="#122c2c" />
      <polyline
        data-testid="campus-road"
        points={campusRoadPoints.map((p) => p.join(",")).join(" ")}
        fill="none"
        stroke="#54766b"
        strokeWidth={campusRoadWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="3"
        y="-21"
        fontSize="1.6"
        textAnchor="middle"
        fill="#ecf5e8"
        transform="rotate(90 3 -21)"
      >
        Road
      </text>
      {buildingIds.map((id) => {
        const c = campus.buildings[id].config,
          d = c.layoutDimensions;
        if (!d) return null;
        const f = id === "ynares" ? yf : 0,
          outline: Vec2[] = [
            [-d.width / 2, -d.roomDepth],
            [d.width / 2, -d.roomDepth],
            [d.width / 2, d.corridorDepth],
            [d.projectionWidth / 2, d.corridorDepth],
            [d.projectionWidth / 2, d.corridorDepth + d.projectionDepth],
            [-d.projectionWidth / 2, d.corridorDepth + d.projectionDepth],
            [-d.projectionWidth / 2, d.corridorDepth],
            [-d.width / 2, d.corridorDepth],
          ],
          entrance = toCampus(id, [0, d.corridorDepth + d.projectionDepth]);
        return (
          <g key={id} data-testid={`campus-building-${id}`}>
            <polygon
              points={outline.map((p) => toCampus(id, p).join(",")).join(" ")}
              fill="#7c8a9e"
              stroke="#d1e4cf"
              strokeWidth="0.2"
            />
            {(c.rooms ?? [])
              .filter((r) => r.floor === f)
              .map((room) => {
                const [x0, z0, x1, z1] = room.rect,
                  middle = toCampus(id, [(x0 + x1) / 2, (z0 + z1) / 2]),
                  text = roomLabel({
                    ...room,
                    displayName: (room.displayName ?? room.label)
                      .replace("Laboratory", "Lab")
                      .replace("Comfort Room", "CR"),
                  }),
                  split =
                    id === "admin" && text.length > 10 ? text.indexOf(" ") : -1,
                  lines =
                    split > 0
                      ? [text.slice(0, split), text.slice(split + 1)]
                      : [text];
                return (
                  <g key={room.id}>
                    <polygon
                      points={(
                        [
                          [x0, z0],
                          [x1, z0],
                          [x1, z1],
                          [x0, z1],
                        ] as Vec2[]
                      )
                        .map((p) => toCampus(id, p).join(","))
                        .join(" ")}
                      fill={room.color}
                      stroke="#1b3633"
                      strokeWidth="0.16"
                    />
                    {large && (
                      <text
                        x={middle[0]}
                        y={middle[1] - (lines.length > 1 ? 0.5 : 0)}
                        fill="#102823"
                        fontSize={id === "admin" ? "0.95" : "1.15"}
                        textAnchor="middle"
                        paintOrder="stroke"
                        stroke="#ffffff88"
                        strokeWidth="0.08"
                      >
                        {lines.map((line, i) => (
                          <tspan key={i} x={middle[0]} dy={i ? "1.1" : 0}>
                            {i ? " " : ""}
                            {line}
                          </tspan>
                        ))}
                      </text>
                    )}
                    {room.doors.map((p, i) => {
                      const q = toCampus(id, p);
                      return (
                        <circle
                          key={i}
                          cx={q[0]}
                          cy={q[1]}
                          r="0.27"
                          fill="#922f2b"
                        />
                      );
                    })}
                  </g>
                );
              })}
            <text
              x={
                id === "admin"
                  ? campusPlacement.admin.dx - 10
                  : campusPlacement.ynares.dx
              }
              y={id === "admin" ? -30 : 49}
              fontSize={large ? "1.6" : "2.3"}
              fill="#e6f2e4"
              textAnchor={id === "admin" ? "start" : "middle"}
            >
              {id === "admin"
                ? "A · Admin"
                : `Y · Ynares · ${floorLabel(c, f)}`}
            </text>
            <circle cx={entrance[0]} cy={entrance[1]} r="0.6" fill="#98e5c0">
              <title>{c.name} entrance / exit</title>
            </circle>
          </g>
        );
      })}
      <g
        data-testid="campus-route"
        fill="none"
        stroke="#7dffc1"
        strokeWidth={large ? "0.65" : "0.85"}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {routeEdges.map(([a, b], i) => (
          <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
        ))}
      </g>
      {campusWaypoints.map((p) => (
        <g key={p.id}>
          <circle
            cx={p.model[0]}
            cy={p.model[1]}
            r={p.nodeId === 900001 ? 1.9 : 0.5}
            fill={p.nodeId === 900001 ? "#ffc768" : "#a6ccba"}
          >
            <title>{p.label}</title>
          </circle>
          {p.nodeId === 900001 ? (
            <>
              <text
                x={p.model[0]}
                y={p.model[1] + 0.8}
                textAnchor="middle"
                fontWeight="700"
                fontSize="2.5"
                fill="#152d2b"
              >
                E
              </text>
              <text
                x={p.model[0] + 3}
                y={p.model[1] + 0.8}
                fontSize={large ? "1.4" : "2"}
                fill="#ffdb9b"
              >
                Entrance / Exit
              </text>
            </>
          ) : large && ![900011, 900014, 900009].includes(p.nodeId!) ? (
            <text
              x={p.model[0] + 1.6}
              y={p.model[1]}
              fontSize="1.15"
              fill="#e1ecdd"
            >
              {p.label}
            </text>
          ) : null}
        </g>
      ))}
      {goal && (
        <g
          data-testid={large ? undefined : "minimap-destination"}
          transform={`translate(${goal[0]} ${goal[1]})`}
        >
          <circle r="1.35" fill="none" stroke="#ffd374" strokeWidth="0.5" />
          <circle r="0.45" fill="#ffd374" />
          <title>{destination?.label}</title>
        </g>
      )}
      {current && (
        <>
          {uncertainty !== undefined && (
            <circle
              data-testid={large ? undefined : "gps-uncertainty"}
              cx={current[0]}
              cy={current[1]}
              r={uncertainty}
              fill="#6bd7ff33"
              stroke="#6bd7ff"
              strokeWidth="0.3"
            />
          )}
          <g
            transform={`rotate(${-campusPlacement[campus.active].rotationDeg} ${current[0]} ${current[1]})`}
          >
            <g
              data-testid={large ? undefined : "minimap-user"}
              transform={`translate(${current[0]} ${current[1]}) rotate(${heading})`}
            >
              <path
                d="M0 -1.7 L1.15 1.3 L0 0.8 L-1.15 1.3 Z"
                fill="#8ddfff"
                stroke="#163747"
                strokeWidth="0.3"
              />
              <title>
                Your{" "}
                {uncertainty === undefined
                  ? "confirmed point"
                  : "estimated area"}
              </title>
            </g>
          </g>
        </>
      )}
      <text x="-13" y="-39" fill="#9ebdb0" fontSize="1.5">
        SCHEMATIC · ESTIMATED
      </text>
    </svg>
  );
  return (
    <>
      <figure
        className="navigation-minimap campus-minimap"
        aria-label="Campus overview"
      >
        <header>
          <span>Campus</span>
          <button
            aria-label="Zoom map to current room"
            disabled={!position || campus.outdoorNodeId !== null}
            onClick={onZoomLocal}
          >
            Room
          </button>
          <button
            aria-label="Expand campus map"
            onClick={() => setExpanded(true)}
          >
            Expand
          </button>
        </header>
        {renderMap(false)}
        <footer>
          <span>A Admin · Y Ynares · E Entrance/Exit</span>
          <span>Estimated</span>
        </footer>
      </figure>
      {expanded && (
        <AppSheet
          title="Whole campus map"
          className="campus-map-sheet"
          onClose={() => setExpanded(false)}
        >
          <div className="campus-map-content">
            <p>Rooms, doors and the E entrance / exit · estimated layout</p>
            <label>
              Ynares floor shown
              <select
                value={yf}
                onChange={(e) => setYnaresFloor(Number(e.target.value))}
              >
                {campus.buildings.ynares.config.floors.map((f) => (
                  <option key={f.index} value={f.index}>
                    {floorLabel(campus.buildings.ynares.config, f.index)}
                  </option>
                ))}
              </select>
            </label>
            {renderMap(true)}
            <p>
              Admin is one floor. Routes between buildings use their
              ground-floor entrances and the outdoor walkway. Stair segments
              appear on their respective floor. Placement and outdoor distances
              need an on-site survey.
            </p>
          </div>
        </AppSheet>
      )}
    </>
  );
}
