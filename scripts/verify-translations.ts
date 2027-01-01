import fs from "node:fs";
import path from "node:path";
const load = (locale: string) => JSON.parse(fs.readFileSync(path.resolve("messages", locale + ".json"), "utf8")) as Record<string, unknown>;
const en = load("en");
for (const locale of ["pt", "es"]) {
  const target = load(locale);
  const missing = Object.keys(en).filter(key => !(key in target));
  if (missing.length) throw new Error(locale + ": missing " + missing.join(", "));
  console.log(locale + ": complete key coverage (untranslated keys retain English).");
}
