# Chaos Post Denmark

One pager telling how and why the Chaos Post Denmark parody postal identity was made: the old Danish post crest given the Pesthörnchen treatment (the skull posthorn used by the CCC), for Labitat's postboxes, first deployed at BornHack 2026.

Static site, no build step. Open `index.html` or serve the folder with any static server.

The 3D postbox (`assets/postbox3d.js`) is the one built file. Its source is `src/postbox3d.js` (three.js). To change it: `npm install`, edit the source, then `npm run build:box`. The STL download (`assets/chaos-postbox.stl`) is exported from the same model in the browser with `chaosPostbox.exportSTL()`.

By Revillo (a.k.a. Ed). Assets shared with no copyright.
