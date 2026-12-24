# Kacky Reloaded redesign prototype

A trial of a new look for the [Kacky Reloaded TAS tracker](https://kacky.pages.dev), inspired by the feel of a wall of all 525 maps. The live site is built from [Kacky-Reloaded-Project](https://github.com/Kristiano55/Kacky-Reloaded-Project) and is not affected by this repo.

- Plain HTML, CSS and JS, no build step. Every push to `main` deploys to GitHub Pages.
- The data is a snapshot. Refresh it with `node scripts/sync.mjs <path to the main repo>`.
- `app/wall.js` is the map wall and its date slider, `app/race.js` the human against TAS replay, `app/pages.js` has one function per page.

The old test copy of the tracker is in this repo's history, before the prototype commit.
