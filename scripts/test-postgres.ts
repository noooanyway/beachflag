import "dotenv/config";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.DATABASE_URL;
const pnpmPath = process.env.npm_execpath;
if (!pnpmPath) throw new Error("Executa este script através de pnpm test:integration.");
if (!databaseUrl) throw new Error("Configura DATABASE_URL para executar os testes PostgreSQL.");
const target = new URL(databaseUrl);
if (!["localhost", "127.0.0.1"].includes(target.hostname)) {
  throw new Error("Os testes automáticos só criam esquemas numa base PostgreSQL local.");
}

const suites = [
  { name: "rate_limit", variable: "RATE_LIMIT_TEST_DATABASE_URL", file: "tests/integration/rate-limit.test.ts" },
  { name: "flag_state", variable: "FLAG_STATE_TEST_DATABASE_URL", file: "tests/integration/flag-state.test.ts" },
  { name: "safety", variable: "SAFETY_TEST_DATABASE_URL", file: "tests/integration/safety.test.ts" }
];
const db = new PrismaClient({ datasourceUrl: databaseUrl });
try {
  for (const suite of suites) {
    const schema = `beachflag_${suite.name}_test_${randomUUID().replaceAll("-", "")}`;
    if (!/^beachflag_(rate_limit|flag_state|safety)_test_[a-f0-9]{32}$/.test(schema)) {
      throw new Error("Nome de esquema de teste inválido.");
    }
    const isolated = new URL(target);
    isolated.searchParams.set("schema", schema);
    const env = { ...process.env, DATABASE_URL: isolated.toString(), [suite.variable]: isolated.toString() };
    try {
      for (const args of [["exec", "prisma", "migrate", "deploy"], ["exec", "vitest", "run", suite.file]]) {
        const result = spawnSync(process.execPath, [pnpmPath, ...args], {
          env, stdio: "inherit"
        });
        if (result.error) throw result.error;
        if (result.status !== 0) throw new Error(`Falhou a validação PostgreSQL (${suite.name}).`);
      }
    } finally {
      // Only this generated, validated schema is disposable. Application data is preserved.
      await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    }
  }
} finally {
  await db.$disconnect();
}
