import { readFile, removeFile, writeFile } from "./fileStorage.js";

export function publicApiOrigin() {
  return new URL(process.env.PUBLIC_API_URL || process.env.BETTER_AUTH_URL || `http://localhost:${process.env.PORT || 4000}`).origin;
}

export function mediaUrl(name: string) {
  return `${publicApiOrigin()}/uploads/${encodeURIComponent(name)}`;
}

/** Only our own upload URLs can resolve to local files, never arbitrary filesystem paths. */
export function localUploadName(value: string): string | null {
  try {
    const url = new URL(value, publicApiOrigin());
    const legacy = url.origin === "http://localhost:4000" || url.origin === `http://localhost:${process.env.PORT || 4000}`;
    if (url.origin !== publicApiOrigin() && !legacy) return null;
    if (url.username || url.password || url.search || url.hash) return null;
    const name = decodeURIComponent(url.pathname.slice("/uploads/".length));
    if (!url.pathname.startsWith("/uploads/") || !/^[a-zA-Z0-9._-]+\.(?:jpg|jpeg|png|webp)$/i.test(name)) return null;
    return name;
  } catch {
    return null;
  }
}

export const readUpload = (name: string, maxBytes: number) => readFile("uploads", name, maxBytes);
export const saveUpload = (name: string, content: Buffer) => writeFile("uploads", name, content);
export const deleteUpload = (name: string) => removeFile("uploads", name);

/** Rebase historical localhost upload URLs when serializing API responses. */
export function presentMedia(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(presentMedia);
  if (!value || typeof value !== "object" || value instanceof Date || Buffer.isBuffer(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => {
    const rebase = (url: unknown) => typeof url === "string" && localUploadName(url) ? mediaUrl(localUploadName(url)!) : url;
    if (key === "coverUrl") return [key, rebase(item)];
    if (key === "photoUrls" && Array.isArray(item)) return [key, item.map(rebase)];
    return [key, presentMedia(item)];
  }));
}
