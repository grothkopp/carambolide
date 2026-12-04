# Carambolide

By default, pulling starts on or generously around the car (with a subtle grab ring when resting, off under reduced motion), while dragging anywhere else on the map pans with one finger or primary mouse drag. An opt-in toggle in the game menu (`Überall ziehen` / `Pull anywhere`, persisted in `localStorage`) restores dragging anywhere on the court to flick. The nose and strength arrow follow the aim while dragging. On release the car rolls along its longitudinal axis until it stops. Mouse and touch share the same pointer events, and cancelling a gesture restores the previous heading.

Loose scrap reacts to each new pass individually. A central hit carries the piece forward, a glancing hit pushes it aside, and both leave the car’s trajectory intact.

The club board opens at the game URL. The query parameter `bahn=<id>` starts any course in `bahnen.json` directly. Keep each course’s best completed score and earned contract in browser local storage. Finishing, reaching the course par and clearing the contract each grant a star. Awards accumulate across rounds. The long courses have a separate score namespace. Earlier short-course results stay with the earlier build. Keep an in-memory score when storage is unavailable.

The top-right menu holds restart and sound. Restart is available even while rolling or towing. A touch on the sand dismisses the open menu before the next pull.

Each course starts at the first point in `anfahrtslinien.json`. Its approach opens directly into the final courtyard through the gate in `anfahrten.ts`. Drawing and collision use the same wall endpoints. Keep oil drums, cones, loose tyres and crates out of the baked ground so they can break in either renderer. The yard entrance, parking bay, wrecks, scrap and local banks in `bahnen.json` use the driving baseline at 60% of field height. The course par covers the entire drive from the tee. Bevel outer bends along the angle bisector so a rebound can carry through the next leg. Keep lower-power shots unchanged when tuning the top end. Draw and test open water from the same banks and bridge footprints. Keep the tow road clear, open its sliding gate before entry and close it once the loaded truck has passed.

Use Carambolide as the player-facing title. Default to English and store the chosen menu language independently from the course records. Start the camera flyover only when the models are ready and the title has been visible for at least 2.4 seconds. In the atlas, the header play button and Escape start the selected playable stop; returning to the main menu keeps the atlas selection.

Compose the phone loading illustration and the club map in 9:16 portrait. Map stops follow the landmarks in each orientation.

The court fills the browser viewport edge to edge. Crop the rendered world around the car and point toward an offscreen parking bay. Size a full pull in CSS pixels from the viewport width, capped by the available height. Leave that drag distance plus finger clearance on all four sides of the car when automatically framing a shot. Keep the HUD, menu and post-pickup dialog over the court.

Open each round with a skippable camera pan from the parking bay to the car. Pulling zooms out around the car as a stationary screen focal point (never zooming back in if the player already manually zoomed out, only zooming further out as pull strength grows). If the car was panned close to a screen edge, pulling smoothly nudges the car inward in lockstep with the drag anchor so 100% full power (capped at 270 CSS px on wide desktop windows) is always reachable. Keep the launch framing through the roll and impact, then return to the resting car after a short pause. Reduced-motion mode skips the opening pan.

Two fingers pan and pinch the map around their midpoint. On desktop, scroll the wheel to zoom around the pointer or pan with a secondary drag or Shift and the primary button. Hold the inspected view until the next pull, then ease both position and zoom back into the shot.

The atlas has five planned stops per world in `welten.json`. Enable play only for IDs in `bahnen.json`. The loading yard uses the same ramp dimensions for Blender geometry and the driving plane. A missed jump returns to the last lie and spends the attempt.

The loading yard resets the wedged bus and raised deck on every restart. The other biomes use their own ground meshes and fallback views at both field heights. The ice rectangle in the course data defines both the visible ice and its lower rolling drag. Returning from a biome opens its atlas stop with the saved score.

Only the speed directed into a steel bank dents the front bumper. The second hard hit leaves it on the ground until a new round. The bumper and dry roadside brush are cosmetic.

The three-course club round starts from the club board and ends with a scorecard for this run. Replaying a hole replaces that hole’s entry. The board and atlas continue to show permanent per-course records.

Starting at an atlas stop returns to that stop after pickup. Each desert pit uses the ellipse in the course data for both its lip and its driving hazard. The quarry target tips the wagon and fills the pit until the next round.

Moving crossings use the same deck dimensions for rendering, support and carrying a resting car. The water and platform coordinates are relative to the course baseline. A missed shot taken from a moving deck returns to the same spot on that deck.

The jungle log and bridge share their release animation with the baked Canvas frames. The log moves its collision footprint downstream. The winch opens only the bridge deck across the flooded cut.

Pressrücken uses the shared ramp flight with a permanently open ice lip. The icebreaker bow rotates around its stern using the same pose for its collision hull, 3D model and baked Canvas frames.

All five city courses are playable, set in a nighttime metropolis with multi-story lit buildings, streetlamp pools, car/van headlights and nocturnal WebGL lighting (`mood = 3`), using the seamless transparent ground receiver (`landscape = 2`) like jungle and ice. Jungle renders dense rainforest canopy walls, overhanging trail foliage and a narrower earthen path (`mood = 1`); ice renders faceted polar ridges, harbour beacons and glacial daylight (`mood = 2`). Roads, eastern tow exits, unobstructed tee entries, city delivery streets, freight rail lines, tram tracks and elevated viaduct shadows extend continuously beyond the perimeter barriers across the whole map, with moving vans and trains rolling in from offscreen and props cleared from all corridors.

While aiming, draw an inked chalk sightline with a single-bounce bank-shot preview stub when aimed into a reflective steel bank, and stamp twin rubber burnout marks on high-power launches (`>= 68%`). Impact feedback uses pooled inked comic bursts, sparks, subtle directional camera kick (disabled under reduced motion) and procedural Web Audio accents alongside the recorded yard sounds.

Active three-course club rounds persist in browser session storage across reloads when the URL matches, and clear when returning to single-course play.

The world atlas switches worlds via directional signpost arrows (showing adjacent world names), world indicator dots, horizontal touch swipe (`touch-action: pan-y` on the vertical map viewport) and Left/Right keyboard arrows instead of a dropdown. Courses unlock progressively across the 20-course sequence once the previous course is completed (at least 1 star), while direct `?bahn=<id>` links remain playable. Completing the final course (`hochbahn`) shows a Grand Finale celebration with campaign star totals and routes cleanly back to the world atlas instead of looping back to the first course.

A carambolage counts the steel banks one flick touches while the car keeps rolling (`carambolage.ts`). Two banks call out a double, three or more a carambolage with a rising chime. The best chain per course persists under `restwert:carambolage:<id>`, shows in the result and on the course panel, and three banks earn the course's ◆ badge. It never changes strokes or stars.

The desert surroundings are drawn in code (`wuestenwelt.ts`): tone patches under the road, table mountains, cacti, raked bunkers, a driving range of nose-down wrecks and distance boards every 150 units of approach, counted back from the gate. They keep the tree clearance of `baumFrei` and block atlas props through `sperren`. City blocks get pavements, late shops with light on the kerb, rooftop neon and parked cars from `stadtlicht.ts`; the car's headlights are two cones.

The paint shop on the course board (`lackiererei.ts`) opens fleet paints by campaign stars and two workshop paints by carambolage badges, stored under `restwert:lack`. The comic shader tints only the teal bodywork of mesh `car` through the `lack` uniform, and `wagenlack.ts` repaints the approach spritesheet by the same teal rule. The canvas fallback car keeps its own colour.

Every breakable thing the car ploughs through in one flick lights a letter of KAPUTT in the HUD (`abriss.ts`); the sixth refunds that flick, never below zero. A hit X counts as a letter too. `abrissplan.ts` places the fodder from the approach polygon: a scrap or scooter barricade across the first leg in desert and city, a row of six local things (`kaputtreihe.ts`) beside the longest middle leg, and in jungle and ice an overgrown stretch (`dickicht.ts`) the car mills a lasting swath through. All of it is pass-through, so reference routes keep their line.

Damage has six levels (`wagenschaden.ts`), fed by the speed into a steel bank and a little by each wreck. The same level dents the yard mesh in the comic shader (`schaden` uniform), repaints the approach spritesheet (`schadensbild.ts`) and drops hubcap, doors, exhaust and boot lid where they came off (`blechteile.ts`); from level five the car smokes. It never changes the drive. The canvas fallback car stays undamaged.

Roadside wildlife (`kleintiere.ts`, species per biome in `kleintierplan.ts`) moves on its own outside the corridor and yard and stands still under reduced motion. Lizard, hare and pigeon flee the car. The game runs Phaser's Canvas renderer, where `setTint` does nothing: bake every colour into the texture.

Walls are drawn from a plan (`bandenplan.ts`) on the unchanged collision endpoints. Seeded by course id, one material from the biome's list runs for 64 to 136 units, carries on round bends and never repeats the previous kind. A rebounding bank always shows a light strike line and, where angled, ricochet stripes; a dead-stop yard edge gets a low kerb. Tall materials stand only where they cannot hide road or yard. The north yard edge is a backdrop row (`hofkulisse.ts`, texture `hof-kulisse` under the 3D layer) of sheds, containers, mesas, trees or city blocks, left open at roads, gates, corridors and water.

Where the atlas map is taller than its window, two chips (`kartenhinweis.ts`) count the stops hidden above and below. They let taps through to the stops beneath them. A locked course's play button on the board reads Locked; the line above it names the course to finish. On short landscape screens the board's start buttons stick to the bottom of the panel.

A wide window with a mouse (`GROSS` in `bildraum.ts`: 900 CSS px and a fine pointer) runs `DETAIL` up to 4 and `DICHTE` 4. The approach ground, walls and yard backdrop are then baked at 4 px per unit and cut into tiles of at most 2048 px (`landschaftsbild.ts`), and the approach car and roadside props load the `-4` sheets: 192 px car frames, 384 px prop tiles on three pages. The tiles draw on shared rounded screen edges, because the antialiased edges of two neighbouring images let the layer below show as a hairline at fractional zoom. They are plain textures on their own canvases: a `CanvasTexture` keeps a second copy of every pixel as image data. Phones keep one texture at 2 px per unit and the 96 px sheets. `werkstatt/anfahrtsbild.mjs` writes both sets. `DETAIL` stays at 4 so the WebGL yard picture stays under 2048 px, so a retina desktop stretches 4 px per unit over about 9 device pixels. Measured 4 December 2026 at 1280 × 720: 290 MB of textures against 171 MB on the phone path, same load time and frame times. Raising `DETAIL` alone had changed almost nothing visible (2 December 2026).
