// @vitest-environment node
import { describe, expect, it, vi, afterEach } from "vitest";
import sharp from "sharp";
import { normalizePhoto, privateUploadDirectory, mediaRetentionCutoff } from "@/lib/evidence/private-storage";

afterEach(() => vi.unstubAllEnvs());
describe("decoded private images", () => {
  it("rejects disguised text, truncated images and mismatched MIME types", async () => {
    expect((await normalizePhoto(Buffer.from("<script>bad</script>"), "image/jpeg")).validation.valid).toBe(false);
    const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: "red" } }).png().toBuffer();
    expect((await normalizePhoto(png, "image/jpeg")).validation.valid).toBe(false);
    expect((await normalizePhoto(png.subarray(0, 20), "image/png")).validation.valid).toBe(false);
  });
  it("re-encodes pixels and strips metadata and appended data", async () => {
    const input = await sharp({ create: { width: 10, height: 10, channels: 3, background: "red" } })
      .withMetadata({ exif: { IFD0: { Artist: "Private uploader" } } }).jpeg().toBuffer();
    const result = await normalizePhoto(Buffer.concat([input, Buffer.from("PRIVATE_PAYLOAD")]), "image/jpeg");
    expect(result.validation.valid).toBe(true);
    const metadata = await sharp(result.bytes).metadata();
    expect(metadata.exif).toBeUndefined();
    expect(metadata.format).toBe("jpeg");
    expect(result.bytes.includes(Buffer.from("PRIVATE_PAYLOAD"))).toBe(false);
  });
  it("rejects excessive dimensions before decoding", async () => {
    const huge = await sharp({ create: { width: 6000, height: 5000, channels: 3, background: "red" } }).png().toBuffer();
    expect((await normalizePhoto(huge, "image/png")).validation.valid).toBe(false);
  });
  it("prevents configuring storage in public and validates retention bounds", () => {
    vi.stubEnv("PRIVATE_UPLOAD_DIR", "public/uploads/private");
    expect(() => privateUploadDirectory("evidence")).toThrow();
    vi.stubEnv("UPLOAD_RETENTION_DAYS", "0");
    expect(mediaRetentionCutoff(new Date("2026-12-08T12:00:00Z"))).toEqual(new Date("2026-11-08T12:00:00Z"));
  });
});
