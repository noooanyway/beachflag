// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/beaches/[id]/information/route";
import { ApiError } from "@/lib/api/errors";
const mocks = vi.hoisted(() => ({ beach: vi.fn(), metadata: vi.fn(), information: vi.fn() }));
vi.mock("@/lib/db/beaches", () => ({ resolveBeachId: mocks.beach }));
vi.mock("@/lib/db/prisma", () => ({ prisma: { beach: { findUniqueOrThrow: mocks.metadata } } }));
vi.mock("@/lib/conditions/official", () => ({ getOfficialBeachInformation: mocks.information }));
const request = new Request("http://localhost:3000/api/beaches/a/information?officialCode=999&url=http://localhost/private");
const context = { params: Promise.resolve({ id: "a" }) };
beforeEach(() => vi.resetAllMocks());
it("obtains identifiers and coordinates only from the public catalogue", async () => {
  mocks.beach.mockResolvedValue("public-id");
  const metadata = { latitude: 38.68, longitude: -9.33, officialCode: "123", municipality: "Cascais" };
  mocks.metadata.mockResolvedValue(metadata); mocks.information.mockResolvedValue({ apa: null });
  const response = await GET(request, context);
  expect(response.status).toBe(200);
  expect(mocks.information).toHaveBeenCalledWith(metadata);
  expect(response.headers.get("cache-control")).toBe("no-store");
});
it("never contacts data sources for inland or nonexistent beaches", async () => {
  mocks.beach.mockRejectedValue(new ApiError(404, "Praia não encontrada"));
  expect((await GET(request, context)).status).toBe(404);
  expect(mocks.metadata).not.toHaveBeenCalled(); expect(mocks.information).not.toHaveBeenCalled();
});
