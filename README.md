# Driftline

A time-trial racing game for Meta Quest, shown on one flat screen and played with the Touch controllers.

It is a plain static website with no build step. Any HTTPS web host can serve this folder as it is; `index.html` is the page to open in the Quest browser. To run it on a computer, start a local server in this folder (`npx serve`) and use the keyboard.

- `js/tracks/` holds the tracks. `TRACKS.md` explains how to add one.
- `js/physics.js` is the car. The `TYRE` table sets grip and drift for each surface.
- `js/themes.js` is the look of each place.
- `js/xr.js` puts the picture on the screen in the headset.
- `vendor/` holds three.js and the Barlow Condensed font with their licences.

`view.html` is a viewer for looking at tracks and the car while building.
