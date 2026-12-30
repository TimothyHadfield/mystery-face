// Both players' scores show at the top while a game runs (the phone cut it to "Player 1 0...").
//   node tests/score-ui.mjs [--dir <folder to serve>] [--shots <folder>]
// Serves the folder itself and blocks every other address, so no room and no Firestore write can happen.
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, resolve, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const DIR = resolve(arg('dir', join(dirname(fileURLToPath(import.meta.url)), '..')));
const SHOTS = arg('shots', '');
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const f = join(DIR, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f));
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const URL_ = `http://127.0.0.1:${server.address().port}/`;
const pw = createRequire(join(homedir(), '.claude', 'tools', 'package.json'))('playwright');
let bad = 0;
const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };

for (const [tag, engine, o] of [['393', 'webkit', { viewport: { width: 393, height: 659 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['1440', 'chromium', { viewport: { width: 1440, height: 900 } }]]) {
  const b = await pw[engine].launch();
  try {
    const ctx = await b.newContext({ ...o, serviceWorkers: 'block' });
    await ctx.route(u => u.hostname !== '127.0.0.1', r => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL_); await p.waitForFunction(() => window.__mf); await p.waitForTimeout(500);
    // a real dealt game on one screen, and one with a friend whose name is long (the room is made up: nothing is sent)
    for (const [name, friend, score] of [['one screen', '', [0, 0]], ['long friend name, two-digit scores', 'Bartholomew', [12, 10]]]) {
      const r = await p.evaluate(async ({ friend, score }) => {
        const M = window.__mf, G = M.game, FC = await import('./js/faces.js');
        await Promise.all(['royals', 'poets', 'painters'].map(d => FC.loadDeck(d).catch(() => null)));
        const pool = []; for (const d of ['royals', 'poets', 'painters']) for (const q of (FC.deck(d) || { people: [] }).people) if (pool.length < 24) pool.push(d + '/' + q.id);
        let x = 7; const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
        let s = G.setup(2, { pool, n: 24, first: 0 }, rnd);
        for (const i of [0, 1]) s = G.apply(s, i, { t: 'ready' }, rnd);
        for (const i of [0, 1]) s = G.apply(s, i, { t: 'commit', hash: 'ab'[i].repeat(64) }, rnd);
        s.score = score.slice(); M.S.tab = 'play'; M.U.home = false;
        const salt = 's'.repeat(32), code = 'FITZZ';
        if (friend) {
          localStorage.setItem(`mystery-face:sec:${code}:1`, JSON.stringify({ face: pool[0], salt }));
          M.S.play = null; M.U.online = { act: async () => ({ ok: true }), on() {}, leave: async () => {}, start: async () => ({ ok: true }) };
          M.U.snap = { code, status: 'playing', mySeat: 0, isHost: true, toAct: G.toAct(s), seats: [{ name: 'You', kind: 'human', online: true }, { name: friend, kind: 'human', online: true }], pub: G.publicView(s), options: { n: 24, timer: 0, title: 'Test' } };
        } else {
          M.U.online = null; M.U.snap = null;
          M.S.play = { kind: 'local', id: 'score', state: s, custom: null, secrets: [{ face: pool[0], salt }, { face: pool[1], salt }], flips: [{}, {}], view: 0, pick: null };
        }
        M.render();
        const top = document.querySelector('.top').getBoundingClientRect(), el = document.querySelector('#topInfo .score');
        if (!el) return { none: true };
        const c = el.getBoundingClientRect(), nums = [...el.querySelectorAll('b')].map(e => e.getBoundingClientRect());
        const seen = q => q.width > 0 && q.left >= c.left - 1 && q.right <= c.right + 1 && q.top >= top.top && q.bottom <= top.bottom + 1;
        const names = [...el.querySelectorAll('i')], cut = el.scrollWidth > el.clientWidth + 1 || names.some(e => e.scrollWidth > e.clientWidth + 1);
        return { nums: nums.map(seen), cut, top: Math.round(top.height), text: el.textContent, over: document.documentElement.scrollWidth - innerWidth, w: Math.round(c.width) };
      }, { friend, score });
      ok(!r.none && r.nums.every(Boolean), `${tag}, ${name}: both scores show ${JSON.stringify(r)}`);
      if (!friend) ok(!r.none && !r.cut, `${tag}, ${name}: no name is cut`);
      ok(!r.none && r.over <= 0 && r.top <= 52, `${tag}, ${name}: the bar keeps its height and nothing overflows`);
      if (SHOTS) await p.screenshot({ path: join(SHOTS, `${tag}-${score[0] ? 'long' : 'usual'}.png`) });
    }
    ok(!errs.length, `${tag}: no page errors ${errs.slice(0, 2).join(' | ')}`);
  } catch (e) { ok(false, `${tag}: ${e.message.split('\n')[0]}`); }
  await b.close();
}
server.close();
console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
