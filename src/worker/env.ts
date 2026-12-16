export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Secret: GL Account service key (server-side only, never logged or returned). */
  GL_ACCOUNT_KEY?: string;
  /** Var: GL Account origin. */
  GL_ACCOUNT_ORIGIN?: string;
  /** Var: this service's fixed public origin, used to build GL return URLs. */
  SERVICE_ORIGIN?: string;
}
