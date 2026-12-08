import "dotenv/config";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, copyFile, writeFile } from "node:fs/promises";
import { createConnection } from "node:net";
import path from "node:path";
import { privateUploadDirectory, type MediaKind } from "../src/lib/evidence/private-storage";

const run = promisify(execFile);
const database = new URL(process.env.DATABASE_URL || "");
if (!["localhost", "127.0.0.1"].includes(database.hostname)) throw new Error("Este comando destina-se ao backup local. Configura snapshots no alojamento para produção.");
const schema = database.searchParams.get("schema") || "public";
if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schema)) throw new Error("Esquema inválido.");
const running = await new Promise<boolean>((resolve) => {
  const socket = createConnection({ host: "127.0.0.1", port: 3000 });
  socket.setTimeout(1_000);
  socket.once("connect", () => { socket.destroy(); resolve(true); });
  socket.once("error", () => { socket.destroy(); resolve(false); });
  socket.once("timeout", () => { socket.destroy(); resolve(false); });
});
if (running) throw new Error("Para a aplicação antes do backup, para manter a base e as imagens consistentes.");
const directory = path.resolve(".local/backups", `${new Date().toISOString().replaceAll(/[:.]/g, "-")}-${randomUUID()}`);
await mkdir(directory, { recursive: true, mode: 0o700 });
const env = { ...process.env, PGHOST: database.hostname, PGPORT: database.port || "5432",
  PGDATABASE: decodeURIComponent(database.pathname.slice(1)), PGUSER: decodeURIComponent(database.username),
  PGPASSWORD: decodeURIComponent(database.password) };
const pgDump = process.env.PG_DUMP_PATH || (process.platform === "win32"
  ? path.join(process.env.ProgramFiles || "C:/Program Files", "PostgreSQL/18/bin/pg_dump.exe") : "pg_dump");
const pgRestore = process.env.PG_RESTORE_PATH || (process.platform === "win32"
  ? path.join(path.dirname(pgDump), "pg_restore.exe") : "pg_restore");
const dumpPath = path.join(directory, "database.dump");
const manifest: Array<{ path: string; sha256: string }> = [];
async function hashFile(filePath: string) {
  manifest.push({ path: path.relative(directory, filePath).replaceAll(path.sep, "/"), sha256: createHash("sha256").update(await readFile(filePath)).digest("hex") });
}
async function copyImages(source: string, destination: string) {
  let entries;
  try { entries = await readdir(source, { withFileTypes: true }); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return; throw error; }
  await mkdir(destination, { recursive: true, mode: 0o700 });
  for (const entry of entries) {
    const origin = path.join(source, entry.name), target = path.join(destination, entry.name);
    if (entry.isDirectory()) await copyImages(origin, target);
    else if (entry.isFile()) { await copyFile(origin, target); await hashFile(target); }
    else throw new Error("O armazenamento contém uma ligação simbólica ou um ficheiro não suportado.");
  }
}
try {
  await run(pgDump, ["--format=custom", "--no-owner", "--no-acl", `--schema=${schema}`, `--file=${dumpPath}`], { env });
  // Verify that PostgreSQL can read the archive; this does not claim a restore rehearsal.
  await run(pgRestore, ["--list", dumpPath], { env });
  await hashFile(dumpPath);
  for (const kind of ["evidence", "camera-snapshots"] as MediaKind[]) {
    await copyImages(privateUploadDirectory(kind), path.join(directory, "uploads", kind));
  }
  await writeFile(path.join(directory, "manifest.json"), JSON.stringify({
    createdAt: new Date().toISOString(), schema, archiveChecked: true, restoreRehearsed: false, files: manifest
  }, null, 2), { mode: 0o600 });
  console.log(`Backup local criado e arquivo verificado: ${directory}`);
} catch {
  throw new Error("O backup não terminou. Verifica PostgreSQL e PG_DUMP_PATH/PG_RESTORE_PATH. A pasta incompleta não tem manifesto e não deve ser usada.");
}
