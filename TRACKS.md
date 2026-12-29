# Adding a track to Driftline

A track is one small data file. The game builds the road, walls, scenery, crowd, signs, checkpoints and collision from it.

1. Copy `js/tracks/ember-ridge.js` to `js/tracks/my-track.js` and change the `id` to `my-track`.
2. Edit the points.
3. Add `'my-track'` to the list in `js/tracks/index.js`. It now shows up under Track in the menu.

## The file

```js
export default {
  id: 'my-track',            // same as the file name
  name: 'My Track',
  weather: 'sunset',         // the weather it starts with, one of the theme's `weathers`
  theme: 'coast',            // coast, redisland, whiteshore, christmas, snowday, mela, otherworld, bloom, prism, poster, op, city, deep or eyes (see js/themes.js)
  seed: 5,                   // a different number gives different hills and trees
  blurb: 'One line for the menu',
  medals: [30, 32, 36, 45],  // seconds: author, gold, silver, bronze
  points: [ ... ],           // the road, in driving order
  pads: [ ... ],             // boost pads
  puddles: 0.18,             // optional, part of the flat tarmac under standing water (a look only, same grip)
  water: [ ... ],            // optional inlets and lakes
};
```

Units are metres. `x` runs east, `z` runs south and `y` is height. Sea level is 0.

## Points

The road runs in straight lines from point to point. Give a point a radius and it becomes a corner.

| Field | Meaning |
| --- | --- |
| `x`, `z` | Position. Always needed. |
| `y` | Height of the road here. Heights are blended smoothly between points. |
| `r` | Corner radius. 30 is a hairpin, 45 a normal corner, 90 a fast sweeper. |
| `bank` | How much the corner leans. 1 is normal, 2.4 is a steep bowl. |
| `g` | Fixed slope at this point: 0 is flat, 0.15 climbs 15 cm per metre. Use it for ramps. |
| `on` | Changes the road from here on, until something else changes it (see below). |
| `start`, `cp`, `finish` | Start line, checkpoint, finish line. Set to 1. |
| `gap`, `gapEnd` | The road stops at `gap` and starts again at `gapEnd`. This makes a jump. |
| `loop` | `{ shift: 23, r: 18 }` makes a loop. `shift` moves the exit sideways so it misses the entry. The road must run along `x` here, on flat ground (`g: 0`). |

`on` takes any of these:

- `surf`: `tarmac`, `dirt`, `ice`, `grass`, `neon` or `wood`
- `w`: road width. Roads have no side walls, so give them room: 23 to 25, and 28 to 32 where the car slides a lot
- `lipL`, `lipR`: the left or right edge curls up into a wall this many metres high that you can ride, 0 or 8 to 15
- `bump`: a rounded road that is higher in the middle, 0 to about 1

## Boost pads and water

- `{ x: -200, z: 180, u: 0, k: 1 }` puts a pad at the closest piece of road. `k: 1` is turbo and `k: 2` is super turbo. `u` moves it sideways and `half` sets half its width.
- Four more pads change the car for a moment. They only act where they stand; everywhere else the handling is the same:
  - `k: 3` reactor: the car floats, so a long gap can be crossed. `time` is how long, 1.8 s if left out.
  - `k: 4` engine off: no gas for `time` seconds, 3 if left out. Put it before a downhill stretch, and a turbo after it: any turbo starts the engine again.
  - `k: 5` springboard: throws the car up. `up` is the speed upwards in m/s, 13 if left out.
  - `k: 6` cruise: holds the speed the car has for `time` seconds, 3 if left out.
- `{ pts: [[150, -420], [128, -190]], r: 34 }` cuts a channel of water along those positions.

## What works well

- Put a turbo pad 60 to 100 m before a loop. Arrive fast: the two loops here are taken at roughly 250 km/h or more.
- For a jump, ramp up with `g` between 0.10 and 0.15 and land on a slope of about -0.12. Gaps of 40 to 60 m suit 180 to 230 km/h, and longer gaps need a super turbo.
- Leave at least 40 m of straight road before the start line's first corner and about 90 m after the finish.
- Put a checkpoint after every hard section, never in the middle of one.
- Keep separate pieces of road at least 14 m apart, or 9 m apart in height when they cross.
- "corner too tight" in the browser console means the radius does not fit between its neighbours. Use a smaller `r` or move the points apart.

## Open edges

Nothing holds the car on the road. The ground is raised to the edge of the road, so a car that runs wide can drive back on, and the game puts it back at the last checkpoint when it has fallen, landed in water or stayed off for five seconds. Neon road, roads more than about 40 m above the hills and water channels keep their drop. Lean the corners with `bank: 1.3` to `1.6` where there is a drop beside them.

## Guardrails

`rail: 1` in a point's `on` puts a guardrail on both sides from there on, `rail: 0` ends it, and a gap for a jump has none. The car scrapes along it and drives on. It is for first tracks: everywhere else the road stays open.

## Small sections that make a track different

What Trackmania's own campaign maps mix, and the game now has:

- **Curved edges** you drive between: `bites: [{ x: 0, z: 300, side: -1, in: 8, len: 40 }]` next to `points`. The edge comes `in` metres into the road from the left (-1) or right (1) over `len` metres and goes back out. Several in turn leave a straight lane; two at the same spot make a gate; `in` more than half the road makes the driver weave. Leave at least 8 m free.
- **Blocks in the road**: `islands: [{ x: 0, z: 300, u: -6, w: 6, len: 14 }]`, `u` metres right of the middle. `way: -1` or `1` tells the computer driver on which side to pass.
- **Leaning road**: `tilt: 20` in a point's `on` leans the road that many degrees, right side down (minus: left side down), also where it runs straight, until the next `tilt`. Up to 22 works.
- **Bends that lean the wrong way**: `bank: -1.5` on a wide bend (radius 130).
- **Narrow road**: `w: 11` in `on` for 100 m or so.
- **Steps down**: short jumps, `gap` and 26 m on `gapEnd` 5 m lower, one after the other.

- **Ramps on the road**: `ramps: [{ x: 0, z: 300, u: 0, w: 7, len: 18, h: 1.8 }]`, `h` metres high at the end. Several side by side make a choice. `way: 0` on all but one tells the computer driver which to take. A block 25 m behind a ramp, with `over: 1`, is there to be jumped.
- **Surface change halfway through a bend**: two bends the same way with the new `surf` on a point between them. Grip drops at once on dirt and ice, so make the road 30 m wide there.
- **A bend that tightens**: many short pieces the same way, each with a slightly smaller radius (nautilus winds in from 168 m to 44 m). Bends made of pieces about 13 m long, with the radius easing in and out, drive better than one arc between two straights.
- **A crest that hides a bend**: climb 11 m over 120 m, `g: 0` at the top, then the bend at once, going down.
- **A jump that lands in a bend**: `gapEnd` on a road 34 m wide, and a bend of radius 95 or more straight after it.

Edges, blocks and ramps are solid. The car slides along them and loses speed. `blocks: ['#d8202f', '#2456c8', '#ffffff']` next to `points` sets their two side colours and the top.

One map, one idea: the world and the challenge belong together, and four or five sections build that one challenge up.

| Map | World | Challenge |
| --- | --- | --- |
| needle-eye | a canyon | the walls close in: one side, both sides, past the middle |
| pinball | a neon table | round bumpers, three lanes, flippers, the drain |
| rough-sea | the open sea in a storm | the road rolls with you, then against you, then drops away |
| old-coaster | the fair at sunset | first drop, banked hairpins, camel humps, missing planks, helix |
| black-run | an expert ski slope | humps hide the bends, slalom poles, ski jump |
| spring-thaw | melting snow | mud, ice and wet grass, changing in the middle of each bend |
| nautilus | the reef at night | winds up one shell, leaps out, unwinds down the other |
| hopscotch | a playground | choose a ramp, hop blocks, skip stones, ride the slide |

Scenery switches these use, next to `points`: `shore: -400` moves the coast (metres from the middle of the track to the sea; a large number keeps the track inland), `stilts: 1` keeps the ground from being raised to the road, `low: 14` keeps houses that many metres further under a road in the city.

## Tall walls

`lipL: 15` on a right-hand corner (or `lipR: 15` on a left-hand one) puts a wall on the outside, like a well of death.

- Switch it on about 50 m before the corner and off again just after it. It needs about 40 m to grow and to shrink.
- Give the corner `bank: 0`, a radius of 40 to 50, and checkpoints outside the wall section.
- Four corners in a square, each with a radius of half the side, make a spiral. Drop or climb about 20 m per lap so the laps clear each other.
- End the wall about 60 m before the finish, so nothing closes in the end of the course.
- Both sides at once make a half-pipe. The wall works on every surface.

## Checking it

Node.js is enough for the first four. Run them from the main folder of the project, and make an `out` folder there first.

- `node test/plot.mjs my-track` draws a map and lists places where two pieces of road are too close.
- `node test/drive.mjs my-track 0.6,0.8,1,1.1` lets the computer driver race it at four skill levels. Set the author medal just under the best time, gold about 6% above it, silver about 18% above and bronze about 45% above.
- `node test/restart.mjs my-track` starts from standstill at every checkpoint with a slightly unsteady driver. If a jump cannot be cleared that way, players get stuck: add a super turbo or shorten the gap.
- `node test/open.mjs my-track` drives on the real landscape with the game's own put-back rule, from a clean driver to a very clumsy one. The clean drivers at 0.72 must not be put back at all. It also says if the ground comes up through the road.
- `node test/solids.mjs my-track`, then `node test/flatout.mjs my-track 10 6`, searches for a way round with the gas held down and no brakes, and says where it has to lift. `node test/replay.mjs my-track` drives what it found in the real game. The two numbers are how many drives it keeps and how often it may lift; a harder track needs more, such as `10 14`.
- `node test/solid.mjs my-track` throws the car off the road and `node test/clip.mjs my-track` looks for things standing inside each other.
- Open the game with `?track=my-track` at the end of the address to start on it.

## Letting the computer find a track

`tools/forge` lays out tracks from pieces, races them, judges them and keeps changing the best ones. Its own README explains it.

## A new look

Add an entry to `js/themes.js`. It holds the sun, sky, haze, ground colours, sea, hills and trees. Use its name as `theme`. `ground` tints the land, `dirt`, `turf` and `wood` the road. `decor: 'christmas'` or `'mela'` adds the festive scenery from `js/decor.js`, and `land.hug` keeps the ground that many metres below the road.

`wild: 1` in a theme makes it a place on another world, like `otherworld` in Lagoon Nebula: `js/world/jungle.js` builds cliffs, palms, ferns, waterfalls and floating islands, the road's edges glow, `ice` is drawn as a stream (same grip), gates are stone, and there are no stands, lamps or corner boards. Such a track can also have:

- `hills: [[x, z, radius, height]]`: raises the land, so that the road does not stand on stilts.
- `isles: [[x, y, z, size, falls]]`: floating islands at fixed places. More are scattered in the distance.
- `pools: [{ x, z, y, r, from }]`: a pool, with a waterfall from an island at height `from`.
- `streams: [[from, to, side, off, wide]]`: water beside the road between two distances in metres; `side` is -1 or 1.

`scenery` in such a theme picks another set of things to build, from `js/world/trips.js`: `bloom` (mushrooms, in Mushroom Trip), `prism` (crystals and turning rings of light over a mirror sea, in Kaleidoscope) or `poster` (striped hills, balls and daisies, in Daydream). `road`, `tones` and `hue` set its colours. `float: 1` leaves out everything that holds the road up. `land.valley` lets the ground drop that many metres where the road jumps, so no hill stands in the flight. Tracks there can also have:

- `giants: [[x, z, radius, height of the rim]]`: a mushroom big enough to drive round (`bloom`).
- `arches: [metres, ...]`: rainbows over the road at these distances (`poster`).
- `giants: [[x, z, scale], ...]`: very large daisies, lollipops and balls (`poster`).
- `portals: [[metres, radius], ...]`: a great disc across the road with a hole to drive through, a spiral in `op`, an eye in `eyes`.
- `frames: [[from, to, every, radius], ...]`: a tunnel of square frames, each turned a little further (`op`).
- `ribs: [[from, to, every], ...]` and `jellies: [[x, z, scale, height], ...]`: a ribcage over the road and large jellyfish (`deep`).
- `sky`: how high the hanging city's streets are, in metres (`city`).

Four more places are built in `js/world/wonders.js`: `op` (Hypnosis), `city` (Upside Down), `deep` (Deep Dream) and `eyes` (Wide Awake). In a theme, `road.paint` and `ground.paint` are GLSL that repaints the road or the land, and `head` holds the functions they use. The car runs into the shapes of a kit as they are: `slices()` measures them.

`node tools/trips.mjs` paints the skies.

## Weather

`js/weather.js` lists the kinds of weather: sky picture, light, haze, how wet it is, rain or snow in the air, lamps. It changes only the look, never the grip. A theme's `weathers` says which ones fit that place, and the player can pick one under Weather in the main menu. `light: { rain: { fog: 0.002 } }` in a theme changes single values for that place. For a new sky, run `tools/blender/ground.py sky` on a CC0 picture, put the sun column it prints into `at`, and add a line to `ASSETS.md`.

- Everything must be drawn with `lit()` and `haze()` from `js/gfx.js`. Then it gets wet, snowy and lit by lamps by itself.
- `node test/weather.mjs out/weather my-track` takes a picture in every weather.

## Putting it online

The page lists its scripts with a version number so that no browser mixes old and new files. Run `node tools/version.mjs` after any change: it raises the number and refreshes the list. For a new track, or a changed road, run `node tools/boards.mjs` and then `node test/golden.mjs --write` too. The first starts the track's score board.

Each track has a picture on its card in the menus, `img/tracks/<id>.jpg`. `node test/cards.mjs <id>` takes it: `SHOTS` at the top of that file says when and from where. Take it again when the track or its scenery changes.
