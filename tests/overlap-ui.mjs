// First visit: the coach card / My stats badge covers no control. node ov.mjs <url> [--shot prefix]
import { createRequire } from "node:module"; import { homedir } from "node:os"; import { join } from "node:path";
const pw = createRequire(join(homedir(), ".claude/tools/") + "x.js")("playwright"); setTimeout(() => process.exit(3), 100000).unref();
const url = process.argv[2], k = process.argv.indexOf("--shot"), shot = k > 0 ? process.argv[k + 1] : "", c4 = /connect-four/.test(url); let bad = 0;
const b = await pw.webkit.launch();
for (const [w, h] of [[393, 659], [375, 553], [1280, 720], [1440, 900]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, serviceWorkers: "block" }); p.setDefaultTimeout(6000);
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost|www\.gstatic|.*github\.io)/, (r) => r.abort());
  await p.goto(url); await p.waitForTimeout(2500);
  if (c4) { await p.click("#bNew"); await p.waitForTimeout(400); for (const re of [/^Online/, /^Continue/]) { await p.evaluate((s) => [...document.querySelectorAll("button")].find((e) => e.offsetParent && new RegExp(s).test(e.textContent.trim())).click(), re.source); await p.waitForTimeout(400); } await p.waitForTimeout(600); }
  const r = await p.evaluate((c4) => {
    const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const o = document.querySelector(c4 ? "#bMe" : ".coach-offer"); if (!o) return { cov: ["(none shown)"] };
    const R = o.getBoundingClientRect(), cov = [];
    if (c4) { const g = document.createRange(), h = document.querySelector("#ponline h2"); g.selectNodeContents(h); if (hit(R, g.getBoundingClientRect())) cov.push("Play online"); }
    else for (const e of document.querySelectorAll("button, input, select")) { if (o.contains(e) || !e.offsetParent) continue; const q = e.getBoundingClientRect(), t = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); if (t && o.contains(t)) cov.push((e.textContent.trim() || e.id).slice(0, 22)); }
    const st = document.querySelector("[data-start],[data-act=create]"); const s = st && st.getBoundingClientRect();
    return { cov, card: [Math.round(R.top), Math.round(R.bottom)], start: s && [Math.round(s.top), Math.round(s.bottom)], wide: document.documentElement.scrollWidth > innerWidth };
  }, c4);
  if (r.cov.length || r.wide) bad++; console.log(r.cov.length || r.wide ? "FAIL" : "PASS", w + "x" + h, JSON.stringify(r));
  if (shot) await p.screenshot({ path: `${shot}-${w}.png` });
  await p.close();
}
await b.close(); process.exit(bad ? 1 : 0);
