// One-off codemod: adds a NoHistoryGuard default export to every root modal
// screen so a direct mount (deep link, notification, Expo Go relaunch) with
// no navigation history immediately renders <Redirect href="/" /> instead of
// dead-ending. Run from the expo/ directory:  node scripts/add-no-history-guards.cjs
const fs = require("fs");
const files = [
  "add-transaction", "edit-transaction", "add-gold", "add-installment",
  "add-savings-goal", "advisor-detail", "add-debt", "add-subscription",
  "add-price-alert", "currency-converter", "sms-bank", "settings",
  "security-setup", "financial-reports", "financial-calendar",
  "monthly-comparison", "balance-forecast", "loan-calculator",
].map((f) => "app/" + f + ".tsx");

let ok = 0;
const skip = [];
for (const f of files) {
  if (!fs.existsSync(f)) { skip.push("MISSING " + f); continue; }
  let s = fs.readFileSync(f, "utf8");
  if (s.includes("NoHistoryGuard")) { skip.push("DONE " + f); continue; }
  const m = s.match(/export default function (\w+)\s*\(/);
  if (!m) { skip.push("NOFN " + f); continue; }
  const name = m[1];
  // 1) un-export the original component
  s = s.replace(/export default function (\w+)\s*\(/, "function $1(");
  // 2) merge Redirect/router into the existing expo-router import, or add one
  if (/from ['"]expo-router['"]/.test(s)) {
    s = s.replace(/import\s*\{([^}]*)\}\s*from\s*["']expo-router["'];?/, (full) => {
      const inner = full.match(/\{([^}]*)\}/)[1];
      const names = inner.split(",").map((x) => x.trim()).filter(Boolean);
      if (!names.includes("Redirect")) names.push("Redirect");
      if (!names.includes("router")) names.push("router");
      return "import { " + names.join(", ") + " } from \"expo-router\";";
    });
  } else {
    s = "import { router, Redirect } from \"expo-router\";\n" + s;
  }
  // 3) append the guarded default export
  s += "\n\n// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)\n" +
    "// has no history \u2014 go to the dashboard immediately instead of dead-ending.\n" +
    "// X itself never uses RESET or replace: with history present it always\n" +
    "// dismisses back to where the user came from (dismissToRoot / router.back).\n" +
    "export default function " + name + "Guarded() {\n" +
    "  if (!router.canGoBack()) return <Redirect href=\"/\" />;\n" +
    "  return <" + name + " />;\n" +
    "}\n";
  fs.writeFileSync(f, s);
  ok++;
  console.log("OK:", f, "\u2192", name + "Guarded");
}
console.log("patched:", ok);
console.log("skipped:", skip.length ? skip.join(" | ") : "none");
