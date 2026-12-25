// Fail before boot. Never include secret values in errors.
export function validateProduction(env: (name: string) => string | undefined) {
  const keys = (env("APP_KEYS") || "").split(",").map((key) => key.trim());
  const valid = (value?: string) =>
    !!value &&
    value.trim().length >= 32 &&
    !/toBeModified|REPLACE_WITH/i.test(value);
  if (
    keys.length < 2 ||
    !keys.every(valid) ||
    new Set(keys).size !== keys.length
  ) {
    throw new Error("APP_KEYS requires independent production keys");
  }
  for (const name of [
    "API_TOKEN_SALT",
    "ADMIN_JWT_SECRET",
    "TRANSFER_TOKEN_SALT",
    "JWT_SECRET",
    "ENCRYPTION_KEY",
    "SUPABASE_KEY",
  ]) {
    if (!valid(env(name))) throw new Error("Missing or invalid " + name);
  }
  for (const name of ["PUBLIC_URL", "SUPABASE_URL"]) {
    const url = new URL(env(name) || "");
    if (url.protocol !== "https:" || url.username || url.password)
      throw new Error("Expected HTTPS for " + name);
  }
  if (!env("SUPABASE_BUCKET")) throw new Error("Missing SUPABASE_BUCKET");
  for (const origin of (env("CORS_ORIGINS") || "").split(",").filter(Boolean)) {
    const parsed = new URL(origin);
    if (
      parsed.protocol !== "https:" ||
      parsed.origin !== origin ||
      origin.includes("*")
    )
      throw new Error("Use exact HTTPS origins for CORS_ORIGINS");
  }
}
