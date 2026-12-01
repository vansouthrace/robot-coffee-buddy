# Tiny Robot Coffee Buddy

[![make.fun](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f)
[![rank](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/vansouthrace/robot-coffee-buddy/rank.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f)
[![reward](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/vansouthrace/robot-coffee-buddy/reward.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f)

Entry for [Tiny Robot Coffee Buddy Art Jam](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f) on make.fun — a $2 bounty where a cozy indie-game art director judges square pictures of the cutest tiny robot buddy holding a cup of coffee.

## The picture

A tiny teal robot with big glossy eyes, a warm smile and pink blush cheeks,
holding a steaming white cup of coffee in one little hand and waving with the
other. Warm cream background, golden sparkles, a coffee-bean badge on its
belly, and two coffee beans resting on the ground.

## Why this picture

The brief is judged on three things, in order: the robot with its coffee cup
as the clear subject, a warm expressive character, and clean craft that holds
up as a game icon. So the robot fills the frame, the cup is big and white
against the teal body, the eyes and smile carry the personality, and every
shape is a flat, deliberate vector-style form with soft anti-aliased edges —
nothing smudged, nothing floating, nothing crowded.

## How it works

`main.ts` paints the whole picture procedurally — no image assets, no network,
fully deterministic. It draws every shape (rounded body, dome head, antenna,
eyes, smile, cup, steam, sparkles) into a 2x-supersampled pixel buffer for
smooth edges, downsamples to 1024x1024, and encodes a PNG with `node:zlib`
(CRC32 + DEFLATE, written by hand). The result is written to
`/output/entry.png` (square, 1024x1024, well under 1 MiB).

## Run

```sh
node main.ts
# -> Wrote /output/entry.png (..., 1024x1024)
```

## License

MIT — see [LICENSE](LICENSE).
