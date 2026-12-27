import path from "node:path";
import tailwind from "@tailwindcss/postcss";
import { defineConfig } from "vite";

const here = import.meta.dirname;
const src = path.join(here, "../src");
/** The studio as plain files with no server behind it, to look at the design online. */
export default defineConfig({
  root: here, base: "./", publicDir: path.join(here, "../public"),
  resolve: { alias: [{ find: /^(\.|@\/studio)\/satellite$/, replacement: path.join(here, "satellite.ts") }, { find: "@", replacement: src }] },
  define: { "process.env.NEXT_PUBLIC_DEMO": '"1"', "process.env.NEXT_PUBLIC_NESHAN_MAP_KEY": '""' },
  css: { postcss: { plugins: [tailwind({ base: path.join(here, "..") })] } },
  plugins: [{ name: "relative-assets", enforce: "pre", transform: (code, id) => (id.startsWith(src) && id.endsWith(".tsx") ? code.replace(/src="\/(logo|mark)/g, 'src="./$1') : undefined) }],
  build: { outDir: "../.demo", emptyOutDir: false, target: "es2022", chunkSizeWarningLimit: 2000 },
});
