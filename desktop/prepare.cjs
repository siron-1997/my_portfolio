const { cpSync, existsSync, mkdirSync, renameSync } = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const cms = path.resolve(__dirname, "../backend");
const runtime = path.join(__dirname, "runtime");
const pnpm = process.env.npm_execpath;
if (!pnpm || !pnpm.includes("pnpm"))
  throw new Error("pnpm prepare:cms を使ってください");
if (!existsSync(path.join(cms, "dist/build/index.html")))
  throw new Error("先に backend で pnpm build を実行してください");
mkdirSync(path.join(__dirname, "dist"), { recursive: true });
if (existsSync(runtime))
  renameSync(runtime, path.join(__dirname, "dist", "previous-" + Date.now()));
mkdirSync(runtime);
for (const item of [
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "patches",
  "dist/build",
  "dist/config",
  "dist/src",
]) {
  cpSync(path.join(cms, item), path.join(runtime, item), {
    recursive: true,
    filter: (f) => !path.basename(f).startsWith(".env"),
  });
}
mkdirSync(path.join(runtime, "public"));
cpSync(path.join(__dirname, "server.cjs"), path.join(runtime, "server.cjs"));
execFileSync(
  process.execPath,
  [
    pnpm,
    "install",
    "--prod",
    "--frozen-lockfile",
    "--ignore-scripts",
    "--config.node-linker=hoisted",
  ],
  { cwd: runtime, stdio: "inherit" },
);
