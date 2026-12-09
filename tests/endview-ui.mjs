// End of a round (Tim, 2026-12-09): "don't have the finish sign cover up the pictures of the faces without
// letting them be able to go back and seeing everyone." Builds a finished round (same screen and online),
// then checks: the result card shows; "See the board" hides it and every face on the board can be seen and
// tapped (nothing on top of it, not dimmed); the two mystery faces are marked; "Show result" brings the
// card back with Play again. At 393x659 (WebKit) and 1280x800.
//   node tests/endview-ui.mjs [url] [--shots dir]
// Serve the folder first. Needs playwright from ~/.claude/tools/node_modules. Not run by `node --test`.
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import { mkdirSync } from "node:fs";
const require = createRequire(join(homedir(), ".claude/tools/") + "x.js");
const pw = require("playwright");

const args = process.argv.slice(2);
const url = (args.find((a) => a.startsWith("http")) || "http://127.0.0.1:8901/").replace(/\/?$/, "/");
const shots = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;
if (shots) mkdirSync(shots, { recursive: true });

const fails = [];
const errs = [];
const ok = (c, m) => { if (!c) fails.push(m); };
const browser = await pw.webkit.launch();

async function build(page, mode) {
  await page.evaluate(async (mode) => {
    const FC = await import("./js/faces.js");
    const M = window.__mf;
    const decks = ["royals", "painters", "inventors"];
    await Promise.all(decks.map((d) => FC.loadDeck(d).catch(() => null)));
    const pool = [];
    for (const d of decks) { const dk = FC.deck(d); if (dk) for (const p of dk.people) if (pool.length < 24) pool.push(d + "/" + p.id); }
    const n = 24, G = M.game;
    const rnd = (() => { let x = 7; return () => ((x = (x * 16807) % 2147483647) / 2147483647); })();
    let s = G.setup(2, { pool, n, first: 0 }, rnd);
    s.board = pool.slice(); s.left = [3, 5];
    s = G.apply(s, 0, { t: "ready" }, rnd); s = G.apply(s, 1, { t: "ready" }, rnd);
    s = G.apply(s, 0, { t: "commit", hash: "a".repeat(64) }, rnd); s = G.apply(s, 1, { t: "commit", hash: "b".repeat(64) }, rnd);
    for (let k = 0; k < 6; k++) { const by = s.turn; s = G.apply(s, by, { t: "ask", q: "Question " + (k + 1) + "?" }, rnd); s = G.apply(s, 1 - by, { t: "answer", a: "yes" }, rnd); s = G.apply(s, by, { t: "done", left: 20 - k * 3 }, rnd); }
    // the round is over: seat 0 named seat 1's face
    const f0 = pool[2], f1 = pool[5];
    s.log.push({ by: 0, guess: f1, ok: true });
    Object.assign(s, { phase: "over", winner: 0, reason: "guessed", reveals: [{ face: f0, ok: true }, { face: f1, ok: true }], flags: [], again: [false, false] });
    const flips = {}; for (let i = 0; i < n; i++) if (i !== 2 && i !== 5 && i % 3) flips[i] = 1 + (i % 6);
    M.S.tab = "play";
    if (mode === "online") {
      const code = "ENDZZ";
      localStorage.setItem(`mystery-face:sec:${code}:1`, JSON.stringify({ face: f0, salt: "s".repeat(32) }));
      localStorage.setItem(`mystery-face:flip:${code}:1`, JSON.stringify(flips));
      M.S.play = null;
      M.U.online = { act: async () => ({ ok: true }), on() {}, leave: async () => {}, start: async () => ({ ok: true }) };
      M.U.snap = { code, status: "finished", mySeat: 0, isHost: true, toAct: G.toAct(s), seats: [{ name: "You", kind: "human", online: true }, { name: "Sam", kind: "human", online: true }], pub: G.publicView(s), options: { n, timer: 0, title: "End test" } };
    } else {
      M.U.online = null; M.U.snap = null; M.U.home = false;
      M.S.play = { kind: "local", id: "end" + n, state: s, custom: null, secrets: [{ face: f0, salt: "s".repeat(32) }, { face: f1, salt: "t".repeat(32) }], flips: [flips, flips], view: 0, pick: null };
    }
    M.render();
  }, mode);
  await page.waitForTimeout(400);
  await page.evaluate(() => Promise.all([...document.querySelectorAll(".board img")].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 4000); })))));
  await page.waitForTimeout(150);
}

// every face of every board on screen: is the face itself what a tap would hit (nothing covering it)?
const faceCheck = (page) => page.evaluate(() => {
  const out = { faces: 0, covered: 0, dim: 0, boards: 0, target: 0, mine: 0 };
  for (const box of document.querySelectorAll(".boardbox")) {
    if (getComputedStyle(box).display === "none") continue;
    out.boards++;
    if (parseFloat(getComputedStyle(box).opacity) < 1) out.dim++;
    for (const f of box.querySelectorAll(".face")) {
      f.scrollIntoView({ block: "nearest" });
      const r = f.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 3);
      out.faces++;
      if (!hit || !f.contains(hit)) out.covered++;
      if (f.classList.contains("target")) out.target++;
      if (f.classList.contains("mine")) out.mine++;
    }
  }
  out.overShown = !!document.querySelector(".over");
  out.bar = (document.querySelector(".endbar") || {}).textContent || "";
  const bar = document.querySelector(".endbar");
  out.barInView = bar ? bar.getBoundingClientRect().bottom <= innerHeight + 1 && bar.getBoundingClientRect().top >= 0 : false;
  out.overflowX = document.documentElement.scrollWidth - innerWidth;
  return out;
});

for (const size of [{ n: "phone", w: 393, h: 659, touch: true }, { n: "laptop", w: 1280, h: 800 }]) {
  for (const mode of ["local", "online"]) {
    const tag = `${size.n}/${mode}`;
    const ctx = await browser.newContext(size.touch ? { ...pw.devices["iPhone 13"], viewport: { width: size.w, height: size.h }, screen: { width: size.w, height: size.h }, reducedMotion: "reduce" } : { viewport: { width: size.w, height: size.h }, reducedMotion: "reduce" });
    await ctx.addInitScript(() => { try { localStorage.setItem("coach:seen:mystery-face", "1"); } catch (e) {} });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errs.push(tag + ": " + e.message));
    page.on("console", (m) => { if (m.type() === "error" && !/access control checks|decks\/index\.json|404|Failed to load resource/.test(m.text())) errs.push(tag + ": " + m.text()); });
    await page.goto(url);
    await page.waitForSelector("#tab-play .srcs .src", { timeout: 30000 });
    await page.click('[data-o="no"]', { timeout: 1500 }).catch(() => {});
    await page.evaluate(() => document.querySelectorAll(".coach-veil,.coach,.co-veil").forEach((e) => e.remove()));
    await build(page, mode);
    const before = await faceCheck(page);
    ok(before.overShown, `${tag}: the result card should show at the end`);
    if (shots) await page.screenshot({ path: `${shots}/${size.n}-${mode}-1-result.png` });
    const see = page.locator('.over [data-act="seeboard"]');
    ok(await see.count() === 1, `${tag}: no "See the board" button on the result card`);
    if (await see.count()) {
      await see.click();
      await page.waitForTimeout(150);
      const after = await faceCheck(page);
      ok(!after.overShown, `${tag}: result card still shows after "See the board"`);
      ok(after.faces >= 24 && after.covered === 0, `${tag}: ${after.covered}/${after.faces} faces covered`);
      ok(after.dim === 0, `${tag}: ${after.dim} board(s) dimmed`);
      ok(after.target >= 1, `${tag}: the mystery face is not marked on the board`);
      ok(/Game over/.test(after.bar) && /Show result/.test(after.bar) && after.barInView, `${tag}: end bar missing or off screen (${after.bar})`);
      ok(after.overflowX <= 0, `${tag}: sideways scroll ${after.overflowX}px`);
      if (shots) await page.screenshot({ path: `${shots}/${size.n}-${mode}-2-board.png` });
      if (size.n === "phone" && mode === "local") {   // the other player's board, one tap on the switch
        await page.locator('.pswitch button').nth(1).click(); await page.waitForTimeout(150);
        const b2 = await faceCheck(page);
        ok(b2.covered === 0 && b2.target >= 1 && !b2.overShown, `${tag}: second board covered or result came back`);
        if (shots) await page.screenshot({ path: `${shots}/${size.n}-${mode}-3-board2.png` });
      }
      await page.locator('.endbar [data-act="showresult"]').click();
      await page.waitForTimeout(150);
      const back = await faceCheck(page);
      ok(back.overShown && await page.locator('.over [data-act="again"]').count() === 1, `${tag}: "Show result" did not bring the card back with Play again`);
    }
    console.log(tag, JSON.stringify(before.overShown), "ok");
    await ctx.close();
  }
}
await browser.close();
if (errs.length) fails.push(...errs.map((e) => "console: " + e));
if (fails.length) { console.log("FAIL\n- " + fails.join("\n- ")); process.exit(1); }
console.log("PASS");
