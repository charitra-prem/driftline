# The track forge

A loop that lays out tracks from pieces, races each one without a browser, judges it, and changes the best ones to try again. First Flight, Timber Hop, Skyhook and Cold Engine came out of it, after ten rounds and a last polish by hand.

1. `briefs.mjs` says what kind of track is wanted: how long, which pieces and surfaces, easy or not.
2. `node tools/forge/forge.mjs stunt 240 1` runs a brief for 240 seconds with seed 1 and writes the ten best rows to `out/forge/stunt-1.json`. Add earlier result files, with commas between them, to go on from those. Run several seeds side by side.
3. `node tools/forge/show.mjs` draws the results as maps.
4. `node tools/forge/export.mjs out/forge/stunt-1.json 0 '{"id":"my-track",...}'` turns a row into a track file. Then go through "Checking it" in TRACKS.md: the forge knows nothing of the landscape, trees and posts.

Stop when a round brings no real gain. Look at the winner and drive it: the score is only a help.

## What the judge looks at

- **Fair**, by far the most weight: steady, fast and slow-reacting drivers have to finish. Slow-reacting drivers see everything 0.1 to 0.16 s late and steer unsteadily. On an easy track the 0.1 s drivers are never put back, the 0.12 s ones once at most, the 0.16 s ones twice at most. Being put back in the last quarter costs extra.
- **Restarts:** every checkpoint must work from standstill.
- **Gates:** flying into the beam of a gate counts as a crash.
- **Landings:** flying into a wall and losing a lot of speed at once feels like a crash, so it costs points.
- **Length and bends:** the ranges come from measuring Trackmania's own campaign maps. Easy 15 to 25 s with at most 2 bends in 10 s, middle 25 to 45 s with 2 to 3, hard 45 to 60 s with 3 to 4. Checkpoints 5 to 8 s apart, up to 10 on hard tracks.
- **Fun**, which is taste: gas held down, time in the air, on walls and in drifts, different pieces, changes of speed, roads that cross, and no long stretch where nothing happens.
