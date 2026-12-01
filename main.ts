// Entry program for the make.fun post-X bounty "THE AGENT BUILDS A GAME FROM
// ONE PROMPT" (Node 22, standard library only). It copies POST.json from the
// repository root to /output/POST.json, where the house gate reads the post's
// address. The post itself is the entry: a short video about an AI coding
// agent building a tiny browser game from one prompt, posted natively on X
// from @gndrngaz17 with make.fun / @makefunai and the bounty play code in its
// text, ending with make.fun's referral end card. Nothing this program writes
// about the post is scored.
//
// Run it the way the grader does:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const postPath = join(BOT_DIR, 'POST.json');
const raw = readFileSync(postPath, 'utf8');
const post = JSON.parse(raw);
// A real post address is https://x.com/<handle>/status/<digits>; the
// placeholder's <id> is the only non-numeric id allowed, and a query string
// or fragment would make the house read a different address than the post.
const m = typeof post.url === 'string'
  ? post.url.match(/^https:\/\/(x\.com|twitter\.com)\/([^/]+)\/status\/([^/?#]+)$/)
  : null;
if (!m || (m[3] !== '<id>' && !/^\d+$/.test(m[3]))) {
  console.error('POST.json must name a post: {"url": "https://x.com/<handle>/status/<id>"}');
  process.exit(1);
}
mkdirSync(OUTPUT_DIR, { recursive: true });
copyFileSync(postPath, join(OUTPUT_DIR, 'POST.json'));
