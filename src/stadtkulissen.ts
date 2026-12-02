type Prop = [string, number, number, number, number?];
type Setting = { north: Prop[]; south: Prop[]; distant: Prop[] };

export const stadt: Record<string, Setting> = {
  lieferfenster: {
    north: [
      ["brickWorks", 36, 31, 6.8, 0.04],
      ["waterTower", 96, 25, 6],
      ["brickWorks", 232, 24, 6.9, -0.05],
      ["citySkip", 296, 29, 6.2, 0.14],
    ],
    south: [
      ["citySkip", 18, 7, 6.3, -0.18],
      ["brickWorks", 292, 16, 6.5, 0.08],
    ],
    distant: [
      ["brickWorks", 32, -210, 8, 0.03],
      ["waterTower", 118, -172, 7],
      ["brickWorks", 248, -148, 8, -0.08],
      ["citySkip", -36, 98, 6.5, 0.2],
      ["waterTower", 334, 140, 7],
      ["brickWorks", 92, 368, 8, -0.12],
      ["brickWorks", 260, 424, 8, 0.06],
    ],
  },
  wagenschuppen: {
    north: [
      ["brickWorks", 28, 30, 7.2, 0],
      ["brickWorks", 112, 26, 7.1, 0],
      ["brickWorks", 204, 26, 7.1, 0],
      ["waterTower", 292, 24, 6.4],
    ],
    south: [
      ["citySkip", 22, 8, 6.2, 0.15],
      ["citySkip", 296, 10, 6.4, -0.2],
    ],
    distant: [
      ["brickWorks", 48, -220, 8.2, 0],
      ["brickWorks", 162, -220, 8.2, 0],
      ["waterTower", 274, -185, 7],
      ["brickWorks", -42, 120, 7, 0.05],
      ["citySkip", 342, 130, 6.4, -0.1],
      ["brickWorks", 118, 380, 8, 0],
      ["waterTower", 272, 420, 7],
    ],
  },
  flachwagen: {
    north: [
      ["waterTower", 38, 25, 6.6],
      ["brickWorks", 98, 29, 6.7, -0.04],
      ["brickWorks", 268, 26, 7.1, 0.06],
    ],
    south: [
      ["citySkip", 26, 9, 6.1, 0.24],
      ["waterTower", 298, 14, 6.5],
    ],
    distant: [
      ["waterTower", 56, -196, 7.2],
      ["brickWorks", 218, -204, 8, 0.05],
      ["citySkip", 298, -118, 6.5, -0.2],
      ["brickWorks", -34, 114, 7, 0.1],
      ["brickWorks", 64, 376, 8, -0.08],
      ["brickWorks", 248, 418, 8, 0.04],
    ],
  },
  hochbahn: {
    north: [
      ["brickWorks", 34, 32, 7.1, 0.06],
      ["waterTower", 104, 24, 6.2],
      ["brickWorks", 226, 23, 6.8, -0.06],
      ["waterTower", 296, 26, 6.4],
    ],
    south: [
      ["citySkip", 20, 10, 6.5, -0.15],
      ["brickWorks", 288, 15, 6.6, 0.05],
    ],
    distant: [
      ["brickWorks", 38, -216, 8, -0.04],
      ["waterTower", 132, -196, 7],
      ["brickWorks", 262, -152, 8, 0.08],
      ["citySkip", -38, 116, 6.4, 0.18],
      ["waterTower", 338, 134, 6.8],
      ["brickWorks", 104, 372, 8, 0.06],
      ["brickWorks", 276, 426, 8, -0.08],
    ],
  },
};
