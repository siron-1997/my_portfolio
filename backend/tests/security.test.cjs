// Run after tsc. Tests use only dummy values and never initialize the database.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const database = require("../dist/config/database").default;
const admin = require("../dist/config/admin").default;
const middlewares = require("../dist/config/middlewares").default;
const schema = require("../src/api/work/content-types/work/schema.json");
function config(values = {}) {
  const defaults = {
    NODE_ENV: "production",
    APP_KEYS: "a".repeat(32) + "," + "b".repeat(32),
    PUBLIC_URL: "https://cms.example.invalid",
    SUPABASE_URL: "https://storage.example.invalid",
    SUPABASE_BUCKET: "portfolio-works",
    DATABASE_CLIENT: "postgres",
    DATABASE_SSL: "true",
    DATABASE_PASSWORD: "test",
    ...Object.fromEntries(
      [
        "API_TOKEN_SALT",
        "ADMIN_JWT_SECRET",
        "TRANSFER_TOKEN_SALT",
        "JWT_SECRET",
        "ENCRYPTION_KEY",
        "SUPABASE_KEY",
      ].map((k) => [k, k.padEnd(40, "x")]),
    ),
    ...values,
  };
  const env = (k, f) => defaults[k] ?? f;
  env.bool = (k, f) => String(env(k, f)) === "true";
  env.int = (k, f) => Number(env(k, f));
  env.array = (k, f) => env(k)?.split(",") ?? f;
  return { env };
}
test("Production requires independent keys and HTTPS", () => {
  assert.doesNotThrow(() => admin(config()));
  for (const bad of [
    { APP_KEYS: "" },
    { JWT_SECRET: "REPLACE_WITH_SECURE_RANDOM_VALUE" },
    { ENCRYPTION_KEY: "" },
    { PUBLIC_URL: "http://localhost" },
    { CORS_ORIGINS: "https://*.example.invalid" },
  ])
    assert.throws(() => admin(config(bad)));
});
test("Enforce verified TLS even with connection strings", () => {
  assert.equal(
    database(config()).connection.connection.ssl.rejectUnauthorized,
    true,
  );
  for (const bad of [
    { DATABASE_SSL: "false" },
    { DATABASE_SSL_REJECT_UNAUTHORIZED: "false" },
    { DATABASE_URL: "postgres://localhost/db?sslmode=disable" },
  ])
    assert.throws(() => database(config(bad)));
  assert.doesNotThrow(() =>
    database(config({ NODE_ENV: "development", DATABASE_SSL: "false" })),
  );
});
test("Origins stay explicit and slug is a single key under 2d or 3d", () => {
  const stack = middlewares(config());
  assert.deepEqual(stack.find((m) => m.name === "strapi::cors").config.origin, [
    "https://cms.example.invalid",
  ]);
  assert(
    !stack
      .find((m) => m.name === "strapi::security")
      .config.contentSecurityPolicy.directives["connect-src"].includes("*"),
  );
  const pattern = new RegExp(schema.attributes.slug.regex);
  assert(pattern.test("3d/rc_plane"));
  assert(!pattern.test("3d/nested/path"));
});
