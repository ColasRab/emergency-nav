import { it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { unzipSync, strFromU8 } from "three/examples/jsm/libs/fflate.module.js";
import { buildingSchema, roomLabel } from "../lib/buildings";
import {
  buildingLocationPoints,
  floorCalibrationDoorPair,
  isFloorCalibrationPair,
} from "../lib/position/gpsCalibration";
import { parseGraph } from "../lib/graph";
import admin from "../public/models/admin.json";
import ynares from "../public/models/ynares.json";
import adminGraph from "../public/graphs/admin-rooms.json";
import ynaresGraph from "../public/graphs/ynares-rooms.json";

const supplied = {
  admin: {
    "it-hub": "ICT 101",
    "computer-lab": "Computer Lab 102",
    "admin-office": "Admin 103",
    "shs-com-lab": "SBM 104",
    euler: "Euler 105",
  },
  ynares: {
    clinic: "Clinic 101",
    curie: "Curie 102",
    "science-laboratory": "Laboratory 103",
    marsden: "Marsden 201",
    franklin: "Franklin 202",
    rutherford: "Rutherford 203",
    "21st-clem": "CLEM 301",
    darwin: "Darwin 302/303",
  },
};

for (const [raw, rawGraph] of [
  [admin, adminGraph],
  [ynares, ynaresGraph],
] as const) {
  const config = buildingSchema.parse(raw),
    graph = parseGraph(rawGraph),
    points = buildingLocationPoints(config, graph),
    expected = supplied[config.id] as Record<string, string>;
  it(`${config.id}: uses the supplied room numbers in map and destination labels without numbering other spaces`, () => {
    const numbered = config.rooms!.filter((r) => r.number);
    expect(numbered).toHaveLength(Object.keys(expected).length);
    for (const [suffix, label] of Object.entries(expected)) {
      const room = config.rooms!.find((r) => r.id.endsWith("-" + suffix))!;
      expect(roomLabel(room)).toBe(label);
      expect(graph.zones[room.nodeId].label).toBe(label);
      expect(
        points
          .filter((p) => p.roomId === room.id)
          .every((p) => p.label.startsWith(label + " · ")),
      ).toBe(true);
    }
    expect(
      config.rooms!.some(
        (r) => r.displayName === "Guidance" || r.label === "Guidance",
      ),
    ).toBe(false);
    expect(
      config
        .rooms!.filter(
          (r) =>
            r.kind === "toilet" ||
            r.label === "Stock Room" ||
            r.label === "Faculty Room",
        )
        .every((r) => r.number === undefined),
    ).toBe(true);
  });
  it(`${config.id}: embeds the same numbered names in the 3D model and downloadable bundle`, async () => {
    await MeshoptDecoder.ready;
    const doc = await new NodeIO()
        .registerExtensions(ALL_EXTENSIONS)
        .registerDependencies({ "meshopt.decoder": MeshoptDecoder })
        .read(`public/models/${config.id}-rooms.glb`),
      files = unzipSync(
        new Uint8Array(
          await readFile(`public/models/${config.id}-rooms-bundle.zip`),
        ),
      ),
      metadata = JSON.parse(strFromU8(files[`${config.id}-rooms.json`]));
    for (const [suffix, label] of Object.entries(expected)) {
      const room = config.rooms!.find((r) => r.id.endsWith("-" + suffix))!,
        node = doc
          .getRoot()
          .listNodes()
          .find(
            (n) =>
              n.getExtras().role === "label" &&
              n.getExtras().roomId === room.id,
          )!;
      expect(node.getExtras().text).toBe(label);
      expect(
        roomLabel(metadata.rooms.find((r: { id: string }) => r.id === room.id)),
      ).toBe(label);
    }
    expect(Buffer.from(files[`${config.id}-rooms.glb`])).toEqual(
      await readFile(`public/models/${config.id}-rooms.glb`),
    );
  });
}

it("renaming the numbered room labels does not invalidate the existing calibration door IDs", () => {
  const config = buildingSchema.parse(admin),
    [left, right] = floorCalibrationDoorPair(config, 0);
  expect(
    isFloorCalibrationPair(
      config,
      { ...left, label: "Stock Room · Door" },
      { ...right, label: "IT Hub · Door" },
    ),
  ).toBe(true);
  expect(right.label).toBe("ICT 101 · Door");
  expect(ynares.rooms.find((r) => r.label === "Darwin")!.number).toBe(
    "302/303",
  );
});
