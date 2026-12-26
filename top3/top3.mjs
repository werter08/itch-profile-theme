// Blow Up the Sky: reads the top 3 of every leaderboard and writes them as CSS variables for the itch page.
// TALO_KEY=... node top3.mjs <out.css>   Read only. Any failed list stops the script, so the last good file stays online.
import { writeFileSync } from "node:fs";
const API = "https://api.trytalo.com/v1/leaderboards";
const time = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const LISTS = {
  fastest: time,
  burning: s => `${Math.floor(s).toLocaleString("en-US")} stars`,
  daily: s => `${Math.floor(s).toLocaleString("en-US")} stardust`,
  crimes: s => `${Math.floor(s)} of 16 crimes`,
};

// Players type the names. Every character becomes a CSS escape, so nothing they type can end the string.
const quote = s => `"${[...s].map(c => "\\" + c.codePointAt(0).toString(16).padStart(6, "0")).join("")}"`;
const clean = s => [...String(s ?? "").normalize("NFC").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").trim()].slice(0, 14).join("").trim() || "Someone";

export function css(data) {
  const v = ["--custom-top3: block"];
  for (const list in LISTS) {
    if (!data[list].length) v.push(`--custom-${list}-0: block`);
    data[list].slice(0, 3).forEach((e, i) => {
      const n = `--custom-${list}-${i + 1}`, score = Number(e.score);
      if (!Number.isFinite(score)) throw new Error(`${list}: strange score`);
      const name = clean(e.props?.find(p => p.key === "name")?.value);
      v.push(`${n}: block`, `${n}-name: ${quote(name)}`, `${n}-score: ${quote(LISTS[list](score))}`);
      if ([...name].length > 12) v.push(`${n}-size: 16px`);
    });
  }
  return `#wrapper {\n  ${v.join(";\n  ")};\n}\n`;
}

async function read(list) {
  const r = await fetch(`${API}/${list}/entries?page=0`, { headers: { Authorization: `Bearer ${process.env.TALO_KEY}` }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${list}: answer ${r.status}`);
  const { entries } = await r.json();
  if (!Array.isArray(entries)) throw new Error(`${list}: no entries`);
  return entries;
}

if (process.argv[2]) {
  if (!process.env.TALO_KEY) throw new Error("TALO_KEY is missing");
  const names = Object.keys(LISTS), all = await Promise.all(names.map(read));
  writeFileSync(process.argv[2], css(Object.fromEntries(names.map((n, i) => [n, all[i]]))));
  console.log(names.map((n, i) => `${n} ${Math.min(3, all[i].length)}`).join(", "));
}
