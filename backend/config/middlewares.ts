export default ({ env }) => {
  const production = env("NODE_ENV") === "production";
  const storage = env("SUPABASE_URL");
  const sources = ["'self'", "data:", "blob:"];
  if (storage) sources.push(new URL(storage).origin);
  const origins = [
    new URL(env("PUBLIC_URL", "http://localhost:1337")).origin,
    ...env.array("CORS_ORIGINS", []).map((s: string) => new URL(s).origin),
  ];
  return [
    "strapi::logger",
    "strapi::errors",
    {
      name: "strapi::security",
      config: {
        contentSecurityPolicy: {
          useDefaults: true,
          directives: {
            "object-src": ["'none'"],
            "frame-ancestors": ["'self'"],
            "img-src": sources,
            "media-src": sources,
            "connect-src": production ? ["'self'"] : ["'self'", "ws:", "wss:"],
            ...(!production && { upgradeInsecureRequests: null }),
          },
        },
      },
    },
    { name: "strapi::cors", config: { origin: origins } },
    "strapi::query",
    "strapi::body",
    "strapi::session",
    "strapi::favicon",
    "strapi::public",
  ];
};
