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

test("公開ホストのみを許可し転送元ヘッダーを信頼しない", async () => {
  const guard = require("../dist/src/middlewares/trusted-host").default;
  const { config: options } = middlewares(config()).find(m => m.name === "global::trusted-host");
  const host = "cms.example.invalid";
  for (const headers of [{}, {host:"other.example.invalid"}, {host,"x-forwarded-host":host}, {host,forwarded:"test"}, {host}]) {
    const ctx = {request: {headers}};
    await guard(options)(ctx,async () => {ctx.status = 204});
    assert.equal(ctx.status,headers.host === host && Object.keys(headers).length === 1 ? 204 : 400);
  }
});
test("管理画面のビルドエラー表示に必要なHTMLとCSSの処理", () => {
  const plugin = require.resolve("html-webpack-plugin",{paths:[require.resolve("@strapi/strapi")]});
  const PrettyError = require(require.resolve("pretty-error",{paths:[plugin]}));
  assert.match(new PrettyError().render(new Error("portfolio fixture")),/portfolio fixture/);
});

test("デスクトップの例外はループバックと起動セッションに限定する", async () => {
  const desktop = { PORTFOLIO_DESKTOP:"1", HOST:"127.0.0.1", PORT:"17836",
    PUBLIC_URL:"http://127.0.0.1:17836", DESKTOP_SESSION:"s".repeat(64) };
  assert.doesNotThrow(()=>admin(config(desktop)));
  for (const bad of [{HOST:"0.0.0.0"}, {PUBLIC_URL:"http://example.invalid"}, {DESKTOP_SESSION:""}])
    assert.throws(()=>admin(config({...desktop,...bad})));
  const guard = require("../dist/src/middlewares/trusted-host").default;
  const {config: options} = middlewares(config(desktop)).find(m=>m.name==="global::trusted-host");
  for (const token of ["",desktop.DESKTOP_SESSION]) {
    const ctx={request:{headers:{host:"127.0.0.1:17836","x-portfolio-session":token}}};
    await guard(options)(ctx,async()=>{ctx.status=204});
    assert.equal(ctx.status,token ? 204 : 400);
    assert(!("x-portfolio-session" in ctx.request.headers));
  }
});
