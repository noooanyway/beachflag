import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
let beachId: string;
let mapCameraId: string;
test.beforeAll(async () => {
  expect(process.env.LOCAL_ADMIN_BYPASS).toBe("true");
  beachId = (await db.beach.upsert({ where: { slug: "praia-admin-local" }, update: {}, create: { name: "Praia Admin Local", slug: "praia-admin-local", latitude: 38.7, longitude: -9.2 } })).id;
  mapCameraId = (await db.camera.upsert({ where: { id: "map-camera-e2e-a" }, update: {}, create: { id: "map-camera-e2e-a", beachId, name: "Câmara mapa E2E A", provider: "Fornecedor E2E", latitude: 38.7, longitude: -9.2, isActive: false } })).id;
  await db.camera.upsert({ where: { id: "map-camera-e2e-b" }, update: {}, create: { id: "map-camera-e2e-b", beachId, name: "Câmara mapa E2E B", provider: "Fornecedor E2E", latitude: 38.7, longitude: -9.2, catalogueStatus: "reviewing", isActive: false } });
});
test.afterAll(async () => { await db.$disconnect(); });

test.beforeEach(async ({ page }) => {
  await page.route(/https:\/\/.*tile\.openstreetmap\.org\//, (route) => route.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64") }));
});

test("o mapa filtra fontes e mostra detalhe de posições coincidentes", async ({ page }) => {
  await page.goto("/admin/cameras/map");
  const map = page.getByRole("region", { name: "Mapa interativo de câmaras, com zoom e marcadores" });
  await expect(map).toBeVisible();
  await page.getByLabel("Pesquisar no mapa", { exact: true }).fill("Câmara mapa E2E");
  await expect(page.getByText(/2 fontes nos resultados · 2 no mapa/)).toBeVisible();
  await expect(map.locator(".leaflet-marker-icon").first()).toBeVisible();
  const list = page.getByRole("region", { name: "Resultados do mapa de câmaras" });
  await list.getByRole("button").filter({ hasText: "Câmara mapa E2E A" }).click();
  const detail = page.getByRole("region", { name: "Detalhe da localização selecionada" });
  await expect(detail.getByRole("heading", { name: "Câmara mapa E2E A", exact: true })).toBeVisible();
  await expect(detail.getByText("38.700000, -9.200000", { exact: true })).toBeVisible();
  await expect(detail.getByRole("link", { name: "Editar localização e rever câmara" })).toHaveAttribute("href", `/admin/cameras/${mapCameraId}`);
});

test("uma localização confirmada fica persistida no mapa e auditada", async ({ page }) => {
  await page.goto(`/admin/cameras/${mapCameraId}`);
  await page.getByLabel("Latitude da câmara", { exact: true }).fill("38.701");
  await page.getByLabel("Longitude da câmara", { exact: true }).fill("-9.201");
  await page.getByLabel("Posição física confirmada", { exact: true }).check();
  await page.getByLabel("Como foi confirmada a localização?", { exact: true }).fill("Coordenadas sintéticas do ensaio E2E.");
  await page.getByRole("button", { name: "Guardar câmara", exact: true }).click();
  await expect.poll(async () => (await db.camera.findUniqueOrThrow({ where: { id: mapCameraId } })).locationVerified).toBe(true);
  await page.goto("/admin/cameras/map");
  await page.getByLabel("Pesquisar no mapa", { exact: true }).fill("Câmara mapa E2E");
  await page.getByLabel("Origem da localização", { exact: true }).selectOption("confirmed");
  await expect(page.getByText(/1 fonte nos resultados · 1 no mapa/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Resultados do mapa de câmaras" }).getByRole("button")).toHaveCount(1);
  const event = await db.moderationEvent.findFirstOrThrow({ where: { action: "camera_updated", metadata: { path: ["cameraId"], equals: mapCameraId } }, orderBy: { createdAt: "desc" } });
  expect(event.actorUserId).toBeTruthy();
  expect(event.metadata).toMatchObject({ location: { latitude: 38.701, longitude: -9.201, verified: true } });
});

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
