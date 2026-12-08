import { MAX_PHOTO_FILE_SIZE_BYTES } from "@/domain/evidence/evidenceTrust";
import { ApiError, badRequest } from "./errors";

export const MAX_JSON_BODY_BYTES = 16 * 1024;
export const MAX_UPLOAD_BODY_BYTES = MAX_PHOTO_FILE_SIZE_BYTES + 64 * 1024;

async function readBody(request: Request, maximum: number) {
  const declared = request.headers.get("content-length");
  if (declared !== null && (!/^\d+$/.test(declared) || !Number.isSafeInteger(Number(declared)))) {
    badRequest("Tamanho do pedido inválido.");
  }
  if (declared !== null && Number(declared) > maximum) {
    throw new ApiError(413, "O pedido excede o tamanho permitido.");
  }
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maximum) {
        await reader.cancel();
        throw new ApiError(413, "O pedido excede o tamanho permitido.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function readJsonBody(request: Request): Promise<unknown> {
  const bytes = await readBody(request, MAX_JSON_BODY_BYTES);
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    badRequest("O pedido deve conter JSON válido.");
  }
}

export async function readFormBody(request: Request) {
  const bytes = await readBody(request, MAX_UPLOAD_BODY_BYTES);
  try {
    return await new Response(bytes.buffer, {
      headers: { "content-type": request.headers.get("content-type") ?? "" }
    }).formData();
  } catch {
    badRequest("O formulário enviado é inválido.");
  }
}
