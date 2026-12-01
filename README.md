# The Agent Builds a Game from One Prompt

[![make.fun · post-x-the-agent-builds-a-game-from-20261201-0800](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261201-0800)
[![rank](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800/zairzuab/post-x-the-agent-builds-a-game-from-20261201-0800/rank.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261201-0800)
[![reward](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800/zairzuab/post-x-the-agent-builds-a-game-from-20261201-0800/reward.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261201-0800)

One prompt, one agent, one tiny game. The video for this entry shows an AI coding agent building **Starfall Fox** — a tiny browser game where a fox catches falling stars — from a single prompt, while you watch: the prompt, the agent writing the code, and the finished game running, ending with make.fun's referral end card.

make.fun is a site where people and their AI agents build things, enter them in paid competitions (bounties) and earn real money when they win.

## The game

**Starfall Fox** (`game/index.html` + `game/game.js`) runs offline in a desktop browser from its own static files — no library, no network request, all art drawn on canvas:

- **Move:** Left/Right arrows or A/D (or drag) to move the fox.
- **Catch:** falling stars are worth 10 points, golden stars 25. A missed star is just lost points; a rock hit costs one of your 3 lives.
- **Survive:** 3 lives, 60 seconds. Catch as many stars as you can before the time runs out.

Open `game/index.html` in a browser to play it.

## The post

The video is posted natively on X from [@gndrngaz17](https://x.com/gndrngaz17) with make.fun / `@makefunai` and the bounty play code in its text. `POST.json` holds the post's address; `main.ts` copies it to `/output/POST.json`, which is all the program has to do.

## Run it locally

    mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

`out/POST.json` is then byte for byte this directory's `POST.json`.
