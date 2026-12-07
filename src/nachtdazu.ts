import type { Licht } from "./nachtwagen";
import reiheStadt from "./assets/studie/reihe-stadt.webp";
import reiheDschungel from "./assets/studie/reihe-dschungel.webp";
import reiheEis from "./assets/studie/reihe-eis.webp";
import reiheWueste from "./assets/studie/reihe-wueste.webp";
import tiereWueste from "./assets/studie/kleintiere-nachmittag.webp";
import tiereStadt from "./assets/studie/kleintiere-nacht.webp";
import tiereEis from "./assets/studie/kleintiere-tag.webp";
import huegelEis from "./assets/studie/huegel-tag.webp";
import sandwind from "./assets/studie/sandwind.webp";
import buschDschungel from "./assets/studie/busch-dschungel.webp";

// The sprites' sheets a picture needs before it shows, in its light, and with them the rendered stand-ins for what
// the game paints in code (`nachtton.ts`: the city's scooters, pigeons, bats and newspaper by night, the ice world's
// snowmen, hare and gull by day, the desert's cacti and the jungle's palms in their light) and the mounds its snow
// drift is heaped from (`dickicht.ts`), and the jungle's bushes its thicket is heaped from. Otherwise what the game
// paints in code in the desert and the jungle stays as it paints it. The desert's sheet is the streamers of sand a
// gust blows over the map (`sandwind.ts`).
export const DAZU: Record<Licht, [string, string][]> = {
  nacht: [
    ["nachtreihe-stadt", reiheStadt],
    ["nachtkleintiere", tiereStadt],
  ],
  tag: [
    ["tagreihe-eis", reiheEis],
    ["tagkleintiere", tiereEis],
    ["eishuegel", huegelEis],
  ],
  nachmittag: [
    ["sandwind", sandwind],
    ["nachmittagreihe-wueste", reiheWueste],
    ["nachmittagkleintiere", tiereWueste],
  ],
  dschungel: [
    ["dschungelbusch", buschDschungel],
    ["dschungelreihe-dschungel", reiheDschungel],
  ],
};
