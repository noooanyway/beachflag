import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
let beachId: string;
test.beforeAll(async () => {
  expect(process.env.LOCAL_ADMIN_BYPASS).toBe("true");
  beachId = (await db.beach.create({ data: { name: "Praia Admin Local", slug: "praia-admin-local", latitude: 38.7, longitude: -9.2 } })).id;
});
test.afterAll(async () => { await db.$disconnect(); });

test("painel sem login mostra o modo local nas páginas administrativas", async ({ page, context }) => {
  await page.goto("/admin/cameras");
  await expect(page.getByText(/Administração local sem login/)).toBeVisible();
  await page.goto(`/admin/beaches/${beachId}`);
  await expect(page.getByText(/Administração local sem login/)).toBeVisible();
  await page.goto("/admin/cameras/ml-preparation");
  await expect(page.getByRole("heading", { name: "Preparação de câmaras para ML", exact: true })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(5);
  expect((await context.cookies()).some((cookie) => cookie.name === "beachflag_session")).toBe(false);
});

test("alterações sem cookie têm auditoria e preservam as contas públicas", async ({ request }) => {
  const result = await request.post("/api/admin/cameras", { headers: { Origin: "http://127.0.0.1:3101" }, data: {
    beachId, name: "Câmara local", provider: "Teste", sourcePageUrl: "https://example.com/camera"
  } });
  expect(result.ok(), await result.text()).toBe(true);
  const actor = await db.user.findUniqueOrThrow({ where: { email: "local-development@beachflag.local" } });
  expect(actor.role).toBe("admin");
  expect(actor.passwordHash).toBeNull();
  expect(await db.moderationEvent.count({ where: { actorUserId: actor.id } })).toBeGreaterThan(0);
  expect(await db.authSession.count()).toBe(0);
  expect((await request.get("/api/account/reports")).status()).toBe(401);
  expect((await request.get("/api/admin/cameras", { headers: { Host: "external.example:3101" } })).status()).toBe(401);
  expect((await request.post("/api/admin/cameras", { headers: { Origin: "https://external.example" }, data: {} })).status()).toBe(403);
});
