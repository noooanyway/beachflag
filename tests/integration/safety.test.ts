// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import type { PrismaClient } from "@prisma/client";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

const mail = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("@/lib/auth/mail", () => ({ accountMailConfiguration: () => "http://localhost:3000", sendAccountMail: mail.send }));
const databaseUrl = process.env.SAFETY_TEST_DATABASE_URL;
let db: PrismaClient;
let sandbox: string;

describe.skipIf(!databaseUrl)("moderation, private media and account lifecycle in PostgreSQL", () => {
  beforeAll(async () => {
    const target = new URL(databaseUrl!);
    if (!["localhost", "127.0.0.1"].includes(target.hostname) ||
      !target.searchParams.get("schema")?.startsWith("beachflag_safety_test_")) throw new Error("É necessário um esquema de teste local isolado.");
    vi.stubEnv("DATABASE_URL", databaseUrl!);
    sandbox = await mkdtemp(path.join(tmpdir(), "beachflag-tests-"));
    vi.stubEnv("PRIVATE_UPLOAD_DIR", sandbox);
    db = (await import("@/lib/db/prisma")).prisma;
  });
  afterAll(async () => {
    if (db) await db.$disconnect();
    if (sandbox && path.dirname(sandbox) === path.resolve(tmpdir()) && path.basename(sandbox).startsWith("beachflag-tests-")) {
      await rm(sandbox, { recursive: true });
    }
    vi.unstubAllEnvs();
  });
  async function fixture() {
    const owner = await db.user.create({ data: { email: `${crypto.randomUUID()}@example.test`, displayName: "Conta de teste" } });
    const moderator = await db.user.create({ data: { role: "moderator" } });
    const beach = await db.beach.create({ data: { waterCategory: "coastal", name: "Praia de teste", slug: crypto.randomUUID(), latitude: 38, longitude: -9 } });
    const source = await db.source.create({ data: { type: "normal_user", userId: owner.id } });
    const report = await db.flagReport.create({ data: {
      beachId: beach.id, sourceId: source.id, userId: owner.id, flagColor: "green", reportedAt: new Date(), distanceMeters: 100
    } });
    const photo = await db.photoEvidence.create({ data: {
      beachId: beach.id, flagReportId: report.id, fileUrl: "", originalFileName: "test.jpg",
      mimeType: "image/jpeg", fileSizeBytes: 100, imageHash: crypto.randomUUID()
    } });
    return { owner, moderator, beach, report, photo };
  }
  it("preserves existing accounts and beach edits when repeating the development seed", async () => {
    const { seedDevelopment } = await import("../../prisma/seed");
    await seedDevelopment(db);
    const existing = await db.user.findUniqueOrThrow({ where: { email: "admin@example.com" } });
    const changedPassword = await hashPassword("DifferentLocalPassword123!");
    await db.user.update({ where: { id: existing.id }, data: { passwordHash: changedPassword, role: "trusted_user", status: "suspended" } });
    await db.beach.update({ where: { slug: "carcavelos" }, data: { name: "Carcavelos editada", hasLifeguard: false } });
    await seedDevelopment(db);
    expect(await db.user.findUniqueOrThrow({ where: { id: existing.id } })).toMatchObject({ passwordHash: changedPassword, role: "trusted_user", status: "suspended" });
    expect(await db.beach.findUniqueOrThrow({ where: { slug: "carcavelos" } })).toMatchObject({ name: "Carcavelos editada", hasLifeguard: false });
  });
  it("hides inland beaches publicly without deleting their reports or cameras", async () => {
    const { beach, report } = await fixture();
    const { listBeaches, getBeachDetail, resolveBeachId } = await import("@/lib/db/beaches");
    await db.camera.create({ data: { beachId: beach.id, name: "Câmara histórica interior" } });
    await db.beach.update({ where: { id: beach.id }, data: { waterCategory: "inland" } });
    expect((await listBeaches()).some((row) => row.id === beach.id)).toBe(false);
    await expect(getBeachDetail(beach.slug)).rejects.toMatchObject({ status: 404 });
    await expect(resolveBeachId(beach.id)).rejects.toMatchObject({ status: 404 });
    expect(await resolveBeachId(beach.id, { includeHidden: true })).toBe(beach.id);
    expect(await db.flagReport.findUnique({ where: { id: report.id } })).not.toBeNull();
    expect(await db.camera.count({ where: { beachId: beach.id } })).toBe(1);
    expect((await db.beach.findUniqueOrThrow({ where: { id: beach.id } })).isActive).toBe(true);
  });
  it("publishes ML and scoring atomically while rejecting mocks and unapproved sources", async () => {
    const { beach } = await fixture();
    const { createMLObservation } = await import("@/lib/db/ml-observations");
    const camera = await db.camera.create({ data: { beachId: beach.id, name: "ML integration", isActive: false } });
    const input = { cameraId: camera.id, beachId: beach.id, predictedColor: "red", confidence: 0.9, modelVersion: "flag-v1", observedAt: new Date() };
    const before = await db.flagReport.count({ where: { beachId: beach.id } });
    await expect(createMLObservation(input)).rejects.toThrow(/câmara ativa/);
    await db.camera.update({ where: { id: camera.id }, data: { isActive: true, catalogueStatus: "validated", flagVisibility: "visible", usagePermission: "allowed", snapshotUrl: "https://example.test/frame.jpg" } });
    await expect(createMLObservation({ ...input, rawPayload: { simulated: true } })).rejects.toThrow(/Simulações/);
    await expect(createMLObservation({ ...input, observedAt: new Date(Date.now() - 3 * 60_000) })).rejects.toThrow(/dois minutos/);
    expect(await db.flagReport.count({ where: { beachId: beach.id } })).toBe(before);
    const result = await createMLObservation(input);
    expect(result.observation.flagReportId).toBe(result.report.id);
    expect(result.state.status).not.toBe("confirmed");
    expect(await db.flagReport.count({ where: { beachId: beach.id } })).toBe(before + 1);
    // Force a failure after the report is inserted to prove transaction rollback.
    await db.$executeRawUnsafe('ALTER TABLE "MLObservation" ADD CONSTRAINT ml_test_failure CHECK (confidence <> 0.123456) NOT VALID');
    try { await expect(createMLObservation({ ...input, confidence: 0.123456 })).rejects.toThrow(); }
    finally { await db.$executeRawUnsafe('ALTER TABLE "MLObservation" DROP CONSTRAINT ml_test_failure'); }
    expect(await db.flagReport.count({ where: { beachId: beach.id } })).toBe(before + 1);
    expect(await db.mLObservation.count({ where: { cameraId: camera.id } })).toBe(1);
  });
  it("serializes concurrent reputation changes without losing adjustments", async () => {
    const { owner } = await fixture();
    const { createReputationEvent } = await import("@/lib/db/reputation");
    await Promise.all(Array.from({ length: 8 }, () => createReputationEvent({
      userId: owner.id, type: "moderator_adjustment", points: 3, reason: "Teste concorrente"
    })));
    expect((await db.user.findUniqueOrThrow({ where: { id: owner.id } })).reputationScore).toBe(24);
    expect(await db.reputationEvent.count({ where: { userId: owner.id } })).toBe(8);
  });
  it("imports only unambiguous cameras, preserves reviews and deduplicates repeated imports", async () => {
    const { importDiscoveredCameras } = await import("@/lib/db/camera-import");
    const beach = await db.beach.create({ data: { waterCategory: "coastal", name: "Barra Importação", slug: crypto.randomUUID(), municipality: "Ílhavo", latitude: 40.64, longitude: -8.75 } });
    const source = { name: "Praia Barra Importação", provider: "MEO Beachcam", sourcePageUrl: "https://beachcam.meo.pt/livecams/import-test/", latitude: 40.64, longitude: -8.75, region: "centro" };
    const data = { discoveredAt: new Date().toISOString(), indexes: [{ url: "https://beachcam.meo.pt/livecams/", count: 2 }], sources: [source, { ...source, sourcePageUrl: "https://beachcam.meo.pt/livecams/import-ambiguous/", name: "Panorama sem praia definida" }] };
    const reports = await db.flagReport.count(); const ml = await db.mLObservation.count();
    await importDiscoveredCameras(db, data);
    expect(await db.camera.count({ where: { beachId: beach.id } })).toBe(0);
    const [first, second] = await Promise.all([importDiscoveredCameras(db, data, true), importDiscoveredCameras(db, data, true)]);
    expect([first, second].flatMap((r) => r.rows).filter((r) => r.result === "matched")).toHaveLength(1);
    const camera = await db.camera.findFirstOrThrow({ where: { beachId: beach.id } });
    expect(camera).toMatchObject({ isActive: false, catalogueStatus: "candidate", usagePermission: "unknown", snapshotUrl: null });
    await db.camera.update({ where: { id: camera.id }, data: { catalogueStatus: "reviewing", notes: "Revisão manual preservada" } });
    await importDiscoveredCameras(db, data, true);
    expect(await db.camera.count({ where: { beachId: beach.id } })).toBe(1);
    expect((await db.camera.findUniqueOrThrow({ where: { id: camera.id } })).notes).toBe("Revisão manual preservada");
    expect(await db.moderationEvent.count({ where: { beachId: beach.id, action: "camera_created" } })).toBe(1);
    expect(await db.flagReport.count()).toBe(reports); expect(await db.mLObservation.count()).toBe(ml);
  });
  it("collects and reviews a camera without producing flag or ML observations", async () => {
    const { beach, moderator } = await fixture();
    const { createAdminCamera, updateAdminCamera, listAdminCameras } = await import("@/lib/db/cameras");
    const { getBeachDetail } = await import("@/lib/db/beaches");
    const reportsBefore = await db.flagReport.count();
    const mlBefore = await db.mLObservation.count();
    const camera = await createAdminCamera({ beachId: beach.id, name: "Câmara candidata de teste", sourcePageUrl: "https://example.test/praia", provider: "Fornecedor de teste" }, moderator.id);
    expect(camera).toMatchObject({ catalogueStatus: "candidate", isActive: false, snapshotUrl: null });
    await expect(updateAdminCamera(camera.id, { latitude: 38.7 }, moderator.id)).rejects.toThrow();
    await updateAdminCamera(camera.id, { latitude: 38.7, longitude: -9.2, locationVerified: true, locationNotes: "Posição sintética do teste" }, moderator.id);
    expect(await db.camera.findUniqueOrThrow({ where: { id: camera.id } })).toMatchObject({ latitude: 38.7, longitude: -9.2, locationVerified: true });
    await expect(updateAdminCamera(camera.id, { latitude: null }, moderator.id)).rejects.toThrow();
    await updateAdminCamera(camera.id, { latitude: null, longitude: null, locationVerified: false }, moderator.id);
    expect((await getBeachDetail(beach.id)).cameras).toHaveLength(0);
    expect(await db.moderationEvent.count({ where: { action: "camera_created", actorUserId: moderator.id, beachId: beach.id } })).toBe(1);
    await expect(updateAdminCamera(camera.id, { catalogueStatus: "validated" }, moderator.id)).rejects.toThrow();
    expect((await db.camera.findUniqueOrThrow({ where: { id: camera.id } })).catalogueStatus).toBe("candidate");
    await updateAdminCamera(camera.id, { catalogueStatus: "validated", flagVisibility: "visible", usagePermission: "allowed", snapshotUrl: "https://example.test/frame.jpg", isActive: true, publicPlaybackEnabled: true }, moderator.id);
    expect((await getBeachDetail(beach.id)).cameras).toHaveLength(1);
    await expect(updateAdminCamera(camera.id, { snapshotUrl: null }, moderator.id)).rejects.toThrow();
    expect((await listAdminCameras({ status: "validated", query: "Fornecedor de teste" })).some((c) => c.id === camera.id)).toBe(true);
    await expect(updateAdminCamera(camera.id, { catalogueStatus: "discarded", isActive: true }, moderator.id)).rejects.toThrow();
    await updateAdminCamera(camera.id, { catalogueStatus: "discarded", isActive: false, publicPlaybackEnabled: false }, moderator.id);
    expect(await db.flagReport.count()).toBe(reportsBefore);
    expect(await db.mLObservation.count()).toBe(mlBefore);
  });
  it("publishes a panorama only after explicit review, preserving the ML gate and auditing changes", async () => {
    const { beach, moderator } = await fixture();
    const { createAdminCamera, updateAdminCamera } = await import("@/lib/db/cameras");
    const { getBeachDetail } = await import("@/lib/db/beaches");
    const camera = await createAdminCamera({ beachId: beach.id, name: "Panorama sem bandeira", sourcePageUrl: "https://beachcam.meo.pt/livecams/praia-da-gale/", flagVisibility: "not_visible" }, moderator.id);
    expect((await getBeachDetail(beach.id)).cameras[0]).toMatchObject({ canPlay: false, associationReviewed: false });
    await expect(updateAdminCamera(camera.id, { publicPlaybackEnabled: true }, moderator.id)).rejects.toThrow();
    await updateAdminCamera(camera.id, { publicPlaybackEnabled: true, usagePermission: "allowed", isActive: true }, moderator.id);
    const publicCamera = (await getBeachDetail(beach.id)).cameras[0];
    expect(publicCamera).toMatchObject({ canPlay: true, associationReviewed: true });
    expect(publicCamera).not.toHaveProperty("streamUrl");
    expect(publicCamera).not.toHaveProperty("notes");
    await expect(updateAdminCamera(camera.id, { catalogueStatus: "validated" }, moderator.id)).rejects.toThrow();
    const event = await db.moderationEvent.findFirstOrThrow({ where: { beachId: beach.id, action: "camera_activated" } });
    expect(event.actorUserId).toBe(moderator.id);
    expect(event.metadata).toMatchObject({ previousPublicPlaybackEnabled: false, publicPlaybackEnabled: true });
    await updateAdminCamera(camera.id, { publicPlaybackEnabled: false }, moderator.id);
    expect((await getBeachDetail(beach.id)).cameras[0].canPlay).toBe(false);
  });
  it("rewards independent verified consensus once, including across recalculations and repeated observations", async () => {
    const { owner, beach, report } = await fixture();
    const { recalculateBeachState } = await import("@/lib/db/flag-state");
    const official = await db.user.create({ data: { role: "lifeguard" } });
    const source = await db.source.create({ data: { type: "lifeguard", userId: official.id } });
    const anchorAt = new Date(report.reportedAt.getTime() + 1_000);
    await db.flagReport.create({ data: { beachId: beach.id, sourceId: source.id, userId: official.id, flagColor: "green", reportedAt: anchorAt, distanceMeters: 100 } });
    await Promise.all([0, 1, 2].map(() => recalculateBeachState(beach.id, { now: anchorAt })));
    expect((await db.user.findUniqueOrThrow({ where: { id: owner.id } })).reputationScore).toBe(2);
    expect(await db.reputationEvent.count({ where: { userId: owner.id, type: "report_confirmed" } })).toBe(1);
    await db.flagReport.create({ data: { beachId: beach.id, sourceId: report.sourceId, userId: owner.id, flagColor: "green", reportedAt: new Date(anchorAt.getTime() - 1), distanceMeters: 100 } });
    await recalculateBeachState(beach.id, { now: anchorAt });
    expect((await db.user.findUniqueOrThrow({ where: { id: owner.id } })).reputationScore).toBe(2);
  });
  it("cleans a prepared photo after rejected submission without deleting attached media", async () => {
    const { owner, beach } = await fixture();
    const { createAuthSession, getSessionFromToken } = await import("@/lib/auth/session");
    const actor = (await getSessionFromToken((await createAuthSession(owner.id)).token))!;
    const { createFlagReportForBeach } = await import("@/lib/db/reports");
    const bytes = await sharp({ create: { width: 10, height: 10, channels: 3, background: "blue" } }).png().toBuffer();
    const upload = { file: new File([new Uint8Array(bytes)], "test.png", { type: "image/png" }) };
    const result = await createFlagReportForBeach(beach.id, { color: "green", sourceType: "normal_user" }, { authenticatedUser: actor.user, photoEvidence: upload });
    const before = (await readdir(path.join(sandbox, "evidence"))).length;
    await expect(createFlagReportForBeach(beach.id, { color: "green", sourceType: "normal_user" }, { authenticatedUser: actor.user, photoEvidence: upload })).rejects.toThrow();
    expect((await readdir(path.join(sandbox, "evidence"))).length).toBe(before);
    expect(await db.photoEvidence.findUnique({ where: { flagReportId: result.report.id } })).not.toBeNull();
  });
  it("paginates and filters administrative beach rows without omitting matches on later pages", async () => {
    const { getAdminBeachPage } = await import("@/lib/db/admin");
    await db.beach.createMany({ data: Array.from({ length: 55 }, (_, i) => ({
      name: `Paginação ${String(i).padStart(3, "0")}`, slug: `pagination-${i}`, latitude: 38, longitude: -9, municipality: "Teste", isActive: i !== 54
    })) });
    const first = await getAdminBeachPage({ query: "Paginação", pageSize: 50 });
    const second = await getAdminBeachPage({ query: "Paginação", page: 2, pageSize: 50 });
    expect(first.beaches).toHaveLength(50); expect(second.beaches).toHaveLength(5);
    expect(first.pagination.total).toBe(55);
    expect(first.beaches.map((b) => b.id).some((id) => second.beaches.some((b) => b.id === id))).toBe(false);
    expect((await getAdminBeachPage({ query: "Paginação", status: "inactive" })).beaches).toHaveLength(1);
  });
  it("audits photo decisions and repeated toggles preserve the net reward", async () => {
    const { owner, moderator, photo, report } = await fixture();
    const { validatePhotoEvidence, rejectPhotoEvidence } = await import("@/lib/db/photo-evidence");
    await Promise.all([validatePhotoEvidence(photo.id, moderator.id), validatePhotoEvidence(photo.id, moderator.id)]);
    expect((await db.user.findUniqueOrThrow({ where: { id: owner.id } })).reputationScore).toBe(2);
    expect(await db.moderationEvent.count({ where: { reportId: report.id, actorUserId: moderator.id } })).toBe(1);
    await rejectPhotoEvidence(photo.id, { reason: "A imagem não corresponde à observação." }, moderator.id);
    expect((await db.user.findUniqueOrThrow({ where: { id: owner.id } })).reputationScore).toBe(-2);
    await validatePhotoEvidence(photo.id, moderator.id);
    expect((await db.user.findUniqueOrThrow({ where: { id: owner.id } })).reputationScore).toBe(2);
    const { rejectFlagReport } = await import("@/lib/db/moderation-queue");
    await Promise.all([0, 1].map(() => rejectFlagReport(report.id, { reason: "Bandeira reportada incorretamente." }, moderator.id)));
    expect((await db.user.findUniqueOrThrow({ where: { id: owner.id } })).reputationScore).toBe(-3);
    expect(await db.reputationEvent.count({ where: { flagReportId: report.id, type: "report_rejected" } })).toBe(1);
  });
  it("rolls back a photo decision if the audit cannot be saved", async () => {
    const { owner, photo } = await fixture();
    const { validatePhotoEvidence } = await import("@/lib/db/photo-evidence");
    await expect(validatePhotoEvidence(photo.id, "missing-moderator")).rejects.toThrow();
    expect((await db.photoEvidence.findUniqueOrThrow({ where: { id: photo.id } })).validationStatus).toBe("pending");
    expect((await db.user.findUniqueOrThrow({ where: { id: owner.id } })).reputationScore).toBe(0);
  });
  it("updates roles and audit together and revokes sessions when a user is suspended", async () => {
    const { owner, moderator } = await fixture();
    const { createAuthSession, getSessionFromToken } = await import("@/lib/auth/session");
    const { updateAdminUser } = await import("@/lib/db/admin-users");
    const actor = (await getSessionFromToken((await createAuthSession(moderator.id)).token))!;
    await createAuthSession(owner.id);
    await updateAdminUser(owner.id, { role: "trusted_user" }, actor);
    await updateAdminUser(owner.id, { role: "trusted_user" }, actor);
    expect(await db.reputationEvent.count({ where: { userId: owner.id, type: "trusted_promotion" } })).toBe(1);
    await expect(updateAdminUser(owner.id, { status: "suspended" }, {
      ...actor, user: { ...actor.user, id: "missing-actor" }
    })).rejects.toThrow();
    expect((await db.user.findUniqueOrThrow({ where: { id: owner.id } })).status).toBe("active");
    await updateAdminUser(owner.id, { status: "suspended" }, actor);
    expect(await db.authSession.count({ where: { userId: owner.id } })).toBe(0);
  });
  it("refreshes expired states before counting the administration dashboard", async () => {
    const { beach, report } = await fixture();
    const { recalculateBeachState } = await import("@/lib/db/flag-state");
    const { getAdminSummary } = await import("@/lib/db/admin");
    await recalculateBeachState(beach.id);
    await db.flagReport.update({ where: { id: report.id }, data: { reportedAt: new Date(Date.now() - 121 * 60_000) } });
    await db.flagState.update({ where: { beachId: beach.id }, data: { status: "confirmed", validUntil: new Date(0) } });
    await getAdminSummary();
    expect((await db.flagState.findUniqueOrThrow({ where: { beachId: beach.id } })).status).toBe("stale");
  });
  it("serves private images only to the owner or moderation and expires their access", async () => {
    const { owner, moderator, photo } = await fixture();
    const { createAuthSession } = await import("@/lib/auth/session");
    const { storePrivatePhoto } = await import("@/lib/evidence/private-storage");
    const { GET } = await import("@/app/api/media/[kind]/[file]/route");
    const bytes = await sharp({ create: { width: 20, height: 20, channels: 3, background: "yellow" } }).jpeg().toBuffer();
    const stored = await storePrivatePhoto(bytes, "image/jpeg", "evidence");
    await db.photoEvidence.update({ where: { id: photo.id }, data: { fileUrl: stored.fileUrl } });
    const context = { params: Promise.resolve({ kind: "evidence", file: stored.fileUrl.split("/").at(-1)! }) };
    const request = (token?: string) => new Request(`http://localhost${stored.fileUrl}`, { headers: token ? { cookie: `beachflag_session=${token}` } : {} });
    expect((await GET(request(), context)).status).toBe(401);
    const ownerSession = await createAuthSession(owner.id);
    const ownResponse = await GET(request(ownerSession.token), context);
    expect(ownResponse.status).toBe(200);
    expect(ownResponse.headers.get("cache-control")).toBe("private, no-store");
    expect((await GET(request((await createAuthSession(moderator.id)).token), context)).status).toBe(200);
    const other = await db.user.create({ data: {} });
    expect((await GET(request((await createAuthSession(other.id)).token), context)).status).toBe(404);
    await db.photoEvidence.update({ where: { id: photo.id }, data: { createdAt: new Date(Date.now() - 31 * 86_400_000) } });
    expect((await GET(request(ownerSession.token), context)).status).toBe(404);
  });
  it("resets passwords once, rejects the wrong purpose and revokes existing sessions", async () => {
    const { owner } = await fixture();
    const { requestAccountToken, consumeAccountToken } = await import("@/lib/db/account-tokens");
    const { createAuthSession } = await import("@/lib/auth/session");
    await db.user.update({ where: { id: owner.id }, data: { passwordHash: await hashPassword("OldPassword123!") } });
    await createAuthSession(owner.id);
    await requestAccountToken(owner.email!, "reset_password");
    const email = mail.send.mock.calls.at(-1)![0] as { text: string };
    const token = /#token=([a-f0-9]{64})/.exec(email.text)![1];
    expect((await db.accountToken.findFirstOrThrow({ where: { userId: owner.id } })).tokenHash).not.toBe(token);
    await expect(consumeAccountToken({ token }, "verify_email")).rejects.toThrow();
    const attempts = await Promise.allSettled([0, 1].map(() => consumeAccountToken({ token, password: "NewPassword123!" }, "reset_password")));
    expect(attempts.filter((a) => a.status === "fulfilled")).toHaveLength(1);
    expect(await db.authSession.count({ where: { userId: owner.id } })).toBe(0);
    expect(await verifyPassword("NewPassword123!", (await db.user.findUniqueOrThrow({ where: { id: owner.id } })).passwordHash!)).toBe(true);
  });
  it("invalidates previous and expired links and verifies email separately from identity", async () => {
    const { owner } = await fixture();
    const { requestAccountToken, consumeAccountToken } = await import("@/lib/db/account-tokens");
    const tokenFromMail = () => /#token=([a-f0-9]{64})/.exec((mail.send.mock.calls.at(-1)![0] as { text: string }).text)![1];
    await requestAccountToken(owner.email!, "verify_email"); const previous = tokenFromMail();
    await requestAccountToken(owner.email!, "verify_email"); const current = tokenFromMail();
    await expect(consumeAccountToken({ token: previous }, "verify_email")).rejects.toThrow();
    await consumeAccountToken({ token: current }, "verify_email");
    const verified = await db.user.findUniqueOrThrow({ where: { id: owner.id } });
    expect(verified.emailVerified).not.toBeNull();
    expect(verified.role).toBe("normal_user");
    await requestAccountToken(owner.email!, "reset_password"); const expired = tokenFromMail();
    await db.accountToken.updateMany({ where: { userId: owner.id, purpose: "reset_password" }, data: { expiresAt: new Date(0) } });
    await expect(consumeAccountToken({ token: expired, password: "NewPassword123!" }, "reset_password")).rejects.toThrow();
    const calls = mail.send.mock.calls.length;
    await requestAccountToken("does-not-exist@example.test", "reset_password");
    expect(mail.send.mock.calls.length).toBe(calls);
  });
});
