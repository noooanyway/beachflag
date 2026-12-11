import { test, expect, type BrowserContext } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import sharp from "sharp";

const db = new PrismaClient();
let beachId: string;
let rejectedReportId: string;
let moderatorId: string;
let adminId: string;
let publicCameraId: string;
test.beforeAll(async () => {
  // The runner/config guarantee a disposable local schema, including worker restarts.
  await db.beach.deleteMany();
  await db.beach.createMany({ data: Array.from({ length: 55 }, (_, i) => ({
    waterCategory: "coastal", name: `Catálogo E2E ${String(i).padStart(3, "0")}`, slug: `catalogo-e2e-${i}`,
    municipality: "Teste", latitude: 38.6 + i * 0.001, longitude: -9.3
  })) });
  const beach = await db.beach.create({ data: { waterCategory: "coastal", name: "Praia Principal E2E", slug: "praia-principal-e2e", municipality: "Teste", latitude: 38.68, longitude: -9.33 } });
  beachId = beach.id;
  publicCameraId = (await db.camera.create({ data: { beachId, name: "Panorama público E2E", provider: "Fornecedor E2E", sourcePageUrl: "https://beachcam.meo.pt/livecams/panorama-publico-e2e/", isActive: true, usagePermission: "allowed", publicPlaybackEnabled: true, flagVisibility: "not_visible" } })).id;
  const oldBeach = await db.beach.create({ data: { waterCategory: "coastal", name: "Praia Antiga E2E", slug: "praia-antiga-e2e", latitude: 38.7, longitude: -9.2 } });
  await db.beach.createMany({ data: [
    { name: "Praia Interior E2E", slug: "praia-interior-e2e", latitude: 39.9, longitude: -8.1, waterCategory: "inland" },
    { name: "Praia por Classificar E2E", slug: "praia-unknown-e2e", latitude: 38.7, longitude: -9.2 },
    { name: "Praia Estuário E2E", slug: "praia-estuario-e2e", latitude: 38.69, longitude: -9.3, waterCategory: "transitional" },
    { name: "Praia Inativa E2E", slug: "praia-inativa-e2e", latitude: 38.7, longitude: -9.2, waterCategory: "coastal", isActive: false },
  ] });
  const owner = await db.user.create({ data: { displayName: "Observador de teste" } });
  const source = await db.source.create({ data: { type: "normal_user", userId: owner.id } });
  await db.flagReport.create({ data: { beachId: oldBeach.id, sourceId: source.id, userId: owner.id,
    flagColor: "green", reportedAt: new Date(Date.now() - 121 * 60_000), distanceMeters: 100 } });
  const report = await db.flagReport.create({ data: { beachId, sourceId: source.id, userId: owner.id,
    flagColor: "red", reportedAt: new Date(), distanceMeters: 100 } });
  rejectedReportId = report.id;
  moderatorId = (await db.user.create({ data: { role: "moderator" } })).id;
  adminId = (await db.user.create({ data: { role: "admin" } })).id;
});
test.afterAll(async () => { await db.$disconnect(); });
function officialInformationFixture() {
  const now = Date.now();
  const year = new Date(now).getUTCFullYear();
  return { fetchedAt: new Date(now).toISOString(),
    apa: { sourceUrl: "https://infoagua.apambiente.pt/pt/praias", waterCode: "PTCQ8X", seasonStart: `${year}-06-01`, seasonEnd: `${year}-09-30`, classification: "Excelente", equipment: [{ label: "Sanitários", available: true }, { label: "Praia acessível", available: null }], cliffRisk: true, works: false, restriction: null },
    waterAnalysis: { result: "Adequada", sampledOn: new Date(now - 60 * 86400_000).toISOString().slice(0, 10) },
    warnings: { state: "available", regions: ["Lisboa"], warnings: [{ region: "Lisboa", type: "Vento", text: "Aviso de teste E2E", level: "yellow", startsAt: now - 3600_000, endsAt: now + 3600_000 }] },
    tide: { station: "Marégrafo E2E", latitude: 38.7, longitude: -9.4, distanceMeters: 5000, observedAt: now - 5 * 60_000, heightMeters: 1.25 },
    flagAiState: "available", flagAiObservation: { temperature: 19.5, pressure: 1010, station: "Estação E2E", stationDistanceKm: 5, observedAt: now - 3600_000, collectedAt: now - 30 * 60_000, source: "https://api.ipma.pt/" }
  };
}

test.beforeEach(async ({ page }) => {
  await page.route(/\/api\/beaches\/[^/]+\/information$/, (route) => route.fulfill({ json: { information: officialInformationFixture() } }));
  await page.route(/\/api\/beaches\/[^/]+\/conditions$/, (route) => {
    const hour = Math.floor(Date.now() / 3600_000) * 3600_000;
    return route.fulfill({ json: { conditions: { fetchedAt: new Date().toISOString(), timezone: "Europe/Lisbon", weatherAvailable: true, marineAvailable: true, weatherGrid: null, marineGrid: { latitude: 38.7, longitude: -9.4 }, hours: Array.from({ length: 25 }, (_, index) => ({ time: hour + index * 3600_000, airTemperature: 18, apparentTemperature: 17, windSpeed: 12, windGusts: 20, windDirection: 270, precipitationProbability: 0, uvIndex: 2, weatherCode: 0, seaTemperature: 16, waveHeight: 1.2, wavePeriod: 8, waveDirection: 315, swellHeight: 1, swellPeriod: 10 })) } } });
  });
  // Map mechanics are real; tiles are replaced so tests do not depend on an external server.
  await page.route(/https:\/\/.*tile\.openstreetmap\.org\//, (route) => route.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64") }));
});

test("a informação oficial distingue análises históricas, avisos regionais e observações", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const reportsBefore = await db.flagReport.count({ where: { beachId } });
  await page.goto("/beaches/praia-principal-e2e");
  await expect(page.getByText("Última análise publicada: Adequada", { exact: true })).toBeVisible();
  await expect(page.getByText(/Data da análise:.*Registo histórico/)).toBeVisible();
  await expect(page.getByText("Vento · Amarelo · Em vigor", { exact: true })).toBeVisible();
  await expect(page.getByText("1,25 m acima do Zero Hidrográfico", { exact: true })).toBeVisible();
  await expect(page.getByText("19,5 °C", { exact: true })).toBeVisible();
  await expect(page.getByText(/Vigilância neste momento: confirma no local/)).toBeVisible();
  await expect(page.getByText(/não é uma análise da água neste momento/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.locator("#informacao").screenshot({ path: ".local/ui/public-beach-official-mobile.png" });
  expect(await db.flagReport.count({ where: { beachId } })).toBe(reportsBefore);
  await page.route(/\/api\/beaches\/[^/]+\/information$/, (route) => route.fulfill({ status: 503, json: { error: "unavailable" } }));
  await page.getByRole("button", { name: "Atualizar informação oficial" }).click();
  await expect(page.getByText(/Informação da APA indisponível para esta praia/)).toBeVisible();
  await expect(page.getByText("Última análise publicada: Adequada", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Vento · Amarelo · Em vigor", { exact: true })).toHaveCount(0);
  await expect(page.getByText("19,5 °C", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Praia Principal E2E", exact: true })).toBeVisible();
});

test("a informação oficial antiga deixa de ser apresentada como recente", async ({ page }) => {
  await page.route(/\/api\/beaches\/[^/]+\/information$/, (route) => route.fulfill({ json: { information: { ...officialInformationFixture(), fetchedAt: new Date(Date.now() - 11 * 60_000).toISOString() } } }));
  await page.goto("/beaches/praia-principal-e2e");
  await expect(page.getByText(/Informação da APA indisponível para esta praia/)).toBeVisible();
  await expect(page.getByText("Última análise publicada: Adequada", { exact: true })).toHaveCount(0);
  await expect(page.getByText("1,25 m acima do Zero Hidrográfico", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/Avisos regionais por confirmar/)).toBeVisible();
});

test("o detalhe público reúne condições e câmaras sem exigir login nem analisar a bandeira", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(`**/api/beaches/${beachId}/cameras/${publicCameraId}/preview`, (route) => route.fulfill({ json: { feed: { kind: "image", url: "https://camera.example.test/image.png", origin: "configured", resolvedAt: new Date().toISOString() } } }));
  await page.route("https://camera.example.test/image.png", (route) => route.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64") }));
  await page.goto("/beaches/praia-principal-e2e");
  await expect(page.getByRole("heading", { name: "Tempo e mar", exact: true })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: /^18 °C$/ })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: /^1,2 m$/ })).toBeVisible();
  await page.getByText("Evolução nas próximas 24 horas", { exact: true }).click();
  await expect(page.getByRole("table")).toBeVisible();
  await page.locator("#condicoes").screenshot({ path: ".local/ui/public-beach-conditions-mobile.png" });
  await page.getByRole("button", { name: "Abrir pré-visualização", exact: true }).click();
  await expect(page.getByText("Imagem carregada", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bandeira observada pela câmara" })).toHaveCount(0);
  await page.getByRole("button", { name: "Parar pré-visualização", exact: true }).click();
  await expect(page.getByRole("img", { name: /Imagem atual obtida/ })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.route(/\/api\/beaches\/[^/]+\/conditions$/, (route) => route.fulfill({ status: 503, json: { error: "unavailable" } }));
  await page.getByRole("button", { name: "Atualizar condições" }).click();
  await expect(page.getByText("Sem previsão recente disponível", { exact: true })).toBeVisible();
  await expect(page.getByText("18 °C", { exact: true })).toHaveCount(0);
});
async function useFixtureSession(context: BrowserContext, userId: string) {
  const token = randomBytes(32).toString("hex");
  await db.authSession.create({ data: { userId, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 3600_000) } });
  await context.addCookies([{ name: "beachflag_session", value: token, url: "http://127.0.0.1:3101", httpOnly: true, sameSite: "Lax" }]);
}

test("catálogo, mapa, pesquisa e detalhe funcionam em conjunto", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Mapa interativo de praias, com zoom e marcadores" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Açores", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Açores", exact: true }).click();
  await expect(page.getByRole("button", { name: "Açores", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Pesquisar praia", { exact: true }).fill("Praia Principal E2E");
  await expect(page.getByRole("link", { name: "Praia Principal E2E", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Abrir praia", exact: true }).click();
  await expect(page).toHaveURL(/praia-principal-e2e/);
  await expect(page.getByRole("heading", { name: "Praia Principal E2E" })).toBeVisible();
});

test("uma observação antiga aparece como histórica e não como bandeira atual", async ({ page }) => {
  await page.goto("/beaches/praia-antiga-e2e");
  await expect(page.getByRole("heading", { name: "Sem dados recentes", exact: true })).toBeVisible();
  await expect(page.getByText(/Última observação: Verde/)).toBeVisible();
  await expect(page.getByText(/não substitui/).first()).toBeVisible();
});

test("o público mostra litoral e estuários, mantendo interiores e desconhecidas no admin", async ({ page, request, context }) => {
  test.setTimeout(120_000); // Includes cold compilation of several distinct API routes in dev.
  const { beaches } = await (await request.get("/api/beaches")).json();
  const names = beaches.map((beach: { name: string }) => beach.name);
  expect(names).toContain("Praia Principal E2E");
  expect(names).toContain("Praia Estuário E2E");
  for (const name of ["Praia Interior E2E", "Praia por Classificar E2E", "Praia Inativa E2E"]) expect(names).not.toContain(name);
  for (const slug of ["praia-interior-e2e", "praia-unknown-e2e", "praia-inativa-e2e"]) {
    for (const suffix of ["", "/state", "/reports", "/conditions", "/information", `/cameras/${publicCameraId}/preview`]) expect((await request.get(`/api/beaches/${slug}${suffix}`)).status()).toBe(404);
  }
  await page.goto("/");
  await page.getByLabel("Pesquisar praia", { exact: true }).fill("Praia Interior E2E");
  await expect(page.getByRole("link", { name: "Praia Interior E2E", exact: true })).toHaveCount(0);
  expect((await page.goto("/beaches/praia-interior-e2e"))?.status()).toBe(404);
  await useFixtureSession(context, adminId);
  await page.goto("/admin/beaches?query=Praia Interior E2E");
  await expect(page.getByRole("cell", { name: /Praia Interior E2E/ })).toBeVisible();
  await page.goto("/admin/beaches/praia-interior-e2e");
  await expect(page.getByLabel("Categoria da praia")).toHaveValue("inland");
  expect((await db.beach.findUniqueOrThrow({ where: { slug: "praia-interior-e2e" } })).isActive).toBe(true);
});

test("no telemóvel é possível reportar uma mudança e anexar fotografia privada", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/beaches/praia-principal-e2e");
  await page.getByRole("button", { name: "Amarela", exact: true }).click();
  const bytes = await sharp({ create: { width: 32, height: 24, channels: 3, background: "yellow" } }).png().toBuffer();
  await page.locator("#foto-bandeira").setInputFiles({ name: "bandeira.png", mimeType: "image/png", buffer: bytes });
  await page.getByRole("button", { name: "Enviar observação", exact: true }).click();
  await expect(page.getByText(/Observação.*registad/).first()).toBeVisible();
  const latest = await db.flagReport.findFirstOrThrow({ where: { beachId, userId: null }, orderBy: { reportedAt: "desc" }, include: { photoEvidence: true } });
  expect(latest.flagColor).toBe("yellow");
  expect(latest.photoEvidence?.validationStatus).toBe("pending");
  expect((await request.get(latest.photoEvidence!.fileUrl)).status()).toBe(401);
  await expect(page.getByText("Fotografia privada, disponível à equipa de moderação.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("a moderação rejeita com motivo e retira o report do cálculo", async ({ page, context }) => {
  await useFixtureSession(context, moderatorId);
  await page.goto(`/admin/reports?beachId=${beachId}`);
  const row = page.getByRole("row").filter({ hasText: "Vermelha" });
  await row.getByText("Rejeitar", { exact: true }).click();
  await row.getByLabel("Motivo da rejeição").fill("Cor incorreta, verificada no local.");
  await row.getByRole("button", { name: "Confirmar rejeição" }).click();
  await expect.poll(async () => (await db.flagReport.findUniqueOrThrow({ where: { id: rejectedReportId } })).rejectedAt !== null).toBe(true);
  expect(await db.moderationEvent.count({ where: { reportId: rejectedReportId, actorUserId: moderatorId, action: "report_rejected" } })).toBe(1);
});

test("a lista administrativa pagina e encontra uma praia na última página", async ({ page, context }) => {
  await useFixtureSession(context, adminId);
  await page.goto("/admin/beaches?query=Catálogo E2E");
  await expect(page.getByText("55 praias · Página 1 de 2")).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(51);
  await page.getByRole("link", { name: "Página seguinte" }).click();
  await expect(page.getByText("55 praias · Página 2 de 2")).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(6);
  await page.getByLabel("Pesquisar praias", { exact: true }).fill("Catálogo E2E 054");
  await page.getByRole("button", { name: "Pesquisar", exact: true }).click();
  await expect(page.getByText("1 praias · Página 1 de 1")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Catálogo E2E 054", exact: true })).toBeVisible();
});

test("o catálogo guarda uma câmara candidata pela página de origem e permite rever a recolha", async ({ page, context }) => {
  await useFixtureSession(context, adminId);
  await page.goto("/admin/cameras/new");
  await page.getByLabel("Praia", { exact: true }).selectOption(beachId);
  await page.getByLabel("Nome", { exact: true }).fill("Câmara candidata E2E");
  await page.getByLabel("Fornecedor ou entidade").fill("Entidade de teste");
  await page.getByLabel("Página de origem da câmara").fill("https://example.test/praia-webcam");
  await page.getByLabel("Notas da recolha e revisão").fill("Ainda falta identificar a ligação direta e verificar o enquadramento.");
  await page.getByRole("button", { name: "Guardar câmara", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/cameras\/(?!new)[^/]+$/);
  await expect(page.getByRole("link", { name: "Abrir página de origem" })).toBeVisible();
  await page.getByLabel("Estado da recolha", { exact: true }).selectOption("reviewing");
  const saved = page.waitForResponse((response) => response.url().includes("/api/admin/cameras/") && response.request().method() === "PATCH");
  await page.getByRole("button", { name: "Guardar câmara", exact: true }).click();
  expect((await saved).status()).toBe(200);
  await expect.poll(async () => (await db.camera.findFirstOrThrow({ where: { name: "Câmara candidata E2E" } })).catalogueStatus).toBe("reviewing");
  await page.reload();
  await expect(page.getByLabel("Estado da recolha", { exact: true })).toHaveValue("reviewing");
  await page.goto("/admin/cameras?query=Câmara candidata E2E&status=reviewing");
  await expect(page.getByRole("heading", { name: "Catálogo de câmaras" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Em análise", exact: true })).toBeVisible();
  const camera = await db.camera.findFirstOrThrow({ where: { name: "Câmara candidata E2E" } });
  expect(camera.isActive).toBe(false);
  expect(camera.snapshotUrl).toBeNull();
  expect(camera.sourcePageUrl).toBe("https://example.test/praia-webcam");
  expect(await db.mLObservation.count({ where: { cameraId: camera.id } })).toBe(0);
});

test("o formulário de câmaras impede alterações antes de o JavaScript estar pronto", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    await useFixtureSession(context, adminId);
    const page = await context.newPage();
    await page.goto("/admin/cameras/new");
    await expect(page.getByLabel("Estado da recolha", { exact: true })).toBeDisabled();
    await expect(page.getByLabel("Nome", { exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "A preparar formulário…", exact: true })).toBeDisabled();
  } finally { await context.close(); }
});

test("as fontes descobertas permitem associar uma praia sem ativar captura ou ML", async ({ page, context }) => {
  await useFixtureSession(context, adminId);
  await page.goto("/admin/cameras/discovery?query=Rabaçal");
  await expect(page.getByRole("heading", { name: "Fontes encontradas", exact: true })).toBeVisible();
  const row = page.getByRole("article").filter({ hasText: "NetMadeira" });
  await row.getByRole("link", { name: "Associar praia e rever fonte" }).click();
  await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("Rabaçal");
  await expect(page.getByLabel("Página de origem da câmara")).toHaveValue("https://www.netmadeira.com/webcams/show/netmadeira/rabacal-madeira");
  await expect(page.getByLabel("Praia", { exact: true })).toHaveValue("");
  await page.getByLabel("Praia", { exact: true }).selectOption(beachId);
  await page.getByRole("button", { name: "Guardar câmara", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/cameras\/(?!new)[^/]+$/);
  const camera = await db.camera.findFirstOrThrow({ where: { provider: "NetMadeira", name: "Rabaçal" } });
  expect(camera).toMatchObject({ beachId, catalogueStatus: "candidate", usagePermission: "unknown", isActive: false, snapshotUrl: null });
  await page.goto("/admin/cameras/discovery?query=Rabaçal&status=all");
  await expect(page.getByRole("link", { name: "Rever câmara registada", exact: true })).toHaveAttribute("href", `/admin/cameras/${camera.id}`);
});

test("a revisão abre uma fonte no mapa e distingue iframe oficial de imagem pontual", async ({ page, context }) => {
  await useFixtureSession(context, adminId);
  const before = await db.camera.count();
  let useImage = false;
  await page.route("https://www.youtube.com/embed/**", (route) => route.fulfill({ contentType: "text/html", body: "<title>Leitor oficial de teste</title>" }));
  const bytes = await sharp({ create: { width: 120, height: 80, channels: 3, background: "blue" } }).png().toBuffer();
  await page.route("https://media.example.test/netmadeira.png", (route) => route.fulfill({ contentType: "image/png", body: bytes }));
  await page.route("**/api/admin/cameras/discovery/preview", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ sourcePageUrl: "https://www.netmadeira.com/webcams/show/netmadeira/ponta-do-sol" });
    await route.fulfill({ json: { feed: { kind: useImage ? "image" : "embed", url: useImage ? "https://media.example.test/netmadeira.png" : "https://www.youtube.com/embed/abcDEF123_-?autoplay=1&mute=1&rel=0", origin: "provider_page", resolvedAt: new Date().toISOString() } } });
  });
  await page.goto("/admin/cameras/discovery?query=Ponta do Sol&status=all");
  await page.getByText("Como rever uma associação, passo a passo", { exact: true }).click();
  await expect(page.getByText(/mantém por associar/)).toBeVisible();
  await page.getByRole("link", { name: "Ver no mapa e abrir leitor", exact: true }).click();
  const reader = page.getByRole("region", { name: "Transmissão da câmara selecionada" });
  await expect(reader.getByTitle("Leitor oficial da câmara", { exact: true })).toBeVisible();
  await expect(reader.getByText("Leitor oficial incorporado — reprodução por confirmar", { exact: true })).toBeVisible();
  await expect(reader.getByLabel("Vídeo da câmara", { exact: true })).toHaveCount(0);
  await expect(reader.getByRole("link", { name: "Abrir no fornecedor" })).toHaveAttribute("href", "https://www.netmadeira.com/webcams-madeira/ponta-do-sol");
  useImage = true;
  await reader.getByRole("button", { name: "Renovar ligação e testar" }).click();
  await expect(reader.getByTitle("Leitor oficial da câmara", { exact: true })).toHaveCount(0);
  await expect(reader.getByText("Imagem carregada", { exact: true })).toBeVisible();
  await expect(reader.getByText(/Imagem pontual, sem atualização automática/)).toBeVisible();
  expect(await db.camera.count()).toBe(before);
  await reader.getByRole("button", { name: "Parar pré-visualização" }).click();
  await expect(reader.getByRole("img")).toHaveCount(0);
});

test("o painel reproduz vídeo, distingue pausa e mantém a análise ML em falta", async ({ page, context }) => {
  test.setTimeout(120_000); // Includes generating video and two map playback sessions.
  await useFixtureSession(context, adminId);
  const camera = await db.camera.create({ data: { beachId, name: "Pré-visualização E2E", isActive: false, streamUrl: "https://media.example.test/preview.webm" } });
  await page.goto("/");
  // Generate a genuine browser-decodable video with changing frames, without
  // depending on a real webcam or publishing provider media in the test suite.
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement("canvas"); canvas.width = 160; canvas.height = 90;
    const ctx = canvas.getContext("2d")!;
    const stream = canvas.captureStream(10);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp8" });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => chunks.push(event.data);
    let frame = 0;
    const timer = setInterval(() => { ctx.fillStyle = frame++ % 2 ? "#009966" : "#006699"; ctx.fillRect(0, 0, 160, 90); }, 100);
    recorder.start();
    await new Promise((resolve) => setTimeout(resolve, 8000));
    await new Promise<void>((resolve) => { recorder.onstop = () => resolve(); recorder.stop(); });
    clearInterval(timer); stream.getTracks().forEach((track) => track.stop());
    return Array.from(new Uint8Array(await new Blob(chunks, { type: "video/webm" }).arrayBuffer()));
  });
  await page.route("https://media.example.test/preview.webm", (route) => route.fulfill({ contentType: "video/webm", body: Buffer.from(bytes) }));
  await page.goto(`/admin/cameras/${camera.id}`);
  await expect(page.getByText("Sem análise ML", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Abrir pré-visualização", exact: true }).click();
  await expect(page.getByText("Vídeo em reprodução · 160 × 90", { exact: true })).toBeVisible();
  await expect(page.getByText(/Atualidade da imagem não verificada/)).toBeVisible();
  await page.getByLabel("Vídeo da câmara", { exact: true }).evaluate((element: HTMLVideoElement) => element.pause());
  await expect(page.getByText("Reprodução em pausa · 160 × 90", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Parar pré-visualização" }).click();
  await expect(page.getByLabel("Vídeo da câmara", { exact: true })).toHaveCount(0);
  expect(await db.mLObservation.count({ where: { cameraId: camera.id } })).toBe(0);
  expect(await db.cameraSnapshot.count({ where: { cameraId: camera.id } })).toBe(0);
  await db.mLObservation.create({ data: { cameraId: camera.id, flagColor: "red", confidence: 0.9, observedAt: new Date(Date.now() - 3 * 60_000), rawPayload: { modelVersion: "future-provider-test" } } });
  await page.reload();
  await expect(page.getByText("Sem análise ML recente", { exact: true })).toBeVisible();
  await expect(page.getByText(/Última cor observada:/)).toContainText("Vermelha");
  await db.mLObservation.create({ data: { cameraId: camera.id, flagColor: "green", confidence: 0.99, observedAt: new Date(), rawPayload: { modelVersion: "mock-provider", simulated: true } } });
  await page.reload();
  await expect(page.getByText("Simulação — sem deteção real", { exact: true })).toBeVisible();
  await expect(page.getByText(/Cor indicada pela análise:/)).toHaveCount(0);
  await page.screenshot({ path: ".local/cameras/preview-e2e.png", fullPage: false });
  await page.goto("/admin/cameras/map");
  await page.getByLabel("Pesquisar no mapa", { exact: true }).fill("Pré-visualização E2E");
  await page.getByRole("region", { name: "Resultados do mapa de câmaras" }).getByRole("button").click();
  const reader = page.getByRole("region", { name: "Transmissão da câmara selecionada" });
  await expect(reader.getByText("Vídeo em reprodução · 160 × 90", { exact: true })).toBeVisible();
  await expect(reader.getByText("Simulação — sem deteção real", { exact: true })).toBeVisible();
  const mapBox = await page.getByRole("region", { name: "Cartografia de câmaras", exact: true }).boundingBox();
  const readerBox = await reader.boundingBox();
  expect(readerBox!.y).toBeGreaterThanOrEqual(mapBox!.y + mapBox!.height);
  const video = await reader.getByLabel("Vídeo da câmara", { exact: true }).elementHandle();
  await page.getByLabel("Pesquisar no mapa", { exact: true }).fill("Fonte inexistente");
  await expect(reader.getByLabel("Vídeo da câmara", { exact: true })).toHaveCount(0);
  await expect.poll(async () => video!.evaluate((element: HTMLVideoElement) => element.paused && !element.getAttribute("src"))).toBe(true);
  // An unregistered catalogue source must open the same reader. Keep provider
  // traffic deterministic while exercising selection, autoplay and cleanup.
  const camerasBeforePreview = await db.camera.count();
  await page.route("**/api/admin/cameras/discovery/preview", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ sourcePageUrl: "https://beachcam.meo.pt/livecams/praia-da-gale/" });
    await route.fulfill({ json: { feed: { kind: "video", url: "https://media.example.test/preview.webm", origin: "provider_page", resolvedAt: new Date().toISOString() } } });
  });
  await page.getByLabel("Pesquisar no mapa", { exact: true }).fill("Praia da Galé");
  await page.getByRole("region", { name: "Resultados do mapa de câmaras" }).getByRole("button").click();
  await expect(reader.getByText(/Fonte por associar:/)).toBeVisible();
  await expect(reader.getByText("Vídeo em reprodução · 160 × 90", { exact: true })).toBeVisible();
  await expect(reader.getByText("Sem análise ML", { exact: true })).toBeVisible();
  expect(await db.camera.count()).toBe(camerasBeforePreview);
  await reader.getByRole("button", { name: "Parar pré-visualização" }).click();
  await expect(reader.getByLabel("Vídeo da câmara", { exact: true })).toHaveCount(0);
});
