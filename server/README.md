# The score server

Keeps each player's times and the recording of their best lap, so friends can race each other whenever they like. It is a Cloudflare Worker with a D1 database, and fits in Cloudflare's free plan. Laps are in D1 rather than R2 because R2 needs a subscription checkout first.

- `src/index.js` is the whole server, `migrations/` the database. It shares `../js/lap.js` with the game: how a lap is packed (about 13 KB for 90 seconds) and what makes one count.
- The game's side is `js/net.js`. Ghosts are drawn in `js/app/ghosts.js`.

## Rules

- **Boards:** one per track, and in it one line per player with their best time. The id of a board comes from `js/boards.js` and changes when the track's road or the handling changes. The server reads that file from the published game, so it needs no update for a new track. Old times stay readable under `before`.
- **Players:** a random key made on the device. The server knows only its hash, the chosen name, the colour of the car and the laps. Clearing the browser's storage, or moving the game to another address, loses the key.
- **Groups:** whoever has the code can read the times and join. Anyone with a lap's id can load that lap.
- **Kept:** each player's best lap on each board with its recording, and the 20 latest times without. Loaded Trackmania maps have no board and are never sent.
- **Refused:** missed checkpoints, jumps, times that don't match the recording, more than 400 laps a day from one player. This is enough among friends. It does not stop someone who writes a program to cheat.

## Try it here

    npm install
    npm test                       # the server, with real driven laps
    node ../test/friends.mjs       # the whole flow in the game, with two players (needs playwright)
    node local.mjs                 # starts both and prints the address to open

## Publish it

It is online at https://driftline.charitraarora.workers.dev, the address in `SERVER` in `js/net.js`. Only a change in `server/` or `js/lap.js` needs a new version of it:

    npm run deploy                 # needs CLOUDFLARE_API_TOKEN (Workers Scripts and D1, edit) and CLOUDFLARE_ACCOUNT_ID in the environment
    node live.mjs                  # checks the real server with a made-up player, who is deleted again
