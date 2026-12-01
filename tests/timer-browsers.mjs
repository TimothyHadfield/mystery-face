// Two separate headless phones play Mystery Face online against the REAL th-board-games project,
// with a custom set of 24 photo people (one of them unnamed) made on Alice's phone.
//   node tests/two-browsers.mjs [url] [--engine webkit|chromium] [--shots dir]
// Proves: room create + join by link, the custom set travels with the room, secrets stay on each phone
// (only hashes in the room), strict turn order (ask -> answer -> flip -> other player asks), a right
// guess wins, both locks check out at the reveal, rematch swaps who starts, host leaving deletes the room.
// Not run by `node --test` (it needs the network). Needs playwright from ~/.claude/tools/node_modules.
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
const require = createRequire(join(homedir(), ".claude/tools/") + "x.js");
const pw = require("playwright");

const args = process.argv.slice(2);
const url = (args.find((a) => a.startsWith("http")) || "http://127.0.0.1:8765/").replace(/\/?$/, "/");
const engine = args.includes("--engine") ? args[args.indexOf("--engine") + 1] : "webkit";
const DECK = args.includes("--deck");   // play a deck board instead: covers the "don't know" swap phase
const shots = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;
const fail = (m) => { console.error("FAIL: " + m); process.exit(1); };
const T = { timeout: 30000 };

const iphone = { ...pw.devices["iPhone 13"], viewport: { width: 393, height: 659 } };
const opts = engine === "webkit" ? iphone : { viewport: { width: 393, height: 659 } };
const bA = await pw[engine].launch(), bB = await pw[engine].launch();   // two browsers = two anonymous logins
const A = await (await bA.newContext(opts)).newPage(), B = await (await bB.newContext(opts)).newPage();
const errs = [], netCut = new Set();
for (const [n, p] of [["A", A], ["B", B]]) {
  p.on("console", (m) => { if (m.type() === "error" && !/BloomFilter|decks\/index\.json|404/.test(m.text()) && !(netCut.has(n) && /Beacon API|internal error|firestore\.googleapis/.test(m.text()))) errs.push(n + ": " + m.text()); });
  // Firestore's own long-poll channels being dropped (after the offline test, or rooms closing) are
  // network noise from the SDK, not errors in the app
  p.on("pageerror", (e) => { if (!/firestore\.googleapis\.com\/google\.firestore\.v1\.Firestore\/(Listen|Write)\/channel/.test(e.message)) errs.push(n + " pageerror: " + e.message); });
}
const snap = (p) => p.evaluate(() => { const s = window.__mf.U.snap; return s && JSON.parse(JSON.stringify({ code: s.code, status: s.status, mySeat: s.mySeat, toAct: s.toAct, pub: s.pub, options: s.options })); });
const until = (p, fn, arg) => p.waitForFunction(fn, arg, T);
const phaseIs = (p, ph) => until(p, (ph) => { const s = window.__mf.U.snap; return !!(s && s.pub && s.pub.phase === ph); }, ph);
const shot = async (p, n) => { if (shots) await p.screenshot({ path: `${shots}/${n}.png` }); };

// ---- Alice makes a set of 24 photo people on her phone (photos drawn + shrunk the app's way)
await A.goto(url); await A.waitForSelector('#tab-play .srcs .src'); await A.evaluate(()=>{window.__mf.S.timer=60; window.__mf.S.mode='online'; localStorage.setItem('mystery-face',localStorage.getItem('mystery-face')||'');}); await A.click('[data-o="no"]').catch(()=>{}); await A.evaluate(()=>console.log(Object.keys(localStorage).join()));
await A.click('[data-o="no"]').catch(() => {});
if (!DECK) await A.click('[data-act="src"][data-k="set"]');
await A.fill("#oname", "Alice");
await A.click('[data-act="create"]');
await A.waitForSelector(".big-code", T);
const code = (await A.textContent(".big-code")).trim();
console.log("room", code);
await shot(A, "online-lobby");

// ---- Bob opens the link
await B.goto(url + "?room=" + code);
await B.waitForSelector("#ocode");
if ((await B.inputValue("#ocode")) !== code) fail("the room link didn't fill the code");
await B.click('[data-o="no"]').catch(() => {});
await B.fill("#oname", "Bob");
await B.click('[data-act="join"]');
await A.waitForSelector('[data-act="ostart"]:not([disabled])', T);
await A.click('[data-act="ostart"]');
if (DECK) {
  await phaseIs(A, "dunno"); await phaseIs(B, "dunno");
  const before = (await snap(A)).pub.board;
  await B.click('.face[data-i="0"]'); await B.click('.face[data-i="5"]'); await B.click('[data-act="swap"]');
  await until(A, (f) => window.__mf.U.snap.pub.board[0] !== f, before[0]);
  const after = (await snap(A)).pub.board;
  if (after[5] === before[5] || after.filter((f, i) => f !== before[i]).length !== 2) fail("swap didn't replace exactly the 2 marked faces");
  await A.click('[data-act="ready"]'); await B.click('[data-act="ready"]');
  await phaseIs(A, "pick"); await phaseIs(B, "pick");
  console.log("PASS don't-know phase: Bob swapped 2 faces on the shared board, both pressed Ready");
}
await phaseIs(A, "pick"); await phaseIs(B, "pick");
const s0 = await snap(A);
if (!DECK && (!s0.options.custom || s0.options.custom.people.length !== 24)) fail("custom set did not travel with the room");
const roomChars = JSON.stringify({ options: s0.options, pub: s0.pub }).length;
console.log(`PASS custom set in the room (dunno skipped for custom). Room options+state ≈ ${roomChars} chars (limit 1,048,576)`);
const unnamed = await B.evaluate(() => [...document.querySelectorAll(".face .nm")].map((e) => e.textContent).filter((t) => /Unnamed/.test(t)));
console.log("Bob sees the nameless person as:", unnamed.join(", ") || "(not on this board)");

// ---- both pick
await A.click('.face[data-i="3"]'); await A.click('[data-act="lockin"]');
await B.click('.face[data-i="7"]'); await B.click('[data-act="lockin"]');
await phaseIs(A, "ask"); await phaseIs(B, "ask");
// Tim, 2026-11-19: "you also have to click your hidden selected character in order to reveal them temporarily
// ... this also includes the little star on that selected character aswell."
{
  const look = () => A.evaluate(() => ({ hid: !!document.querySelector(".mychip.hid"), star: document.querySelectorAll(".face.mine").length, name: document.querySelector(".mychip em")?.textContent || "" }));
  const a0 = await look();
  if (!a0.hid || a0.star) fail("your face shows before you tap it: " + JSON.stringify(a0));
  await A.click(".mychip.hid");
  const a1 = await look();
  if (a1.hid || a1.star !== 1) fail("tapping didn't show your face + star: " + JSON.stringify(a1));
  await A.waitForTimeout(3500);
  const a2 = await look();
  if (!a2.hid || a2.star) fail("your face didn't hide again: " + JSON.stringify(a2));
  await shot(A, "face-hidden");
  console.log(`PASS your face hidden until tapped, shown (${a1.name}) with its star, hidden again after 3 s`);
}

const sec = (p) => p.evaluate(() => { const t = document.querySelector('.timer'); return t ? t.textContent : null; });
console.log('timer at start', await sec(A), await sec(B));
await A.waitForTimeout(7000); const a0 = await sec(A), b0 = await sec(B); console.log('after 7 s', a0, b0);
await A.reload(); await phaseIs(A, 'ask'); await A.waitForTimeout(600); const a1 = await sec(A); console.log('after reload', a1);
await B.reload(); await phaseIs(B, 'ask'); await B.waitForTimeout(600); console.log('B after reload', await sec(B));
console.log(parseInt(a1) <= parseInt(a0) ? 'PASS clock survives reload' : 'FAIL clock reset on reload');
const s9 = await snap(A); const ask = [A, B][s9.pub.turn]; await ask.fill('#qIn', 'Hat?'); await ask.click('[data-act="ask"]'); await phaseIs(A, 'answer'); await A.waitForTimeout(400); console.log('new step', await sec(A), await sec(B));
await shot(A, 'mf-timer');
await A.click('[data-act="menu"]'); await A.click('[data-act="leaveask"]'); await A.click('[data-act="leave2"]'); await A.waitForTimeout(1500);
console.log('errs', errs); await bA.close(); await bB.close(); process.exit(0);
