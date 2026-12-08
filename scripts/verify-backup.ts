import "dotenv/config";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash, randomUUID } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const root = path.resolve(".local/backups");
const candidates = (await readdir(root, { withFileTypes: true })).filter((item) => item.isDirectory()).map((item) => item.name).sort();
const name = process.argv[2] || candidates.at(-1);
if (!name || path.basename(name) !== name || !candidates.includes(name)) throw new Error("Escolhe uma pasta de backup local válida.");
const directory = path.join(root, name);
const manifestPath = path.join(directory, "manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
  schema: string; files: Array<{ path: string; sha256: string }>; restoreRehearsed?: boolean; restoredAt?: string
};
if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(manifest.schema) || !Array.isArray(manifest.files) ||
  !manifest.files.some((file) => file.path === "database.dump")) throw new Error("Manifesto de backup inválido.");
for (const file of manifest.files) {
  const resolved = path.resolve(directory, file.path);
  const relative = path.relative(directory, resolved);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative) || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error("Caminho ou hash inválido no manifesto.");
  if (createHash("sha256").update(await readFile(resolved)).digest("hex") !== file.sha256) throw new Error("O backup está incompleto ou foi alterado.");
}
const url = new URL(process.env.DATABASE_URL || "");
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("O ensaio exige PostgreSQL local.");
const disposable = `beachflag_restore_test_${randomUUID().replaceAll("-", "")}`;
if (!/^beachflag_restore_test_[a-f0-9]{32}$/.test(disposable)) throw new Error("Nome de base descartável inválido.");
const original = new PrismaClient({ datasourceUrl: url.toString() });
const restoreUrl = new URL(url); restoreUrl.pathname = `/${disposable}`; restoreUrl.searchParams.set("schema", manifest.schema);
const restored = new PrismaClient({ datasourceUrl: restoreUrl.toString() });
const pgRestore = process.env.PG_RESTORE_PATH || (process.platform === "win32"
  ? path.join(process.env.ProgramFiles || "C:/Program Files", "PostgreSQL/18/bin/pg_restore.exe") : "pg_restore");
let created = false;
try {
  await original.$executeRawUnsafe(`CREATE DATABASE "${disposable}"`); created = true;
  await promisify(execFile)(pgRestore, ["--clean", "--if-exists", "--no-owner", "--no-acl", "--exit-on-error", `--dbname=${disposable}`, path.join(directory, "database.dump")], {
    env: { ...process.env, PGHOST: url.hostname, PGPORT: url.port || "5432", PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password) }
  });
  const [beaches, reports, photos] = await Promise.all([restored.beach.count(), restored.flagReport.count(), restored.photoEvidence.count()]);
  manifest.restoreRehearsed = true; manifest.restoredAt = new Date().toISOString();
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2), { mode: 0o600 });
  console.log(JSON.stringify({ restored: true, beaches, reports, photos, fileHashesVerified: manifest.files.length }));
} catch {
  throw new Error("O ensaio de restauro falhou. Verifica pg_restore e a permissão local CREATEDB. A base de trabalho não foi substituída.");
} finally {
  await restored.$disconnect();
  if (created) await original.$executeRawUnsafe(`DROP DATABASE "${disposable}" WITH (FORCE)`);
  await original.$disconnect();
}
