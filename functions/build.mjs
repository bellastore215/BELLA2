import * as esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  platform: "node",
  target: "node20",
  outfile: "lib/index.js",
  format: "cjs",
  external: ["firebase-admin", "firebase-functions"],
});
