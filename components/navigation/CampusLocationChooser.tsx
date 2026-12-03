"use client";
import { useState } from "react";
import { floorLabel, type BuildingId } from "@/lib/buildings";
import { campusWaypoints, type CampusBuildings } from "@/lib/navigation/campus";
import type { LocationPoint } from "@/lib/position/gpsCalibration";
import LocationChooser from "./LocationChooser";

export default function CampusLocationChooser({
  buildings,
  active,
  floor,
  initialId,
  onChoose,
}: {
  buildings: CampusBuildings;
  active: BuildingId;
  floor: number;
  initialId?: string;
  onChoose: (point: LocationPoint, facing: number) => void;
}) {
  const [area, setArea] = useState<BuildingId | "campus">(
      initialId?.startsWith("campus:") ? "campus" : active,
    ),
    [level, setLevel] = useState(floor),
    [outdoor, setOutdoor] = useState(
      initialId?.startsWith("campus:") ? initialId : campusWaypoints[0].id,
    ),
    [facing, setFacing] = useState(180);
  return (
    <>
      <label>
        Location area
        <select
          value={area}
          onChange={(e) => {
            setArea(e.target.value as typeof area);
            setLevel(0);
          }}
        >
          <option value="admin">Admin Building</option>
          <option value="ynares">Ynares Building</option>
          <option value="campus">Campus · entrance / exit and walkways</option>
        </select>
      </label>
      {area === "campus" ? (
        <div className="location-chooser">
          <label>
            Outdoor point
            <select
              value={outdoor}
              onChange={(e) => setOutdoor(e.target.value)}
            >
              {campusWaypoints.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Phone is facing on the campus map
            <select
              value={facing}
              onChange={(e) => setFacing(Number(e.target.value))}
            >
              <option value={0}>Top of map · toward E</option>
              <option value={90}>Right of map</option>
              <option value={180}>Bottom of map · toward Ynares</option>
              <option value={270}>Left of map</option>
            </select>
          </label>
          <p>
            Stand at the named point, then confirm. Outdoor placement and
            distances are estimated from the supplied image.
          </p>
          <button
            className="primary-sheet-action"
            onClick={() => {
              const p = campusWaypoints.find((p) => p.id === outdoor);
              if (p) onChoose(p, facing);
            }}
          >
            Use this outdoor location
          </button>
        </div>
      ) : (
        <>
          <label>
            Location floor
            <select
              value={level}
              onChange={(e) => setLevel(Number(e.target.value))}
            >
              {buildings[area].config.floors.map((f) => (
                <option key={f.index} value={f.index}>
                  {floorLabel(buildings[area].config, f.index)}
                </option>
              ))}
            </select>
          </label>
          <LocationChooser
            key={`${area}:${level}`}
            config={buildings[area].config}
            graph={buildings[area].graph}
            floor={level}
            initialId={area === active ? initialId : undefined}
            hasGpsAlignment={false}
            onChoose={(p, angle) => onChoose({ ...p, buildingId: area }, angle)}
          />
        </>
      )}
    </>
  );
}
