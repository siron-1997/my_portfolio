import { validateProduction } from "../src/validateProduction";

export default ({ env }) => {
  if (env("NODE_ENV") === "production") validateProduction(env);
  return {
    auth: {
      secret: env("ADMIN_JWT_SECRET"),
      ...(env("PORTFOLIO_DESKTOP") === "1" && { cookie: { secure: false } }),
    },
    apiToken: {
      salt: env("API_TOKEN_SALT"),
    },
    transfer: {
      token: {
        salt: env("TRANSFER_TOKEN_SALT"),
      },
    },
    secrets: {
      encryptionKey: env("ENCRYPTION_KEY"),
    },
    flags: {
      nps: env.bool("FLAG_NPS", true),
      promoteEE: env.bool("FLAG_PROMOTE_EE", true),
    },
  };
};
