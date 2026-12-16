import { Hono, type Context } from "hono";
import { createMiddleware } from "hono/factory";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { GL_OFF_COOKIE, GL_SESSION_COOKIE, glConfig, glLoginUrl, isSameOriginWrite, verifyGlSession, type GlUser } from "./gl";
import type { Env } from "./env";

type AppEnv = { Bindings: Env };
const app = new Hono<AppEnv>();

app.get("/api/health", (c) => c.json({ ok: true, service: "marchone", time: Date.now() }));

// gl_session is sent by every *.officialgl.com site: only our own pages may change state.
app.use("/auth/*", createMiddleware<AppEnv>(async (c, next) => {
  const cfg = glConfig(c.env);
  if (!isSameOriginWrite(c.req.method, c.req.header("Origin"), cfg.serviceOrigin, new URL(c.req.url).origin))
    return c.json({ error: "허용되지 않은 요청이에요." }, 403);
  await next();
}));

/** GL user for this request, unless the user signed out here. Never redirects. */
async function currentUser(c: Context<AppEnv>): Promise<GlUser | null> {
  if (getCookie(c, GL_OFF_COOKIE) === "1") return null;
  return verifyGlSession(glConfig(c.env), getCookie(c, GL_SESSION_COOKIE));
}

app.get("/api/me", async (c) => {
  const user = await currentUser(c);
  if (!user) return c.json({ error: "로그인이 필요해요." }, 401);
  return c.json({ user: { id: user.id, nickname: user.nickname, username: user.username } });
});

const cookieOpts = { httpOnly: true, secure: true, sameSite: "Lax", path: "/" } as const;

/** Login button target: forget a previous local sign-out, then go to GL's login screen. */
app.get("/auth/login", (c) => {
  deleteCookie(c, GL_OFF_COOKIE, cookieOpts);
  return c.redirect(glLoginUrl(glConfig(c.env)), 302);
});

/**
 * Sign out of MarchOne only. GL Account's own login is untouched, so we remember to ignore
 * gl_session on this browser until the login button is pressed again.
 */
app.post("/auth/logout", (c) => {
  setCookie(c, GL_OFF_COOKIE, "1", { ...cookieOpts, maxAge: 60 * 60 * 24 * 400 });
  return c.json({ ok: true });
});

app.notFound((c) => c.json({ error: "not_found" }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "서버 오류가 났어요." }, 500);
});

export default { fetch: app.fetch } satisfies ExportedHandler<Env>;
