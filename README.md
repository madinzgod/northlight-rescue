# NORTHLIGHT RESCUE

![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)
![rank](https://make.fun/badge/best-flight-game-20261219-1200/madinzgod/northlight-rescue/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261219-1200/madinzgod/northlight-rescue/reward.svg)

An arctic rescue flight game entered in [make.fun](https://make.fun/c/best-flight-game-20261219-1200):
fly a bright orange twin-prop under the aurora, drop medical pods to the
MV Kestrel trapped in the ice, thread aurora rings, haul cargo to a remote
camp, and bring her home to the lit ice strip — in whiteout, katabatic
wind, aurora storm and polar night.

**12 sorties · 24 stages · 4 weather fronts · 4 mission types.**
Fuel, hull damage and wing icing turn every sortie into decisions:
descend into warm air to shed ice, crab into the crosswind on final,
and mind the stall horn when the wings are heavy.

## Play

Serve `game/` with any static HTTP server and open `game/index.html`
in desktop Chrome. No build step, no network requests.

- `W/S` pitch · `A/D` bank and turn · `SHIFT/CTRL` throttle
- `SPACE` drop pod / cargo · `G` gear · `I` de-ice boots
- `C` cockpit view · `M` campaign chart · `P` pause · `ENTER` fly

Touch: drag left side to steer, right edge for throttle, tap to drop.

## Source layout

One job per file under `game/src/`: `flight-physics.js` (stall, icing,
cargo weight), `arctic-world.js` (fjord, ship, ice strip, rings),
`rescue-plane.js`, `cockpit.js`, `hud.js`, `missions.js` (the 12-sortie
campaign), `weather.js` (four fronts), `instruments.js` (lit gauges),
`sound.js` (synthesized WebAudio), `input.js`, `shots.js`
(deterministic `?shot=` screenshot setups) and `main.js` (game loop).

Screenshots in `screenshots/` are real renders of the game itself
(deterministic `?shot=cover|cockpit|campaign|landing` setups in
`game/src/shots.js`), never edited or composited.

## License

MIT — see `LICENSE`.
