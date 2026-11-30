[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/jyysol/neon-bay-royale/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/jyysol/neon-bay-royale/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

# Neon Bay Royale

A first-person voxel battle royale on a neon-lit coast. Mine the city, build your escape,
loot twelve Neon Stars from glowing chests, and outrun a storm that collapses every 45 seconds.
Everything — blocks, textures, city, bots and sound — is generated in the browser from the
game's own code; nothing is loaded from the network.

## Play

```bash
node serve.ts
```

Open <http://localhost:8080>. A desktop browser with WebGL and pointer lock is required.

## Controls

| Input | Action |
| --- | --- |
| `WASD` / arrows | Move |
| `Shift` | Sprint |
| `Space` | Jump |
| Mouse | Look |
| Left mouse (hold) | Mine the targeted block |
| Right mouse | Place the selected block |
| `E` | Open a nearby loot chest |
| `1`–`6` / wheel | Select hotbar slot |
| `Esc` / `P` | Pause |
| `R` | Restart after a win or loss |

## The run

- Twelve Neon Stars are hidden in 22 chests across streets, rooftops, the park and the docks.
- Eight rival scavengers race you for the ground-level chests.
- The purple storm shrinks every 45 seconds. Outside the safe circle, health drains.
- Mining buildings and opening chests raises your Wanted level; city guards spawn and chase you.
- Every block is breakable and placeable: bridge gaps, tower up to rooftop chests, or wall off a guard.

## Screenshots

| | |
| --- | --- |
| ![Title](screenshots/01-title.jpg) | ![The storm](screenshots/02-storm-run.jpg) |
| ![Neon arch](screenshots/03-neon-arch.jpg) | ![Victory](screenshots/04-bay-champion.jpg) |

The screenshots were captured from the staged scenes listed in [`shots.json`](shots.json):
`?shot=start`, `?shot=play`, `?shot=build` and `?shot=end`, each with `&seed=7`.

## Hand-in

`main.ts` copies `game/` and `screenshots/` to the output directory and writes the
make.fun dossier with the vendored library:

```bash
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

This produces `out/dossier.json`. Without `MAKEFUN_OUTPUT_DIR`, the script writes to `/output`.

## Layout

- `game/` — the static game: `index.html` plus ES modules in `src/` and a vendored Three.js build.
- `screenshots/` — four real renders of the game.
- `main.ts` — hand-in packaging.
- `vendor/makefun-game.ts` — make.fun's dossier library, kept unchanged.
- `serve.ts` — a local static server for `game/`.

## License

MIT — see [`LICENSE`](LICENSE).
