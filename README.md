# Kacky Reloaded redesign prototype

A trial of a new look for the [Kacky Reloaded TAS tracker](https://kacky.pages.dev), inspired by the feel of landonorris.com. The live site is built from [Kacky-Reloaded-Project](https://github.com/Kristiano55/Kacky-Reloaded-Project) and is not affected by this repo.

- Plain HTML, CSS and JS, no build step. Every push to `main` deploys to GitHub Pages.
- The data is a snapshot. Refresh it with `node scripts/sync.mjs <path to the main repo>`.
- `js/duel.js` is the human / TAS reveal, `js/trace.js` draws a run's inputs, `js/pages.js` has one function per page.

The old test copy of the tracker is in this repo's history, before the prototype commit.
