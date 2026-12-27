# Driftline

A time-trial racing game for Meta Quest, shown on one flat screen and played with the Touch controllers.

It is a plain static website with no build step. Any HTTPS web host can serve this folder as it is; `index.html` is the page to open in the Quest browser. To run it on a computer, start a local server in this folder (`npx serve`) and use the keyboard.

- `js/tracks/` holds the tracks. `TRACKS.md` explains how to add one.
- `js/physics.js` is the car. The tables at the top set the engine, turning, grip and drift. `node test/handling.mjs` prints how the car behaves next to numbers published for Trackmania's Stadium car (trackmania.wiki, and the notes in cheatoskar/trackmania-internals).
- `js/themes.js` is the look of each place.
- `index.html` is the start page. `js/screens.js` draws the menus and results inside the picture, `js/hud.js` the race display and the basic shapes, and `PAGES` in `js/main.js` says what each menu row does. `node test/ui.mjs` takes a picture of every screen. `node test/art.mjs` redraws the controller sheet and the icons.
- `js/xr.js` puts the picture on the screen in the headset.
- `vendor/` holds three.js and the Barlow Condensed font with their licences.

`view.html` is a viewer for looking at tracks and the car while building.
- `js/mymaps.js` is the "Load a Trackmania map" button. It takes a map or a replay. `js/tmrun.js` follows the recorded drive in the file, which gives the exact way through loops, walls and jumps, and takes the road's middle and flatness from the blocks. `js/trial.js` then test drives the result and fills in jumps that a careful driver can't clear. Without a recorded drive, `js/tmmap.js` finds the way from the blocks alone. `node test/realmap.mjs <files>` loads and races your own files in the real game. The file is read in the browser and never uploaded. Only the rebuilt road is kept, in the browser's own storage. Please don't add Trackmania maps to this repository: they belong to their authors and to Ubisoft Nadeo. `node test/tmmap.mjs` checks the block shapes with made-up maps, and `node test/mapfile.mjs` tries the button in a browser. `vendor/gbx.js` reads the file format (from gbx-ts, MIT).
