import fs from "node:fs";
import { registerHooks } from "node:module";

const selectedPath = process.env.PG_WP4_BUNDLE_JSON;
if (!selectedPath) throw new Error("PG_WP4_BUNDLE_JSON must point to an isolated compiled knowledge JSON bundle");
const bundle = JSON.parse(fs.readFileSync(selectedPath, "utf8"));
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith("/src/lib/compiled-knowledge-data.ts")) {
      return {
        format: "module",
        shortCircuit: true,
        source: `export const RUNTIME_KNOWLEDGE_BUNDLE = ${JSON.stringify(bundle)};`,
      };
    }
    return nextLoad(url, context);
  },
});
