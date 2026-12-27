-- id: made from the player's secret key, which is never stored
CREATE TABLE players (id TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER NOT NULL, day INTEGER NOT NULL DEFAULT 0, used INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
CREATE TABLE groups (code TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE members (code TEXT NOT NULL, player TEXT NOT NULL, joined INTEGER NOT NULL, PRIMARY KEY (code, player)) WITHOUT ROWID;
CREATE INDEX members_player ON members (player);
-- one finished lap. board: track plus the version of its road and handling. ms: time in thousandths. splits: time at each gate, JSON
CREATE TABLE runs (id TEXT PRIMARY KEY, player TEXT NOT NULL, track TEXT NOT NULL, board TEXT NOT NULL, ms INTEGER NOT NULL, splits TEXT NOT NULL, top REAL NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX runs_player ON runs (player, board, ms);
-- the recording of a player's best lap on a board, packed by js/lap.js
CREATE TABLE laps (run TEXT PRIMARY KEY, data BLOB NOT NULL);
