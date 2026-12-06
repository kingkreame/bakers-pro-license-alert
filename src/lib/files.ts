const MAX_BYTES = 4_000_000;

export function detectMime(buf: Uint8Array): string | null {
  if (buf.length >= 5 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46 && buf[4] === 0x2d) {
    return "application/pdf";
  }
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export function inspectUpload(bytes: Uint8Array): { ok: true; mime: string } | { ok: false; error: string } {
  if (bytes.byteLength === 0) return { ok: false, error: "Choose a file first." };
  if (bytes.byteLength > MAX_BYTES) return { ok: false, error: "File must be 4 MB or smaller." };
  const mime = detectMime(bytes);
  if (!mime) return { ok: false, error: "Upload a JPG, PNG, WEBP, or PDF." };
  return { ok: true, mime };
}
