// Read-only pnpm & lockfile reproducibility check (adapted from origin/main commit 01d9930).
// Verifies pnpm-lock.yaml format, single-package-manager discipline, and valid package.json
// without modifying files or accessing the network.
const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => readFileSync(path.join(root, file), "utf8");

try {
  const manifest = JSON.parse(read("package.json"));
  assert.ok(manifest.name && manifest.dependencies && manifest.dependencies.expo, "package.json must declare expo dependency");

  assert.ok(existsSync(path.join(root, "pnpm-lock.yaml")), "pnpm-lock.yaml must be present");
  const lockfile = read("pnpm-lock.yaml");
  assert.match(lockfile, /^lockfileVersion:\s*['"]?9\.0['"]?\r?$/m, "pnpm-lock.yaml must use lockfileVersion 9.0");

  for (const competing of ["package-lock.json", "yarn.lock", "bun.lock", "bun.lockb"]) {
    assert.ok(
      !existsSync(path.join(root, competing)),
      `Competing lockfile ${competing} must not coexist with pnpm-lock.yaml`,
    );
  }

  const nodeMajor = Number(process.versions.node.split(".")[0]);
  assert.ok(nodeMajor >= 20, `Node.js >= 20 required (detected ${process.versions.node})`);

  console.log(`pnpm configuration check passed (Node ${process.versions.node}, pnpm-lock.yaml v9.0, no competing lockfiles).`);
} catch (err) {
  console.error(`pnpm configuration check failed: ${err.message}`);
  process.exitCode = 1;
}
