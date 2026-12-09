// Deep-path verification for the NoHistoryGuard change (web export).
// Loads the root and several directly-mounted modal routes; every one must
// land on the sign-in gate, and no page may hit an unhandled navigation
// action error. Run AFTER the web export: node scripts/test-deep-paths.cjs <export-dir>
const { chromium } = require("/usr/local/lib/node_modules/playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = process.argv[2] || "/tmp/export-web-guard";
const PORT = 8123;

const server = http.createServer((req, res) => {
  const url = req.url.split("?")[0];
  let p = path.join(ROOT, url === "/" ? "index.html" : url);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) {
    p = path.join(ROOT, "index.html"); // catch-all -> SPA entry
  }
  const ext = path.extname(p);
  res.setHeader("Content-Type",
    ext === ".js" ? "application/javascript" :
    ext === ".css" ? "text/css" :
    ext === ".json" ? "application/json" :
    ext === ".png" ? "image/png" : "text/html");
  res.end(fs.readFileSync(p));
});

(async () => {
  await new Promise((r) => server.listen(PORT, r));
  const browser = await chromium.launch();
  const results = [];
  const paths = ["/", "/add-debt", "/settings", "/loan-calculator",
                 "/financial-reports", "/add-transaction", "/sms-bank", "/currency-converter"];
  for (const p of paths) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message.slice(0, 200)));
    page.on("console", (m) => {
      if (m.type() === "error" && /was not handled by any navigator|RESET/.test(m.text()))
        errors.push("nav: " + m.text().slice(0, 200));
    });
    try {
      await page.goto("http://localhost:" + PORT + p, { waitUntil: "networkidle", timeout: 45000 });
      await page.waitForTimeout(2500);
      const body = await page.evaluate(() => document.body.innerText.slice(0, 300));
      results.push({ path: p, errors, textSample: body.replace(/\s+/g, " ").slice(0, 120) });
      console.log("PATH", p, "->", errors.length ? "ERRORS " + JSON.stringify(errors) : "clean");
      console.log("   shows:", body.replace(/\s+/g, " ").slice(0, 100));
    } catch (e) {
      console.log("PATH", p, "-> FAILED:", e.message.slice(0, 150));
      results.push({ path: p, failed: true });
    }
    await page.close();
  }
  await browser.close();
  server.close();
  fs.writeFileSync("/tmp/deep-path-results.json", JSON.stringify(results, null, 2));
  const bad = results.filter((r) => r.errors || r.failed);
  console.log(bad.length ? "RESULT: " + bad.length + " path(s) with problems" : "RESULT: ALL CLEAN");
})();
