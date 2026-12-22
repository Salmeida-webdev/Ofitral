declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    DB_DEMO?: D1Database;
    APP_ORIGIN?: string;
    PROXY_KEY?: string;
    BUCKET?: R2Bucket;
  }
}
