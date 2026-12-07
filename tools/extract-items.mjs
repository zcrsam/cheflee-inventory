#!/usr/bin/env node
/* Extracts the inventory item lists embedded in index.html (the <script type="text/plain">
   data blocks) and writes backend/database/seeders/data/items.json.
   Replicates buildSample/buildAlcohol/buildFoods/buildFoodCatalog/buildNonFood/buildNoodles. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "index.html"), "utf8");

function block(id) {
  const m = html.match(new RegExp(`<script type="text/plain" id="${id}">([\\s\\S]*?)</script>`));
  if (!m) throw new Error("missing block " + id);
  return m[1];
}
const lines = (id) => block(id).split("\n").map((l) => l.trim()).filter(Boolean);
const zero = () => Array(12).fill(0);
const num = (s) => Number(String(s).replace(/,/g, ""));

// ---- builders (mirrors index.html) ----
function buildSample(id) {
  const out = []; let cat = "", idn = 0;
  for (const ln of lines(id)) {
    if (ln[0] === "#") { cat = ln.slice(1).trim(); continue; }
    const q = ln.split("|"); const ppb = +q[1]; idn++;
    out.push({ id: idn, name: q[0].trim(), sku: cat.slice(0, 3) + "-" + ("00" + idn).slice(-3), unit: "pc", hasBox: true, cat,
      price: 0, min: ppb, ppb, open: +q[2], oy: 2026, om: 11, inn: zero(), out: zero() });
  }
  return out;
}
function alcoholCategory(name) {
  const n = String(name || "").toLowerCase();
  if (/\bwater\b/.test(n)) return "Water";
  if (/\b(coke|cola|soft drink|soda|sprite|royal|pepsi)\b/.test(n)) return "Soft Drinks";
  if (/\b(beer|ipa|lager|pilsner|stout|san mig)\b/.test(n) || /\bpale[\s-]*pilsner/.test(n) || /\bhite zero\b/.test(n)) return "Beer";
  if (/makgeolli/.test(n)) return "Makgeolli";
  if (/\b(soju|sujo|chumchurum|jinro|chungha|saero|insamju|chamisul)\b/.test(n)) return "Soju";
  if (/bokbunjaju/.test(n) || /\b(wine|moscato|chardonnay|shiraz|merlot|sangria|cab(?:ernet)?|rosso|bianco|vivace|sparkling|novellino|yellow tail)\b/.test(n)) return "Wine";
  if (/\b(tequila|rum|whisk(?:e)?y|vodka|gin|brandy|bourbon|scotch|cognac|liqueur|olmeca|bacardi|makers mark|johnnie walker|dewars|macallan|singleton|glenfiddich|naked malt|absolut|monkey shoulder|jack daniels|jose cuervo|pablo|alfonso)\b/.test(n)) return "Spirits";
  if (/\b(baekwa|soobok)\b/.test(n)) return "Other Alcoholic Drinks";
  return "Other Drinks";
}
function buildAlcohol(id) {
  const out = []; let idn = 0; const t = new Date();
  for (const ln of lines(id)) {
    const q = ln.split("|");
    if (q.length !== 6) throw new Error("Invalid alcohol row: " + ln);
    const price = num(q[3]), min = q[4].trim() === "" || q[4].trim() === "-" ? 0 : +q[4], opening = q[5].trim() === "-" ? 0 : +q[5];
    idn++;
    out.push({ id: idn, sku: q[0].trim(), name: q[1].trim(), unit: q[2].trim(), hasBox: false, cat: alcoholCategory(q[1]),
      price, min, ppb: 1, open: opening, oy: t.getFullYear(), om: t.getMonth(), binn: zero(), bout: zero(), inn: zero(), out: zero() });
  }
  return out;
}
function buildList(id, category, idOffset = 0, catalog = false) {
  const out = []; let idn = idOffset, cat = category;
  for (const ln of lines(id)) {
    if (catalog && /^\d+\s*-\s/.test(ln)) { cat = ln; continue; }
    const q = catalog ? (ln.includes("\t") ? ln.split("\t") : ln.split("|")) : ln.split("|");
    const want = catalog ? 4 : 4;
    if (q.length !== want) throw new Error(`Invalid row in ${id}: ${ln}`);
    const price = num(q[3].replace(/&#0?39;/g, "'"));
    idn++;
    out.push({ id: idn, sku: q[0].trim(), name: q[1].trim().replace(/&#0?39;/g, "'"), unit: q[2].trim(), hasBox: false, cat,
      price, min: 0, ppb: 1, open: 0, oy: 2026, om: 11, binn: zero(), bout: zero(), inn: zero(), out: zero() });
  }
  return out;
}
function buildNonFood(id) {
  const out = []; let idn = 0, cat = ""; const t = new Date();
  for (const ln of lines(id)) {
    if (ln[0] === "#") { cat = ln.slice(1).trim(); continue; }
    const q = ln.split("|");
    if (q.length !== 6) throw new Error("Invalid non-food row: " + ln);
    const price = num(q[3]), min = q[4].trim() === "" || q[4].trim() === "-" ? 0 : +q[4], opening = q[5].trim() === "" || q[5].trim() === "-" ? 0 : +q[5];
    idn++;
    out.push({ id: idn, sku: q[0].trim(), name: q[1].trim(), unit: q[2].trim(), hasBox: false, cat,
      price, min, ppb: 1, open: opening, oy: t.getFullYear(), om: t.getMonth(), binn: zero(), bout: zero(), inn: zero(), out: zero() });
  }
  return out;
}
function buildNoodles(id) {
  const out = []; let idn = 0;
  for (const ln of lines(id)) {
    const q = ln.split("|");
    if (q.length !== 6) throw new Error("Invalid noodles row: " + ln);
    const price = num(q[3]), min = q[4].trim() === "" || q[4].trim() === "-" ? 0 : +q[4], opening = q[5].trim() === "-" ? 0 : +q[5];
    idn++;
    out.push({ id: idn, sku: q[0].trim(), name: q[1].trim(), unit: q[2].trim(), hasBox: false, cat: "NOODLES",
      price, min, ppb: 1, open: opening, oy: 2026, om: 11, binn: zero(), bout: zero(), inn: zero(), out: zero() });
  }
  return out;
}

// ---- assemble SAMPLE exactly like index.html ----
const foods = buildList("rawFoods", "Powdered").concat(buildList("rawFoodIngredients", "Ingredients", 5), buildList("rawFoodCatalog", "Ingredients", 199, true));

// foods catalog_v2 merge: dedupe by sku+name+unit+price, keep first, cat from latest
const foodKey = (it) => JSON.stringify([String(it.sku).trim().toLowerCase(), String(it.name).trim().toLowerCase(), String(it.unit).trim().toLowerCase(), Number(it.price)]);
const foodRows = {}; const foodsOut = [];
foods.forEach((it) => {
  const k = foodKey(it);
  if (foodRows[k]) foodRows[k].cat = it.cat;
  else { foodRows[k] = it; foodsOut.push(it); }
});

const SAMPLE = {
  w1: buildSample("rawitems1"),
  w2: buildSample("rawitems2"),
  alcohol: buildAlcohol("rawAlcohol").sort((a, b) => String(a.cat).localeCompare(String(b.cat)) || String(a.name).localeCompare(String(b.name))),
  foods: foodsOut,
  nonfood: buildNonFood("rawNonFood"),
  noodles: buildNoodles("rawNoodles"),
};

const out = {};
for (const [store, items] of Object.entries(SAMPLE)) {
  out[store] = items.map((it) => ({
    store,
    name: it.name, sku: it.sku, unit: it.unit || "pc", has_box: it.hasBox !== false,
    category: it.cat || "", price: it.price || 0, min_stock: it.min || 0,
    pieces_per_box: it.ppb || 1, opening_qty: it.open || 0,
    opening_year: it.oy || 2026, opening_month: it.om || 0,
    monthly_in: it.binn || it.inn || zero(), monthly_out: it.bout || it.out || zero(),
  }));
}
mkdirSync(join(root, "backend/database/seeders/data"), { recursive: true });
writeFileSync(join(root, "backend/database/seeders/data/items.json"), JSON.stringify(out, null, 1));
for (const [s, arr] of Object.entries(out)) console.log(s, arr.length, "items");
console.log("total", Object.values(out).reduce((a, b) => a + b.length, 0));
