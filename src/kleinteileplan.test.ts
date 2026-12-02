import { expect, test } from "vitest";
import courses from "./bahnen.json";
import { fixtures, scenery } from "./hofplan";
import { piecesOf, smallMeshes, yardKleinteile } from "./kleinteileplan";

test.each([180, 240])("Jeder Zielhof hat lose Einzelteile und freie Trefferflächen bei Höhe %d", (height) => {
  for (const [id, course] of Object.entries(courses)) {
    const fixed = fixtures(height, course);
    const background = scenery(height, fixed, course);
    const props = yardKleinteile(height, course);
    expect(props.length, id).toBeGreaterThan(0);
    for (const prop of props) {
      expect(smallMeshes, id).toContain(prop.mesh);
      expect(piecesOf(prop).length, id).toBeGreaterThan(1);
      expect(
        background.some((p) => p.x === prop.x && p.y === prop.y && p.mesh === prop.mesh),
        id,
      ).toBe(false);
    }
    expect(
      background.filter((p) => ["barrels", "tyres", "cones"].includes(p.mesh)),
      id,
    ).toEqual([]);
  }
});
