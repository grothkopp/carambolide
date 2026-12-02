import type { Course } from "./hofplan";

const fragments = {
  oilDrum: ["oilDrumFold", "oilLid"],
  blueDrum: ["blueDrumFold", "oilLid"],
  ochreDrum: ["ochreDrumFold", "oilLid"],
  roadTyre: ["tyreStrip", "tyreStrip"],
  yardCone: ["coneFoot", "coneTip"],
  slatBox: ["looseSlat", "looseSlat", "looseSlat"],
} as const;
export type SmallProp = { mesh: keyof typeof fragments; x: number; y: number; size: number; angle?: number };
export const smallMeshes = [
  ...new Set<string>([...Object.keys(fragments), ...Object.values(fragments).flat()]),
];
export const piecesOf = (prop: SmallProp) => fragments[prop.mesh];

export function yardKleinteile(height: number, course: Course): SmallProp[] {
  const h = height * 0.6;
  const props: SmallProp[] = [];
  function add(mesh: SmallProp["mesh"], x: number, y: number, size: number, angle = 0) {
    props.push({ mesh, x, y, size, angle });
  }
  function drums(x: number, y: number, size: number) {
    add("oilDrum", x - 3, y, size);
    add("ochreDrum", x + 5, y + 1, size);
    add("blueDrum", x + 2, y - 5, size);
  }
  function tyres(x: number, y: number, size: number) {
    add("roadTyre", x, y, size);
    add("roadTyre", x + 8, y - 3, size * 0.88);
    add("blueDrum", x + 13, y - 6, size * 0.9);
  }
  if (!("kulisse" in course)) {
    tyres(19, h - 44, 8);
    drums(77, h - 76, 8);
    tyres(288, h - 67, 9);
    tyres(72, height - 2, 9);
    drums(297, h + 33, 8);
    for (const [x, y] of [
      [280, h + course.park[1] + (course.ground === "prall" ? -28 : 28)],
      [23, h - 11],
    ]) {
      add("yardCone", x - 1, y, 7);
      add("yardCone", x + 6, y - 2, 7);
    }
    add("slatBox", 55, h - 57, 8, -0.13);
  } else if (course.kulisse === "kippwerk") {
    drums(227, h - 82, 8);
    tyres(262, height - 4, 8);
    drums(297, height - 5, 7);
  } else if (course.kulisse === "staubtrichter") {
    tyres(295, h - 72, 7);
  } else {
    const ice = course.ground === "groundIce" || ("habitat" in course && course.habitat === "groundIce");
    const city = course.ground === "groundCity";
    add(ice ? "yardCone" : "slatBox", 72, h + 35, 7, 0.22);
    add(city ? "blueDrum" : ice ? "slatBox" : "ochreDrum", 246, h - 36, 7.7, -0.18);
  }
  return props;
}
