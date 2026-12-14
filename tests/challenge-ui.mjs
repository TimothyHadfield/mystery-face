// Challenge games + game log, headless: node tests/challenge-ui.mjs <url> [shotDir]
// The room is a stand-in (no Firebase: the page can't reach anything but this computer): real rules from engine.js, fed to the page as snapshots.
import { check } from '../../_profile/tools/challenge-check.mjs';
// to: 'lobby' | 'ask' (both ready and picked) | 'mid' (4 questions in) | 'over' (I named the face)
const put = (p, to, fresh) => p.evaluate(async ({ to, fresh }) => {
  const FC = await import('./js/faces.js'), M = window.__mf, G = M.game, decks = ['royals', 'painters', 'inventors'];
  await Promise.all(decks.map((d) => FC.loadDeck(d).catch(() => null)));
  const pool = decks.flatMap((d) => (FC.deck(d) ? FC.deck(d).people.map((q) => d + '/' + q.id) : [])).slice(0, 24);
  if (fresh) sessionStorage.n = +(sessionStorage.n || 0) + 1;
  const code = 'CHA' + String.fromCharCode(65 + (+sessionStorage.n || 0)) + 'Z', seats = [{ name: 'Tim', kind: 'human', online: true }, { name: 'Sam', kind: 'human', online: true }];
  let x = 7; const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647), go = (a, b) => { s = G.apply(s, a, b, rnd); };
  let s = G.setup(2, { pool, n: 24, first: 0 }, rnd);
  if (to !== 'lobby') {
    go(0, { t: 'ready' }); go(1, { t: 'ready' }); go(0, { t: 'commit', hash: 'a'.repeat(64) }); go(1, { t: 'commit', hash: 'b'.repeat(64) });
    if (to !== 'ask') for (const [q, a, left] of [['Hat?', 'yes', 12], ['Beard?', 'no', 15], ['Glasses?', 'no', 4], ['Smiling?', 'yes', 8]]) { const by = s.turn; go(by, { t: 'ask', q }); go(1 - by, { t: 'answer', a }); go(by, { t: 'done', left }); }
    if (to === 'over') { s.log.push({ by: 0, guess: s.board[5], ok: true }); Object.assign(s, { phase: 'over', winner: 0, reason: 'guessed', reveals: [{ face: s.board[2], ok: true }, { face: s.board[5], ok: true }], flags: [], again: [false, false] }); }
  }
  localStorage.setItem(`mystery-face:sec:${code}:1`, JSON.stringify({ face: s.board[2], salt: 's'.repeat(32) }));
  localStorage.setItem('online.mystery-face', JSON.stringify({ code }));
  M.S.tab = 'play'; M.S.play = null;
  M.U.online = { act: async () => ({ ok: true }), on() {}, leave: async () => { localStorage.removeItem('online.mystery-face'); }, start: async () => ({ ok: true }) };
  M.snap({ code, status: to === 'lobby' ? 'lobby' : to === 'over' ? 'finished' : 'playing', mySeat: 0, isHost: true, toAct: to === 'lobby' ? [] : G.toAct(s), seats, pub: to === 'lobby' ? null : G.publicView(s), options: { n: 24, timer: 0, title: 'Test', pool } });
}, { to, fresh });
await check({
  game: 'mystery-face', slot: 'online', url: process.argv[2], out: process.argv[3], localOnly: true,
  // "offline": after a reload the page keeps the room key and waits instead of looking for a room that doesn't exist
  init: () => { Object.defineProperty(navigator, 'onLine', { get: () => false }); try { for (const k of ['coach-offer:mystery-face-first', 'coach:mystery-face-first']) localStorage.setItem(k, '1'); } catch (e) {} },
  ready: async (p) => { await p.waitForFunction(() => window.__mf); await p.waitForLoadState('networkidle'); await p.addStyleTag({ content: '.coach-layer,.coach-offer{display:none!important}' }); },
  setup: (p) => put(p, 'lobby', true), start: (p) => put(p, 'ask'),
  off: async (p) => { await put(p, 'mid'); await p.waitForTimeout(200); return p.evaluate(() => document.querySelector('[data-act="back"]').disabled); },
  move: (p) => put(p, 'mid'), resume: (p) => put(p, 'mid'),
  leave: (p) => p.click('#topInfo [data-act="home"]'), home: async (p) => { await p.waitForTimeout(300); },
  lost: () => { localStorage.removeItem('online.mystery-face'); },
  finish: async (p) => { await put(p, 'mid'); await put(p, 'over'); },
  finishMs: 8000, need: ['n', 'k', 'v', 'f'], x: ['wrong', 'left', 'cut', 'yes', 'theirs', 'theirLeft'],
  verify: (g) => (g.r === 'w' && g.m === 'online' && g.f === 1 && g.k === 2 && g.x.left === 4 && g.x.cut === 10 && g.x.yes === 0.5 && g.x.theirs === 2 && g.x.theirLeft === 8 ? true : 'see the record above'),
});