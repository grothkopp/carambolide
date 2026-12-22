type Prop = [string, number, number, number, number?];
type Setting = { north: Prop[]; south: Prop[]; distant: Prop[] };

export const packeis: Record<string, Setting> = {
  schlepperkaje: {
    north: [
      ["iceCabin", 36, 32, 7, -0.05],
      ["harbourLamp", 94, 26, 6],
      ["quayBollards", 202, 24, 7],
      ["iceBank", 298, 19, 9],
    ],
    south: [
      ["quayBollards", 18, 6, 6],
      ["harbourLamp", 282, 5, 6],
    ],
    distant: [
      ["iceBank", 25, -190, 13],
      ["iceCabin", 68, -123, 9],
      ["iceBank", 238, -173, 19],
      ["harbourLamp", 309, -75, 8],
      ["iceCabin", 102, 375, 7],
      ["iceBank", 281, 430, 14],
    ],
  },
  schollenpost: {
    north: [
      ["iceCabin", 53, 26, 6.6, 0.2],
      ["harbourLamp", 127, 29, 6],
      ["iceBank", 270, 33, 12, -0.2],
    ],
    south: [
      ["iceBank", 14, 3, 7],
      ["iceBank", 302, 6, 8],
    ],
    distant: [
      ["iceBank", 31, -203, 12],
      ["iceBank", 103, -133, 19],
      ["harbourLamp", 205, -68, 7],
      ["iceBank", 278, -198, 11],
      ["iceCabin", 20, 391, 7],
      ["iceBank", 239, 410, 15],
    ],
  },
  pressruecken: {
    north: [
      ["iceBank", 30, 31, 9, 0.5],
      ["iceBank", 105, 26, 11, -0.3],
      ["windSock", 173, 22, 7],
      ["iceBank", 281, 29, 11, 0.4],
    ],
    south: [
      ["iceBank", 33, 9, 10],
      ["windSock", 252, 6, 5],
    ],
    distant: [
      ["iceBank", 10, -181, 18],
      ["windSock", 108, -142, 7],
      ["iceBank", 236, -219, 13],
      ["iceBank", 289, -125, 15],
      ["iceCabin", 178, 379, 6],
      ["iceBank", 30, 438, 13],
    ],
  },
  eisbrecher: {
    north: [
      ["harbourLamp", 16, 29, 7],
      ["iceCabin", 76, 24, 8],
      ["quayBollards", 231, 33, 6],
      ["harbourLamp", 296, 28, 8],
    ],
    south: [
      ["quayBollards", 19, 5, 7],
      ["iceBank", 287, 8, 7],
    ],
    distant: [
      ["iceCabin", 20, -188, 8],
      ["harbourLamp", 95, -119, 8],
      ["iceBank", 278, -209, 18],
      ["iceBank", 138, -75, 9],
      ["iceBank", 76, 349, 12],
      ["iceCabin", 247, 429, 8],
    ],
  },
};
