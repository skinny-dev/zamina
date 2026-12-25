// Writes an invented village to public/data/village.json, so the app runs without the client's GIS files.
import { writeFileSync, mkdirSync } from "node:fs";

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (list) => list[Math.floor(rnd() * list.length)];
const parcels = [], plan = [];
const W = 34, H = 26, COLS = 16, ROWS = 14;
const corner = (i, j) => [i * W + 14 * Math.sin(j / 3) + Math.floor(i / 4) * 9, j * H + 10 * Math.sin(i / 4) + Math.floor(j / 2) * 8];

for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
  const [x, y] = corner(i, j);
  const ring = [x, y, x + W - 1, y + 2, x + W - 2, y + H, x + 1, y + H - 1, x, y].map((n) => +n.toFixed(1));
  const lu = i === 9 ? "مسیل" : pick(["مسکونی", "مسکونی", "باغات", "اراضی زراعی"]);
  const val = pick(["کم", "متوسط", "زیاد"]);
  parcels.push({
    code: String(j * COLS + i + 1).padStart(6, "0"), g: [ring], c: [x + W / 2, y + H / 2], ll: [36.5 + y / 111000, 52.1 + x / 89000],
    area: W * H, per: 2 * (W + H), lu, pu: lu === "باغات" ? "باغات" : "مسکونی", road: `کوچه‌ی ${Math.floor(j / 2) + 1}`, nb: j < 7 ? "محله‌ی پایین" : "محله‌ی بالا",
    val, pr: "", rw: pick([4, 6, 8]), rc: "خاکی", rd: 4, fac: { مدرسه: Math.round(100 + rnd() * 600), بهداشت: Math.round(200 + rnd() * 600) },
  });
  plan.push({ u: lu === "مسیل" ? "مسیل" : pick(["مسکونی", "مسکونی", "باغات"]), s: "پیشنهادی", g: [ring] });
}
const [mx, my] = [COLS * W + 60, ROWS * H + 80];
mkdirSync(new URL("../public/data/", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/data/village.json", import.meta.url), JSON.stringify({
  name: "روستای نمونه", sample: true, x0: 600000, y0: 4040000, zone: 39, parcels, plan,
  limit: [[[-30, -30, mx, -30, mx, my * 0.8, -30, my * 0.8, -30, -30]]],
  roads: Array.from({ length: 7 }, (_, k) => ({ n: `کوچه‌ی ${k + 1}`, w: 6, g: [[-20, k * 60 + 54, mx - 20, k * 60 + 58]] })),
  power: [[[40, -30, 320, my]]],
}));
