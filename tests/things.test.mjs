// Things groups (Tim, 2026-12-16: "I want to add non-character categories to guess who. things like maybe
// places, snacks, stores, cars, etc."). Thing categories survive the index, get their own "All ..." groups,
// and a board of only things is told apart from a board with any person on it (it says "card", not "face").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as FC from '../js/faces.js';
import * as KIT from '../js/kit.js';
import { game, rng32 } from '../js/engine.js';

const ppl = (pre, n, kind) => Array.from({ length: n }, (_, i) => ({ id: `${pre}${i}`, name: `${pre} thing ${i}`, gender: 'x', kind, fame: 100 - i, img: `img/${pre}${i}.webp` }));
function lib() {
  FC.setIndex([
    { id: 'nba', title: 'NBA Players', cat: 'sports', count: 30, broad: false },
    { id: 'parks', title: 'US national parks', cat: 'places', count: 30, broad: false },
    { id: 'landmarks', title: 'World landmarks', cat: 'places', count: 30, broad: false },
    { id: 'candy', title: 'Candy', cat: 'food', count: 30, broad: false },
  ]);
  FC.addDeck('nba', { id: 'nba', cat: 'sports', title: 'NBA Players', people: ppl('nba', 30, 'sports').map((p) => Object.assign(p, { gender: 'm' })) });
  FC.addDeck('parks', { id: 'parks', cat: 'places', title: 'US national parks', people: ppl('park', 30, 'place') });
  FC.addDeck('landmarks', { id: 'landmarks', cat: 'places', title: 'World landmarks', people: ppl('lm', 30, 'place') });
  FC.addDeck('candy', { id: 'candy', cat: 'food', title: 'Candy', people: ppl('candy', 30, 'food') });
}

test('thing categories keep their category (not "Mixed") and get an "All Places" group', () => {
  lib();
  assert.equal(FC.indexOf('parks').cat, 'places');
  assert.equal(FC.indexOf('candy').cat, 'food');
  const g = FC.group('cat:places');
  assert.ok(g, 'a broad group for 2+ place decks');
  assert.equal(g.title, 'All Places');
  assert.deepEqual(g.decks, ['parks', 'landmarks']);
});

test('a board of only things counts as things; one person or custom card on it does not', () => {
  lib();
  const things = ['parks/park0', 'landmarks/lm3', 'candy/candy2'];
  assert.equal(FC.allThings(things), true);
  assert.equal(FC.allThings(things.concat('nba/nba1')), false);
  assert.equal(FC.allThings(things.concat('c/abc')), false);
  assert.equal(FC.allThings([]), false);
  assert.equal(FC.isThing('nba/nba1'), false);
});

test('things have their own quick questions and kind questions', () => {
  assert.ok(KIT.THING_LOOKS.length >= 6 && !KIT.THING_LOOKS.includes('Beard?'));
  assert.equal(KIT.tagQuestion('candy'), 'Candy?');
  assert.equal(KIT.tagQuestion('national-park'), 'A national park?');
});

test('a things board deals and swaps like a face board (no gender, one kind)', () => {
  lib();
  const pool = FC.poolFor(['parks', 'landmarks', 'candy'], []);
  const meta = FC.metaFor(pool);
  for (let seed = 1; seed <= 20; seed++) {
    const rng = rng32(seed);
    const s = game.setup(2, { pool, n: 24, meta }, rng);
    assert.equal(s.board.length, 24);
    assert.equal(new Set(s.board).size, 24);
    game.apply(s, 0, { t: 'swap', idx: [0, 1, 2] }, rng);
    assert.equal(new Set(s.board).size, 24);
  }
});

test('the real thing decks: every group is a thing category, 12+ cards, credited pictures', () => {
  const root = new URL('../decks/', import.meta.url);
  const index = JSON.parse(fs.readFileSync(new URL('index.json', root)));
  const things = index.filter((d) => FC.THING_CATS.has(d.cat));
  assert.ok(things.length >= 3, 'thing groups are in the index');
  for (const d of things) {
    const deck = JSON.parse(fs.readFileSync(new URL(d.id + '/deck.json', root)));
    assert.ok(deck.people.length >= 12, d.id);
    for (const p of deck.people) {
      assert.ok(p.credit && p.credit.author && p.credit.license && p.credit.source, `${d.id}/${p.id} credit`);
      assert.ok(fs.existsSync(new URL(d.id + '/' + p.img, root)), `${d.id}/${p.id} picture`);
    }
  }
});
