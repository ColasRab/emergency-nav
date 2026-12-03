"use client";
import { useState } from "react";
import { floorLabel, type BuildingConfig } from "@/lib/buildings";
import {
  campusLocationPoints,
  type CampusBuildings,
} from "@/lib/navigation/campus";
import type { NavGraph } from "@/lib/astar";
import {
  buildingLocationPoints,
  type LocationPoint,
} from "@/lib/position/gpsCalibration";

export default function DestinationChooser({
  config,
  graph,
  selectedId,
  onChoose,
  buildings,
}: {
  config: BuildingConfig;
  graph: NavGraph;
  selectedId: string | null;
  onChoose: (point: LocationPoint) => void;
  buildings?: CampusBuildings;
}) {
  const destinations = (
      buildings
        ? campusLocationPoints(buildings)
        : buildingLocationPoints(config, graph)
    ).sort((a, b) => a.floor - b.floor || a.label.localeCompare(b.label)),
    [draftId, setDraftId] = useState(
      selectedId !== null && destinations.some((d) => d.id === selectedId)
        ? selectedId
        : "",
    );
  return (
    <div className="location-chooser">
      <p>
        Choose a destination point. A route will be planned from your selected
        location to this point.
      </p>
      <label>
        Destination
        <select
          value={draftId}
          onChange={(event) => setDraftId(event.target.value)}
        >
          <option value="">Choose a destination</option>
          {buildings && (
            <optgroup label="Campus · outdoor waypoints">
              {destinations
                .filter((p) => p.buildingId === "campus")
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
            </optgroup>
          )}
          {(buildings
            ? Object.values(buildings).map((b) => b.config)
            : [config]
          ).flatMap((building) =>
            building.floors.map((floor) => {
              const options = destinations.filter(
                (destination) =>
                  destination.floor === floor.index &&
                  (!buildings || destination.buildingId === building.id),
              );
              return options.length ? (
                <optgroup
                  key={building.id + floor.index}
                  label={`${building.name} · ${floorLabel(building, floor.index)}`}
                >
                  {options.map((destination) => (
                    <option key={destination.id} value={destination.id}>
                      {destination.label}
                    </option>
                  ))}
                </optgroup>
              ) : null;
            }),
          )}
        </select>
      </label>
      <button
        className="primary-sheet-action"
        disabled={!destinations.some((p) => p.id === draftId)}
        onClick={() => {
          const point = destinations.find((p) => p.id === draftId);
          if (point) onChoose(point);
        }}
      >
        Use this destination
      </button>
    </div>
  );
}
