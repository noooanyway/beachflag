// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readJsonBody, readFormBody, MAX_JSON_BODY_BYTES, MAX_UPLOAD_BODY_BYTES } from "@/lib/api/request-body";

describe("bounded request parsing", () => {
  it("parses a supported JSON request and a multipart file", async () => {
    const input = { color: "red" };
    expect(await readJsonBody(new Request("http://localhost", {
      method: "POST", body: JSON.stringify(input)
    }))).toEqual(input);
    const form = new FormData();
    form.set("photo", new Blob(["image"], { type: "image/png" }), "photo.png");
    const parsed = await readFormBody(new Request("http://localhost", { method: "POST", body: form }));
    expect((parsed.get("photo") as File).name).toBe("photo.png");
  });

  it.each([undefined, "1"])("rejects oversized JSON even with content-length %s", async (length) => {
    const request = new Request("http://localhost", {
      method: "POST", body: "x".repeat(MAX_JSON_BODY_BYTES + 1),
      headers: length ? { "content-length": length } : {}
    });
    await expect(readJsonBody(request)).rejects.toMatchObject({ status: 413 });
  });

  it("rejects a declared oversized upload before consuming its body", async () => {
    const request = new Request("http://localhost", {
      method: "POST", body: "small", headers: { "content-length": String(MAX_UPLOAD_BODY_BYTES + 1) }
    });
    await expect(readFormBody(request)).rejects.toMatchObject({ status: 413 });
    expect(request.bodyUsed).toBe(false);
  });

  it("counts streamed bytes and cancels an oversized upload", async () => {
    let cancelled = false;
    const stream = new ReadableStream({
      pull(controller) { controller.enqueue(new Uint8Array(1024 * 1024)); },
      cancel() { cancelled = true; }
    });
    const request = new Request("http://localhost", {
      method: "POST", body: stream, duplex: "half"
    } as RequestInit);
    await expect(readFormBody(request)).rejects.toMatchObject({ status: 413 });
    expect(cancelled).toBe(true);
  });

  it("returns client errors for malformed JSON, lengths and forms", async () => {
    await expect(readJsonBody(new Request("http://localhost", {
      method: "POST", body: "invalid JSON"
    }))).rejects.toMatchObject({ status: 400 });
    await expect(readJsonBody(new Request("http://localhost", {
      method: "POST", body: "{}", headers: { "content-length": "-1" }
    }))).rejects.toMatchObject({ status: 400 });
    await expect(readFormBody(new Request("http://localhost", {
      method: "POST", body: "invalid form"
    }))).rejects.toMatchObject({ status: 400 });
  });
});
