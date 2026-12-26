const { X509Certificate } = require("node:crypto");
const { parseEnv } = require("node:util");

const required = [
  "DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_KEY",
  "SUPABASE_BUCKET",
  "APP_KEYS",
  "API_TOKEN_SALT",
  "ADMIN_JWT_SECRET",
  "TRANSFER_TOKEN_SALT",
  "JWT_SECRET",
  "ENCRYPTION_KEY",
];

function settings(text) {
  const input = parseEnv(text);
  const config = {};
  for (const name of required) {
    if (!input[name] || /REPLACE_WITH|toBeModified/.test(input[name]))
      throw Error(name);
    config[name] = input[name];
  }
  const database = new URL(config.DATABASE_URL);
  const storage = new URL(config.SUPABASE_URL);
  if (
    !["postgresql:", "postgres:"].includes(database.protocol) ||
    !database.hostname ||
    !database.password ||
    database.search ||
    database.hash ||
    !database.username
  )
    throw Error("DATABASE_URL");
  if (
    storage.protocol !== "https:" ||
    storage.username ||
    storage.password ||
    storage.pathname !== "/" ||
    storage.search ||
    storage.hash
  )
    throw Error("SUPABASE_URL");
  if (input.DATABASE_SSL_CA_PEM) {
    const pem = input.DATABASE_SSL_CA_PEM.trim();
    if (
      !/^-----BEGIN CERTIFICATE-----\s+[a-zA-Z0-9+/=\s]+-----END CERTIFICATE-----$/.test(
        pem,
      )
    )
      throw Error("DATABASE_SSL_CA_PEM");
    const certificate = new X509Certificate(pem);
    if (!certificate.ca) throw Error("DATABASE_SSL_CA_PEM");
    config.DATABASE_SSL_CA_PEM = certificate.toString();
  }
  if (input.SUPABASE_DIRECTORY)
    config.SUPABASE_DIRECTORY = input.SUPABASE_DIRECTORY;
  return config;
}
module.exports = { settings };
