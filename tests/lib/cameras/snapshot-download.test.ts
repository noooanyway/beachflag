// @vitest-environment node
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import type { IncomingMessage, RequestOptions } from "node:http";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { downloadCameraSnapshot, isPublicSnapshotAddress, snapshotDestination, SNAPSHOT_MAX_BYTES } from "@/lib/cameras/snapshot-download";

vi.mock("node:dns/promises", () => ({ lookup: vi.fn() }));
vi.mock("node:https", () => ({ request: vi.fn() }));
const options = { allowedHosts: "images.example.com" };
const url = "https://images.example.com/frame.jpg";
let responseStatus: number;
let responseHeaders: Record<string, string>;
let responseChunks: Buffer[];
beforeEach(() => {
  vi.resetAllMocks();
  responseStatus = 200; responseHeaders = { "content-type": "image/jpeg" }; responseChunks = [Buffer.from("image")];
  vi.mocked(lookup).mockResolvedValue([{ address: "93.184.216.34", family: 4 }] as never);
  vi.mocked(request).mockImplementation(((_url: URL, _options: RequestOptions, callback: (response: IncomingMessage) => void) => {
    const req = Object.assign(new EventEmitter(), { end() {
      queueMicrotask(() => {
        const response = Object.assign(new PassThrough(), { statusCode: responseStatus, headers: responseHeaders, complete: true });
        callback(response as unknown as IncomingMessage);
        for (const chunk of responseChunks) response.write(chunk);
        response.end();
      });
    } });
    return req;
  }) as typeof request);
});

describe("captura remota limitada", () => {
  it.each(["127.0.0.1", "10.0.0.1", "169.254.169.254", "172.16.0.1", "192.168.1.1", "100.64.0.1", "0.0.0.0", "198.18.0.1", "192.0.2.1", "224.0.0.1", "255.255.255.255", "::1", "::", "fc00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:8.8.8.8", "2001:db8::1", "2002:0808:0808::1", "not-an-ip"])("bloqueia endereço especial %s", (address) => {
    expect(isPublicSnapshotAddress(address)).toBe(false);
  });
  it.each(["8.8.8.8", "93.184.216.34", "2606:4700:4700::1111"])("aceita endereço público %s", (address) => {
    expect(isPublicSnapshotAddress(address)).toBe(true);
  });
  it.each(["http://images.example.com/a", "https://images.example.com.evil/a", "https://user:pass@images.example.com/a", "https://images.example.com:8443/a", "https://127.0.0.1/a", "https://[::1]/a", "file:///a", "invalid"])("recusa destino %s antes de consultar DNS", async (value) => {
    await expect(downloadCameraSnapshot(value, options)).rejects.toThrow();
    expect(lookup).not.toHaveBeenCalled(); expect(request).not.toHaveBeenCalled();
  });
  it("exige autorização explícita e não aceita subdomínios implicitamente", () => {
    expect(() => snapshotDestination(url, "")).toThrow();
    expect(() => snapshotDestination(url, "example.com")).toThrow();
  });
  it("bloqueia DNS misto público/privado antes de abrir ligação", async () => {
    vi.mocked(lookup).mockResolvedValue([{ address: "93.184.216.34", family: 4 }, { address: "10.0.0.2", family: 4 }] as never);
    await expect(downloadCameraSnapshot(url, options)).rejects.toThrow(); expect(request).not.toHaveBeenCalled();
  });
  it("fixa os IPs validados à ligação e conserva hostname para TLS", async () => {
    expect((await downloadCameraSnapshot(url, options)).bytes.toString()).toBe("image");
    expect(lookup).toHaveBeenCalledTimes(1);
    const [target, config] = vi.mocked(request).mock.calls[0] as unknown as [URL, RequestOptions];
    expect(target.hostname).toBe("images.example.com"); expect(config.agent).toBe(false);
    const resolved = vi.fn();
    config.lookup!("images.example.com", { all: false }, resolved);
    expect(resolved).toHaveBeenCalledWith(null, "93.184.216.34", 4);
  });
  it.each([301, 302, 307, 308, 404, 500])("não segue resposta %s", async (status) => {
    responseStatus = status; responseHeaders.location = "https://127.0.0.1/private";
    await expect(downloadCameraSnapshot(url, options)).rejects.toThrow(); expect(request).toHaveBeenCalledTimes(1);
  });
  it.each(["text/html", "image/svg+xml", "video/mp4"])("recusa tipo %s", async (type) => {
    responseHeaders["content-type"] = type;
    await expect(downloadCameraSnapshot(url, options)).rejects.toThrow();
  });
  it("recusa tamanho declarado excessivo e corpo excessivo sem tamanho declarado", async () => {
    responseHeaders["content-length"] = String(SNAPSHOT_MAX_BYTES + 1);
    await expect(downloadCameraSnapshot(url, options)).rejects.toThrow();
    delete responseHeaders["content-length"];
    responseChunks = [Buffer.alloc(SNAPSHOT_MAX_BYTES), Buffer.alloc(1)];
    await expect(downloadCameraSnapshot(url, options)).rejects.toThrow();
  });
  it("recusa compressão e imagem vazia", async () => {
    responseHeaders["content-encoding"] = "gzip";
    await expect(downloadCameraSnapshot(url, options)).rejects.toThrow();
    delete responseHeaders["content-encoding"]; responseChunks = [];
    await expect(downloadCameraSnapshot(url, options)).rejects.toThrow();
  });
  it("limita também a espera pelo DNS", async () => {
    vi.mocked(lookup).mockImplementation(() => new Promise(() => {}));
    await expect(downloadCameraSnapshot(url, { ...options, timeoutMs: 5 })).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });
});
