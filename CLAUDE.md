# Restwert

The pull gesture may start anywhere on the sand. The nose and strength arrow follow the aim while dragging. On release the car rolls along its longitudinal axis until it stops. Mouse and touch share the same pointer events, and cancelling a gesture restores the previous heading.

Loose scrap reacts to each new pass individually. A central hit carries the piece forward, a glancing hit pushes it aside, and both leave the car’s trajectory intact.

Keep the lowest stroke count from completed rounds separately for each course in the current tab session. Replay and reload keep the record. When session storage is unavailable, replay still keeps it in memory.

The top-right menu holds restart and sound. Restart is available even while rolling or towing. A touch on the sand dismisses the open menu before the next pull.

Course layouts in `bahnen.json` place starts, parking bays, wrecks, scrap and bank segments relative to the driving baseline at 60% of the field height. Blender reads the same data for the ground markings.
