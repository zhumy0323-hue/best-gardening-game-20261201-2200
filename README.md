# Sunnyplot — Best Gardening Game

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/zhumy0323-hue/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/zhumy0323-hue/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

**Sunnyplot** is an original gardening game for desktop Chrome, built
for the make.fun bounty
[best-gardening-game-20261201-2200](https://make.fun/bounty/best-gardening-game-20261201-2200).
You tend a 40-plot garden through spring, summer and autumn: plant seeds,
water them, hoe the weeds, chase off the aphids, and fill the market stall's
orders before the fair on day 30. Five stars makes you the Golden Gardener.

## The game

- **A real garden to tend:** 8×5 soil beds where lettuce, carrots, tomatoes,
  strawberries, sunflowers and pumpkins grow through five visible stages —
  seed, sprout, growing, mature, ripe — each with its own drawing and payoff.
- **Water that carries between days:** soil holds a soak till tomorrow; rain
  waters for free, heatwaves dry the beds fast, and a thirsty plant wilts —
  two dry days in a row kills it.
- **Seasons that reward planning:** every crop grows twice as fast in the
  season it loves and half as fast outside it. Pumpkins are autumn's prize;
  tomatoes are summer's.
- **Threats with answers:** weeds choke growth, aphids cut your harvest, and
  both are cleared with the hoe. Fertilizer feeds a plant a whole stage.
- **A goal beyond free play:** the market board posts three orders a day —
  deliver baskets of produce for coins and stars. Earn five stars in 30 days.
- **Tools and upgrades:** watering can, hoe, harvest basket, fertilizer, and
  a brass can that waters the neighbours too.
- **A gardener you can see:** a straw-hat gardener stands on your cursor
  tile, watering can (or basket, hoe, seed packet) in hand.

## How to run it

No build step, no network. Serve `game/` from any static server and open
`index.html` in desktop Chrome — or run the tiny server in `serve.ts`:

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Play with mouse and keyboard: click a seed in the toolbar, click a plot to
plant; click the can, hoe, basket or fertilizer to use it; **N** or the
🌙 End Day button sleeps and grows the garden overnight. Arrow keys / WASD
move the cursor, Enter applies the tool, 1–6 pick seeds, C/H/B/F pick tools,
M mutes the synthesized sounds.

## Files

- `game/` — the playable game: `index.html` plus ES modules in `src/`
  (`config.js`, `plants.js`, `seasons.js`, `orders.js`, `tools.js`,
  `render.js`, `input.js`, `audio.js`, `shots.js`, `main.js`).
- `screenshots/` — four real renders of the game in a browser.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
