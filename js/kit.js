// Mystery Face's part of the shared kits (js/coach.js, js/profile.js: never edit those here):
// the achievement list, the rules sheet (our own words), and the quick question chips.

const won = (c) => !!(c.last && c.last.won);
const ex = (c) => (c.last && c.last.extra) || {};
export const ACHIEVEMENTS = [
  { id: 'first', title: 'First win', desc: 'Win an online game', test: (c) => c.stats.wins >= 1 },
  { id: 'sharp', title: 'Sharp eye', desc: 'Win after asking 3 questions or fewer', test: (c) => won(c) && ex(c).asked <= 3 },
  { id: 'own', title: 'Home crowd', desc: 'Play a game with your own people', test: (c) => !!ex(c).custom },
  { id: 'big', title: 'Full house', desc: 'Win on a 30-face board', test: (c) => won(c) && ex(c).n >= 30 },
  { id: 'streak', title: 'Hat trick', desc: 'Win 3 in a row', test: (c) => c.stats.bestStreak >= 3 },
];

// The game log (shared kit 2.0): one record per round, names for the Stats tab and the round's own numbers
export const LOG = { roundsName: 'Questions you asked', seatTitle: 'Who started', seats: { 1: 'You', 2: 'Your friend' }, note: 'No taking a move back. Leaving is a loss.', par: (q) => (q.m === 'online' ? 0.5 : null),
  x: { wrong: { name: 'Wrong guesses', dp: 1 }, left: { name: 'Faces you had left', dp: 1 }, cut: { name: 'Faces ruled out per question', dp: 1 }, yes: { name: 'Your questions answered Yes', pct: true },
    theirs: { name: 'Questions they asked', dp: 1 }, theirLeft: { name: 'Faces they had left', dp: 1 } } };
/** pub: the round; me: your seat, or null on one screen (nobody's numbers are "yours") */
export function details(pub, me) {
  if (me === null) return { rounds: pub.log.filter((e) => !('guess' in e)).length };
  const qs = (s) => pub.log.filter((e) => e.by === s && !('guess' in e)), mine = qs(me), told = mine.filter((e) => e.a === 'yes' || e.a === 'no'), left = pub.left || [];
  return { rounds: mine.length, x: { wrong: pub.log.filter((e) => e.by === me && 'guess' in e && e.ok === false).length, left: left[me], cut: mine.length && left[me] != null ? (pub.board.length - left[me]) / mine.length : null,
    yes: told.length ? told.filter((e) => e.a === 'yes').length / told.length : null, theirs: qs(1 - me).length, theirLeft: left[1 - me] } };
}

// Quick questions: plain looks questions anyone can answer from a picture, then one per kind of
// person on the board (tags from the decks). A tag question carries its tag, so the end-of-game
// review can check the answer against the face that was revealed.
export const LOOKS = ['Glasses?', 'Beard?', 'Hat?', 'Smiling?', 'Long hair?', 'Dark hair?', 'Blond hair?', 'Earrings?', 'Older than 50?', 'Real person?'];
const TAGQ = {
  actor: 'Are they an actor?', actress: 'Are they an actor?', film: 'Known for films?', movie: 'Known for films?',
  music: 'A musician?', musician: 'A musician?', singer: 'A singer?', rapper: 'A rapper?', band: 'In a band?',
  sports: 'Known for sports?', athlete: 'Known for sports?', football: 'Football?', basketball: 'Basketball?', soccer: 'Soccer?',
  history: 'From history?', historical: 'From history?', politics: 'A politician?', politician: 'A politician?', president: 'A president?',
  tv: 'Known for TV?', internet: 'Famous online?', youtube: 'A YouTuber?', comedy: 'A comedian?', comedian: 'A comedian?',
  cartoon: 'A cartoon?', animated: 'A cartoon?', fictional: 'Made up (fictional)?', character: 'A character?',
  science: 'A scientist?', scientist: 'A scientist?', business: 'In business?', royalty: 'Royalty?', art: 'An artist?', artist: 'An artist?',
  writer: 'A writer?', author: 'A writer?', space: 'An astronaut?', robot: 'A robot?', monster: 'A monster?', alien: 'An alien?', blob: 'A blob?',
  // things (2026-12-16)
  places: 'A place?', food: 'Food?', brands: 'A store or restaurant?', cars: 'A car?', animals: 'An animal?', tech: 'A gadget?',
  'national-park': 'A national park?', landmark: 'A landmark?', flag: 'A flag?', candy: 'Candy?', snack: 'A snack?', dish: 'A meal?',
  produce: 'A fruit or veggie?', 'fast-food': 'Fast food?', restaurant: 'A sit-down restaurant?', store: 'A store?', grocery: 'A grocery store?',
  'sports-car': 'A sports car?', truck: 'A truck or SUV?', car: 'A car?', animal: 'An animal?', dog: 'A dog?', console: 'A game console?',
};
// a board of things (places, food, stores, cars...): looks questions that fit a thing
export const THING_LOOKS = ['Red?', 'Blue?', 'Green?', 'Yellow?', 'Black?', 'Mostly white?', 'Has writing on it?', 'Outdoors?', 'Bigger than a person?', 'From the US?'];
export function tagQuestion(tag) {
  return TAGQ[tag] || `Known for ${tag.replace(/[-_]/g, ' ')}?`;
}
export function tagLabel(tag) {
  const t = tag.replace(/[-_]/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function rules() {
  return {
    title: 'How to play Guess Whos',
    sections: [
      { id: 'goal', short: 'Goal', title: 'Goal', html: `<p>Two players, the same board of faces. Each of you secretly picks one face. Take turns asking yes/no questions and flip down the faces that can't be the other player's.</p>
        <p>Name the other player's face first to win the round.</p>` },
      { id: 'start', short: 'Start', title: 'Before you play', html: `<ul><li><b>Don't want someone this time?</b> Both of you tap any faces you'd rather not have, then <b>Swap</b>: they're reshuffled for new ones (only for this round). Press <b>Ready</b> when you're happy with the board.</li>
        <li><b>Pick</b> your mystery face (or <b>Random</b>) and lock it in. Both of you may pick the same face.</li></ul>
        <p class="tip">Your pick is locked with a code when you choose it and checked when the round ends, so nobody can switch faces halfway.</p>` },
      { id: 'turn', short: 'Turns', title: 'A turn', html: `<ol><li>You <b>ask</b> one yes/no question, like "Glasses?". Type it, or tap a quick question.</li>
        <li>The other player <b>answers</b>: Yes, No or Not sure.</li>
        <li>You <b>flip down</b> every face the answer rules out (tap a face; tap again to stand it back up), then tap <b>Next</b>: it's their turn straight away.</li>
        <li>Now the other player asks, you answer, they flip. And so on.</li></ol>
        <p class="tip">Your flips are yours alone: the other player only sees how many faces you have left.</p>` },
      { id: 'guess', short: 'Guessing', title: 'Guessing', html: `<p>On your turn you either ask a question <b>or</b> guess. Tap <b>Guess</b>, then the face: the guess is checked straight away.</p>
        <ul><li>Right: you win the round.</li><li>Wrong: that face gets a red X on your board (it can't be flipped or guessed again) and the turn passes.</li></ul>` },
      { id: 'end', short: 'End', title: 'End of the round', html: `<p>Both faces are shown, every pick is checked against its lock, and the whole question log is listed. If a "kind" question (like "Are they an actor?") was answered against the face's kind, the review points it out.</p>
        <p><b>Play again</b> keeps the score and the deck, deals new faces, and the other player starts.</p>` },
      { id: 'same', short: 'Same screen', title: 'Same screen', html: `<p>Two players at one phone or laptop. Ask and answer out loud, flip the faces it rules out, then tap <b>Asked</b>: it's the other player's turn.</p>
        <ul><li>When picking, the other player looks away. Your face is then hidden: press and hold <b>Your face</b> to peek.</li>
        <li>Each player has their own board. On a phone switch with <b>Player 1 / Player 2</b>; on a laptop they sit side by side.</li></ul>` },
      { id: 'people', short: 'Your people', title: 'Your own people', html: `<p>In <b>People</b>, make a set from photos (or just names: they show as coloured name tiles). Photos are cut square and made small on your phone before they're saved.</p>
        <ul><li>Sign in to keep your sets on your account and see them on any device.</li><li>A set you play online is shared only with the friend in that room, and is deleted with the room.</li></ul>` },
    ],
  };
}
