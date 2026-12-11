import "dotenv/config";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const databaseUrl = process.env.DATABASE_URL;
const pnpmPath = process.env.npm_execpath;
if (!pnpmPath) throw new Error("Executa este script através de pnpm test:integration.");
if (!databaseUrl) throw new Error("Configura DATABASE_URL para executar os testes PostgreSQL.");
const target = new URL(databaseUrl);
if (!["localhost", "127.0.0.1"].includes(target.hostname)) {
  throw new Error("Os testes automáticos só criam esquemas numa base PostgreSQL local.");
}

const e2e = process.argv.includes("--e2e");
const localAdmin = process.argv.includes("--local-admin");
const grepIndex = process.argv.indexOf("--grep");
const e2eGrep = grepIndex >= 0 ? process.argv[grepIndex + 1] : undefined;
if (grepIndex >= 0 && (!e2e || !e2eGrep || e2eGrep.startsWith("--"))) throw new Error("Usa --grep seguido de uma expressão nos testes E2E.");
const suites = e2e ? [{ name: "e2e", variable: "E2E_DATABASE_URL", file: "" }] : [
  { name: "rate_limit", variable: "RATE_LIMIT_TEST_DATABASE_URL", file: "tests/integration/rate-limit.test.ts" },
  { name: "flag_state", variable: "FLAG_STATE_TEST_DATABASE_URL", file: "tests/integration/flag-state.test.ts" },
  { name: "safety", variable: "SAFETY_TEST_DATABASE_URL", file: "tests/integration/safety.test.ts" }
];
const db = new PrismaClient({ datasourceUrl: databaseUrl });
try {
  for (const suite of suites) {
    const schema = `beachflag_${suite.name}_test_${randomUUID().replaceAll("-", "")}`;
    if (!/^beachflag_(rate_limit|flag_state|safety|e2e)_test_[a-f0-9]{32}$/.test(schema)) {
      throw new Error("Nome de esquema de teste inválido.");
    }
    const isolated = new URL(target);
    isolated.searchParams.set("schema", schema);
    const sandbox = e2e ? await mkdtemp(path.join(tmpdir(), "beachflag-e2e-")) : undefined;
    const nextEnv = e2e ? await readFile("next-env.d.ts") : undefined;
    const tsConfig = e2e ? await readFile("tsconfig.json") : undefined;
    const env = { ...process.env, LOCAL_ADMIN_BYPASS: localAdmin ? "true" : "false", DATABASE_URL: isolated.toString(), [suite.variable]: isolated.toString(),
      ...(sandbox ? { PRIVATE_UPLOAD_DIR: sandbox, BEACHFLAG_E2E: "1", RATE_LIMIT_SECRET: randomUUID(),
        APP_URL: "http://127.0.0.1:3101", SMTP_HOST: "" } : {}) };
    try {
      for (const args of [["exec", "prisma", "migrate", "deploy"], e2e ? ["exec", "playwright", "test", ...(localAdmin ? ["local-admin.spec.ts"] : ["product.spec.ts"]), ...(e2eGrep ? ["--grep", e2eGrep] : [])] : ["exec", "vitest", "run", suite.file]]) {
        const result = spawnSync(process.execPath, [pnpmPath, ...args], {
          env, stdio: "inherit"
        });
        if (result.error) throw result.error;
        if (result.status !== 0) throw new Error(`Falhou a validação PostgreSQL (${suite.name}).`);
      }
    } finally {
      // Only this generated, validated schema is disposable. Application data is preserved.
      await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      if (nextEnv) await writeFile("next-env.d.ts", nextEnv);
      if (tsConfig) await writeFile("tsconfig.json", tsConfig);
      if (sandbox && path.dirname(sandbox) === path.resolve(tmpdir()) && path.basename(sandbox).startsWith("beachflag-e2e-")) {
        await rm(sandbox, { recursive: true, force: true });
      }
    }
  }
} finally {
  await db.$disconnect();
}
