import { normalizeText, type Point } from "./geo";

/** Rough centre of each province: enough to bring the province into view. */
export const PROVINCES: readonly (Point & { name: string })[] = [
  { name: "آذربایجان شرقی", lat: 37.9, lng: 46.7 },
  { name: "آذربایجان غربی", lat: 37.6, lng: 45.1 },
  { name: "اردبیل", lat: 38.5, lng: 48.0 },
  { name: "اصفهان", lat: 33.2, lng: 52.3 },
  { name: "البرز", lat: 35.97, lng: 50.85 },
  { name: "ایلام", lat: 33.2, lng: 46.9 },
  { name: "بوشهر", lat: 28.7, lng: 51.5 },
  { name: "تهران", lat: 35.6, lng: 51.6 },
  { name: "چهارمحال و بختیاری", lat: 32.0, lng: 50.6 },
  { name: "خراسان جنوبی", lat: 32.8, lng: 58.9 },
  { name: "خراسان رضوی", lat: 35.6, lng: 59.0 },
  { name: "خراسان شمالی", lat: 37.5, lng: 57.0 },
  { name: "خوزستان", lat: 31.5, lng: 49.0 },
  { name: "زنجان", lat: 36.5, lng: 48.3 },
  { name: "سمنان", lat: 35.5, lng: 54.8 },
  { name: "سیستان و بلوچستان", lat: 28.0, lng: 60.6 },
  { name: "فارس", lat: 29.3, lng: 53.1 },
  { name: "قزوین", lat: 36.1, lng: 49.8 },
  { name: "قم", lat: 34.7, lng: 51.0 },
  { name: "کردستان", lat: 35.7, lng: 46.9 },
  { name: "کرمان", lat: 29.9, lng: 57.4 },
  { name: "کرمانشاه", lat: 34.4, lng: 46.7 },
  { name: "کهگیلویه و بویراحمد", lat: 30.8, lng: 50.9 },
  { name: "گلستان", lat: 37.3, lng: 55.1 },
  { name: "گیلان", lat: 37.2, lng: 49.5 },
  { name: "لرستان", lat: 33.5, lng: 48.5 },
  { name: "مازندران", lat: 36.4, lng: 52.3 },
  { name: "مرکزی", lat: 34.5, lng: 49.9 },
  { name: "هرمزگان", lat: 27.3, lng: 56.2 },
  { name: "همدان", lat: 34.9, lng: 48.6 },
  { name: "یزد", lat: 32.0, lng: 54.8 },
];

export function findProvinces(text: string) {
  const query = normalizeText(text).replace(/^استان ?/, "");
  if (query.length < 2) return [];
  return PROVINCES.filter(({ name }) => name.split(" ").some((word, i, words) => words.slice(i).join(" ").startsWith(query)));
}
