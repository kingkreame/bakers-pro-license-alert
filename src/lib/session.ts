export const SESSION_COOKIE = "bpla_session";

export function sessionKey(env: NodeJS.ProcessEnv = process.env): Uint8Array | null {
  const secret = env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) return new TextEncoder().encode(secret);
  if (env.NODE_ENV === "production") return null;
  return new TextEncoder().encode("dev-only-secret-change-me-please-32b");
}

export function cronAuthorized(env: NodeJS.ProcessEnv, authorization: string | null): boolean {
  const secret = env.CRON_SECRET?.trim();
  if (!secret) return env.NODE_ENV !== "production";
  return authorization === `Bearer ${secret}`;
}
