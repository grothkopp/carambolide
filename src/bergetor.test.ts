import { expect, test } from "vitest";
import courses from "./bahnen.json" with { type: "json" };
import { anlauf } from "./anfahrten";
import { kursrand, TORHALBE, wandKoerper } from "./kursrand";
import { firstContact, fixtures } from "./hofplan";
import { yardKleinteile } from "./kleinteileplan";
import { WIDTH } from "./bildraum";

test.each([180, 240])("Jeder Bergehof hat ein geschlossenes Tor und eine freie Zufahrt bei %i", (height) => {
  for (const [id, course] of Object.entries(courses)) {
    const [px, dy] = course.park;
    const y = height * 0.6 + dy;
    const walls = kursrand(anlauf(id, height), height, y).map(wandKoerper);
    const leaves = walls.filter((w) => w.mesh === "bergetor");
    expect(leaves, id).toHaveLength(2);
    for (const offset of [-14, 0, 14]) {
      const hit = firstContact(walls, px, y + offset, 1, 0);
      expect(hit?.object.mesh, id).toBe("bergetor");
      expect(hit!.distance, id).toBeLessThan(WIDTH - px);
    }
    leaves[0].y -= TORHALBE;
    leaves[1].y += TORHALBE;
    for (const offset of [-18, 0, 18]) {
      expect(firstContact(walls, px, y + offset, 1, 0), id).toBeUndefined();
      // The truck reverses in on the bay centreline; test both tyre tracks through the yard.
      expect(firstContact(fixtures(height, course), px + 18, y + offset, 1, 0), id).toBeUndefined();
    }
    for (const prop of yardKleinteile(height, course)) {
      if (prop.x >= px - 9) expect(Math.abs(prop.y - y), id).toBeGreaterThan(18 + prop.size * 0.45);
    }
  }
});
