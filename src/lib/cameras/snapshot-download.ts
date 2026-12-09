import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { BlockList, isIP } from "node:net";
import { badRequest } from "@/lib/api/errors";
import { CAMERA_SNAPSHOT_MAX_BYTES, CAMERA_SNAPSHOT_ALLOWED_MIME_TYPES } from "@/domain/cameras/snapshot";

export const SNAPSHOT_MAX_BYTES = CAMERA_SNAPSHOT_MAX_BYTES;
const denied = new BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) denied.addSubnet(address, prefix, "ipv4");
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
for (const [address, prefix] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]] as const) {
  denied.addSubnet(address, prefix, "ipv6");
}

export function isPublicSnapshotAddress(address: string) {
  const family = isIP(address);
  return family === 4 ? !denied.check(address, "ipv4") : family === 6 &&
    globalV6.check(address, "ipv6") && !denied.check(address, "ipv6");
}

export function snapshotDestination(value: string, allowedHosts: string) {
  let url: URL;
  try { url = new URL(value); } catch { badRequest("Ligação de captura inválida."); }
  const hosts = allowedHosts.split(",").map((host) => host.trim().toLowerCase()).filter(Boolean);
  if (url.protocol !== "https:" || url.username || url.password || url.hash ||
      url.port || isIP(url.hostname.replace(/^\[|\]$/g, "")) || !hosts.includes(url.hostname)) {
    badRequest("Captura recusada: configura o hostname HTTPS exato em CAMERA_SNAPSHOT_ALLOWED_HOSTS, sem porta, IP ou credenciais.");
  }
  return url;
}

// DNS is checked once and the validated addresses are pinned to this connection.
// Redirects, proxy environment variables and a second DNS lookup are never used.
export async function downloadCameraSnapshot(value: string, options: { allowedHosts?: string; timeoutMs?: number } = {}) {
  const url = snapshotDestination(value, options.allowedHosts ?? process.env.CAMERA_SNAPSHOT_ALLOWED_HOSTS ?? "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 10_000);
  try {
    const bytes = await new Promise<{ bytes: Buffer; mimeType: string }>((resolve, reject) => {
      controller.signal.addEventListener("abort", () => reject(new Error("timeout")), { once: true });
      void (async () => {
        const addresses = await lookup(url.hostname, { all: true, verbatim: true });
        if (controller.signal.aborted) return;
        if (!addresses.length || addresses.some(({ address }) => !isPublicSnapshotAddress(address))) {
          badRequest("O destino de captura resolve para um endereço reservado ou privado.");
        }
        const req = request(url, {
          method: "GET", agent: false, rejectUnauthorized: true, signal: controller.signal,
          headers: { Accept: "image/jpeg, image/png, image/webp", "Accept-Encoding": "identity" },
          lookup: (_host, options, callback) => callback(null, options.all ? addresses : addresses[0].address, addresses[0].family),
        }, (response) => {
          const mimeType = response.headers["content-type"]?.split(";")[0].trim().toLowerCase();
          const length = response.headers["content-length"];
          if (response.statusCode !== 200 || !mimeType || !(CAMERA_SNAPSHOT_ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType) ||
              response.headers["content-encoding"] && response.headers["content-encoding"] !== "identity" ||
              length && (!/^\d+$/.test(length) || Number(length) > SNAPSHOT_MAX_BYTES)) {
            reject(new Error("invalid response")); response.destroy(); return;
          }
          let size = 0;
          const chunks: Buffer[] = [];
          response.on("data", (chunk: Buffer) => {
            size += chunk.length;
            if (size > SNAPSHOT_MAX_BYTES) { reject(new Error("too large")); response.destroy(); return; }
            chunks.push(chunk);
          });
          response.on("error", reject);
          response.on("aborted", () => reject(new Error("incomplete")));
          response.on("end", () => {
            if (!size || !response.complete) reject(new Error("incomplete"));
            else resolve({ bytes: Buffer.concat(chunks, size), mimeType });
          });
        });
        req.on("error", reject);
        req.end();
      })().catch(reject);
    });
    return bytes;
  } catch {
    badRequest("Não foi possível captar a imagem: verifica o destino público autorizado, resposta JPEG/PNG/WebP até 8 MiB e disponibilidade em 10 segundos. Redirecionamentos são recusados.");
  } finally { clearTimeout(timer); controller.abort(); }
}
