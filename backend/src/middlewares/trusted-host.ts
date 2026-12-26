/** プロキシで正規化された公開ホストだけを許可する。 */
type RequestContext = {
  request: { headers: Record<string, string | string[] | undefined> };
  status: number;
};

export default ({ host, session }: { host: string; session?: string }) =>
  async (ctx: RequestContext, next: () => Promise<unknown>) => {
    const headers = ctx.request.headers;
    const supplied = headers["x-portfolio-session"];
    delete headers["x-portfolio-session"];
    if ((session && supplied !== session) ||
        typeof headers.host !== "string" || headers.host.toLowerCase() !== host ||
        ["forwarded", "x-forwarded-host"].some(name => headers[name] !== undefined)) {
      ctx.status = 400;
      return;
    }
    await next();
  };
