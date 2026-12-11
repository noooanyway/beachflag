// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/beaches/[id]/conditions/route";
import { ApiError } from "@/lib/api/errors";
const mocks = vi.hoisted(() => ({ beach: vi.fn(), coordinates: vi.fn(), conditions: vi.fn() }));
vi.mock("@/lib/db/beaches", () => ({ resolveBeachId: mocks.beach }));
vi.mock("@/lib/db/prisma", () => ({ prisma: { beach: { findUniqueOrThrow: mocks.coordinates } } }));
vi.mock("@/lib/conditions/open-meteo", () => ({ getBeachConditions: mocks.conditions }));
const request = new Request("http://localhost:3000/api/beaches/a/conditions?latitude=0&longitude=0&url=http://localhost");
const context = { params: Promise.resolve({ id: "a" }) };
beforeEach(() => vi.resetAllMocks());
it("obtains coordinates exclusively from a public beach, ignoring arbitrary client targets", async () => {
  mocks.beach.mockResolvedValue("public-id"); mocks.coordinates.mockResolvedValue({ latitude: 38.68, longitude: -9.33 });
  mocks.conditions.mockResolvedValue({ weatherAvailable: false, marineAvailable: false, hours: [] });
  const response = await GET(request, context);
  expect(response.status).toBe(200);
  expect(mocks.conditions).toHaveBeenCalledWith(38.68, -9.33);
  expect(response.headers.get("cache-control")).toBe("no-store");
});
it("never contacts a weather provider for hidden or nonexistent beaches", async () => {
  mocks.beach.mockRejectedValue(new ApiError(404, "Praia não encontrada"));
  expect((await GET(request, context)).status).toBe(404);
  expect(mocks.conditions).not.toHaveBeenCalled();
  expect(mocks.coordinates).not.toHaveBeenCalled();
});
