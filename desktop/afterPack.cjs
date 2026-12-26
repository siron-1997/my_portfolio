const fs = require("node:fs");
const path = require("node:path");

/** electron-builder は extraResources の node_modules を除外する。 */
module.exports = async function afterPack(context) {
  const root =
    context.electronPlatformName === "darwin"
      ? path.join(
          context.appOutDir,
          context.packager.appInfo.productFilename + ".app",
          "Contents",
          "Resources",
        )
      : path.join(context.appOutDir, "resources");
  const cms = path.join(root, "cms");
  const modules = path.join(cms, "node_modules");
  for (const dir of ["public", "database/migrations"]) {
    fs.mkdirSync(path.join(cms, dir), { recursive: true });
  }
  fs.cpSync(path.join(__dirname, "runtime", "node_modules"), modules, {
    recursive: true,
    filter(source) {
      const name = path.basename(source);
      return (
        !name.startsWith(".env") &&
        ![
          ".bin",
          ".cache",
          ".pnpm",
          ".pnpm-workspace-state-v1.json",
          ".modules.yaml",
        ].includes(name)
      );
    },
  });
  for (const file of [
    "dist/build/index.html",
    "server.cjs",
    "node_modules/@strapi/strapi/package.json",
    "node_modules/pg/package.json",
  ]) {
    fs.accessSync(path.join(cms, file));
  }
};
