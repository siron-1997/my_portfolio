const { test } = require("node:test");
const assert = require("node:assert/strict");
const { settings } = require("../config.cjs");
const fixture = [
  "DATABASE_URL=postgres://user:password@db.invalid/db",
  "SUPABASE_URL=https://storage.invalid",
  "SUPABASE_KEY",
  "SUPABASE_BUCKET",
  "APP_KEYS",
  "API_TOKEN_SALT",
  "ADMIN_JWT_SECRET",
  "TRANSFER_TOKEN_SALT",
  "JWT_SECRET",
  "ENCRYPTION_KEY",
]
  .map((s) => (s.includes("=") ? s : s + "=test"))
  .join("\n");
test("任意の環境変数と起動設定を引き継がない", () => {
  const config = settings(
    fixture + "\nNODE_OPTIONS=test\nHOST=example.invalid",
  );
  assert.equal(config.NODE_OPTIONS, undefined);
  assert.equal(config.HOST, undefined);
});
test("設定不足、TLS無効化、平文ストレージを拒否", () => {
  for (const value of [
    "",
    fixture.replace("/db\n", "/db?sslmode=disable\n"),
    fixture.replace("https:", "http:"),
  ])
    assert.throws(() => settings(value));
});

test("CAは証明書のみを受け入れ、ファイルパスや秘密鍵を子プロセスに渡さない", () => {
  const pem = require("node:tls").rootCertificates[0];
  const config = settings(
    fixture + '\nDATABASE_SSL_CA_PEM="' + pem + '"\nDATABASE_SSL_CA=local.pem',
  );
  assert.match(config.DATABASE_SSL_CA_PEM, /BEGIN CERTIFICATE/);
  assert.equal(config.DATABASE_SSL_CA, undefined);
  for (const bad of [
    "local.pem",
    "-----BEGIN PRIVATE KEY-----",
    pem + "\n" + pem,
  ])
    assert.throws(() =>
      settings(fixture + '\nDATABASE_SSL_CA_PEM="' + bad + '"'),
    );
});
