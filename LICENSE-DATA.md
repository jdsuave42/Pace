# MLB data license

The file `src/data/mlb.json` is derived from the Lahman Baseball Database,
2025 release (seasons through 2025).

Copyright © 1996–2025 SABR, via donation from Sean Lahman.

This derived dataset is licensed under the Creative Commons
Attribution-ShareAlike 3.0 Unported License:
https://creativecommons.org/licenses/by-sa/3.0/

You must give appropriate credit, provide a link to the license, and
indicate if changes were made. If you remix, transform, or build upon
this dataset, you must distribute your contributions under the same
license.

Changes made by Pace & Pitch: regular-season and postseason batting and
pitching stints were combined by player and season, players below the
playing-time floors used by the site were removed from the 2025 boards,
team identifiers were mapped to display abbreviations, and rate
statistics are computed by the application from the counting totals.
`src/data/mlb-careers.json` keeps each 2025 desk player's Lahman seasons
from 2012 through 2025, including postseason lines when the player
appeared.

NBA sample figures in `src/data/nba-sample.json` are original illustrative
numbers created for this application. They are not official league
statistics and are not part of the Lahman dataset.

NBA lineup and on/off figures on `/nba/lineups` are also original
illustrative sample stints created for this application. They are not
official league lineup statistics.
