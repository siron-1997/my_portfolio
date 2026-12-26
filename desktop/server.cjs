const { createStrapi } = require("@strapi/strapi");
const cms = createStrapi({
  appDir: __dirname,
  distDir: require("node:path").join(__dirname, "dist"),
});
process.once("disconnect", () => cms.destroy().finally(() => process.exit(0)));
cms
  .start()
  .then(() => process.send?.("ready"))
  .catch(() => process.exit(1));
