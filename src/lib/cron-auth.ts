import { CRON_SECRET_SHA256 } from "@/config";
import { bearerToken, secretEquals, sha256HexEquals } from "@/lib/crypto";

export function cronAuthorized(env: NodeJS.ProcessEnv, authorization: string | null): boolean {
  const token = bearerToken(authorization);
  if (token && sha256HexEquals(token, CRON_SECRET_SHA256)) return true;
  const secret = env.CRON_SECRET?.trim();
  if (token && secret && secretEquals(token, secret)) return true;
  if (!secret) return env.NODE_ENV !== "production";
  return false;
}
