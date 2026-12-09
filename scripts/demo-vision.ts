import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { MockFlagVisionProvider } from "../src/domain/ml/vision";

async function main() {
  const directory = path.resolve(".local/ml-demo");
  await mkdir(directory, { recursive: true });
  const imagePath = path.join(directory, "synthetic-frame.png");
  const flag = await sharp({ create: { width: 48, height: 28, channels: 3, background: "#d22b32" } }).png().toBuffer();
  await sharp({ create: { width: 320, height: 180, channels: 3, background: "#cce8f1" } })
    .composite([{ input: flag, left: 128, top: 50 }]).png().toFile(imagePath);
  const result = await new MockFlagVisionProvider().analyze({ cameraId: "synthetic-camera", imageUrl: imagePath, capturedAt: new Date() });
  await writeFile(path.join(directory, "result.json"), JSON.stringify(result, null, 2) + "\n", "utf8");
  console.log("SIMULAÇÃO: imagem sintética criada; não foi executada deteção real.");
  console.log(JSON.stringify(result, null, 2));
  console.log(`Amostra e resultado: ${directory}`);
  console.log("Não houve acesso à rede, à base de dados ou publicação de reports.");
}
main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : "Erro na demonstração."); process.exitCode = 1; });
