# Driftline

A time-trial racing game for Meta Quest, shown on one flat screen and played with the Touch controllers.

It is a plain static website with no build step. Any HTTPS web host can serve this folder as it is; `index.html` is the page to open in the Quest browser. To run it on a computer, start a local server in this folder (`npx serve`) and use the keyboard.

- `js/tracks/` holds the tracks. `TRACKS.md` explains how to add one.
- `js/physics.js` is the car. The tables at the top set the engine, turning, grip and drift. `node test/handling.mjs` prints how the car behaves next to numbers published for Trackmania's Stadium car (trackmania.wiki, and the notes in cheatoskar/trackmania-internals).
- `js/themes.js` is the look of each place, `js/weather.js` the light, sky and air over it. `js/look.js` holds the materials of the new look, on for themes with `look: 1` when the address has `?new`. `js/world/lamps.js` puts up the floodlights, `js/world/air.js` is rain and snow. `node test/weather.mjs <folder> <track>` takes a picture in every weather.
- `index.html` is the start page. `js/main.js` starts the game, and its parts are in `js/app/`: `core` (shared settings, renderer and `g`, the state of the session), `load` (builds a track), `race` (start, checkpoints, finish), `ghosts` (recorded laps), `camera`, `carview`, `pages` (what each menu row does), `startpage`, `headset` and `frame` (one picture). `js/screens.js` draws the menus and results, `js/hud.js` the race display and the basic shapes.
- `js/world.js` builds the scenery from `js/world/`: `land`, `road`, `structures`, `planting`, `props`, `scatter`. `js/decor.js` adds the festive things.
- `node test/golden.mjs` fails when the handling or a track has changed. `node test/looks.mjs <folder>` takes the same pictures of every track each time, for before and after. `node test/ui.mjs` takes a picture of every screen. `node test/art.mjs` redraws the controller sheet and the icons.
- `js/net.js` is friends: times per track and per player, groups and sending laps to the score server in `server/` (see its README). It is switched off on `localhost`, unless the address names a server with `?server=`. `js/lap.js` packs and checks a recorded lap.
- `js/boards.js` is made by `node tools/boards.mjs`. Run that after changing a track's road or the handling on purpose: it starts a new score board for the tracks concerned, so old and new times never mix. Scenery, themes, names and medals don't count. `test/golden.mjs` fails when it was forgotten.
- `lab.html` is the test drive for the new look, not linked from the game: `js/assets.js` loads what is in `assets/` (sources in `ASSETS.md`), `js/look.js` holds the new materials, `js/lab.js` the scene and `js/labpage.js` the speed test. `node test/lab.mjs` takes its pictures and runs the speed test in an emulated headset.
- `js/carmodel.js` is the car: colours, lacquer, lamps, rain on the panels, and the light one-piece ghost. Its shape and paint picture come from `tools/blender/car.py`. `node test/car.mjs <folder>` takes pictures from all sides, also in other colours and weather.
- `node tools/version.mjs` raises the version and the file list in `index.html`. Run it last, just before pushing to `main`.
- `js/xr.js` puts the picture on the screen in the headset.
- `vendor/` holds three.js and the Barlow Condensed font with their licences.

`view.html` is a viewer for looking at tracks and the car while building.
- `js/mymaps.js` is the "Load a Trackmania map" button. It takes a map or a replay. `js/tmrun.js` follows the recorded drive in the file, which gives the exact way through loops, walls and jumps, and takes the road's middle and flatness from the blocks. `js/trial.js` then test drives the result and fills in jumps that a careful driver can't clear. Without a recorded drive, `js/tmmap.js` finds the way from the blocks alone. `node test/realmap.mjs <files>` loads and races your own files in the real game. The file is read in the browser and never uploaded. Only the rebuilt road is kept, in the browser's own storage. Please don't add Trackmania maps to this repository: they belong to their authors and to Ubisoft Nadeo. `node test/tmmap.mjs` checks the block shapes with made-up maps, and `node test/mapfile.mjs` tries the button in a browser. `vendor/gbx.js` reads the file format (from gbx-ts, MIT).
