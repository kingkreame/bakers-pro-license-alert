import { createHash, timingSafeEqual } from "node:crypto";

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** Constant-time compare of sha256(value) to a hex digest. */
export function sha256HexEquals(value: string, expectedHex: string): boolean {
  const expected = Buffer.from(expectedHex, "hex");
  const actual = createHash("sha256").update(value, "utf8").digest();
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(actual, expected);
}

/** Constant-time string equality. Different lengths still return false. */
export function secretEquals(presented: string, expected: string): boolean {
  const a = Buffer.from(presented, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) {
    timingSafeEqual(a, a);
    return false;
  }
  return timingSafeEqual(a, b);
}

export function bearerToken(authorization: string | null | undefined): string | null {
  if (!authorization) return null;
  const prefix = "Bearer ";
  if (authorization.length < prefix.length) return null;
  if (!secretEquals(authorization.slice(0, prefix.length), prefix)) return null;
  const token = authorization.slice(prefix.length);
  return token.length ? token : null;
}
