// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { getOfficialBeachInformation } from "@/lib/conditions/official";
import { fetchSource } from "@/lib/conditions/source-fetch";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it("reads the configured FLAG AI endpoint using the official water code and keeps its provenance", async () => {
  vi.stubEnv("FLAG_AI_URL", "http://127.0.0.1:8000");
  const request = vi.fn().mockImplementation(async (url: URL) => {
    if (url.hostname === "sniambgeoogc.apambiente.pt") return Response.json({ features: [{ attributes: { codigo_praia: 123, codigo_agua_balnear: "PTCQ8X" } }] });
    if (url.hostname === "127.0.0.1") return Response.json({ consulta_utc: new Date().toISOString(), praias: [{ id: "pt-ptcq8x", municipio: "Cascais", latitude: 38.68, longitude: -9.33,
      estimativa_bandeira: { cor: "green" }, observacao_meteorologica: { temperatura_c: 16, validade: new Date(Date.now() - 60_000).toISOString(), recolha: new Date().toISOString(), estacao: "Estação de teste", distancia_km: 3,
        tipo: "observacao", fonte: "https://api.ipma.pt/test", estado: "Dados disponíveis" } }] });
    return new Response("unavailable", { status: 503 });
  });
  vi.stubGlobal("fetch", request);
  const result = await getOfficialBeachInformation({ latitude: 38.68, longitude: -9.33, officialCode: "123", municipality: "Cascais" });
  expect(result.flagAiState).toBe("available");
  expect(result.flagAiObservation).toMatchObject({ temperature: 16, station: "Estação de teste", stationDistanceKm: 3 });
  expect(result.flagAiObservation).not.toHaveProperty("estimativa_bandeira");
  const flagRequest = request.mock.calls.find((call) => call[0].hostname === "127.0.0.1");
  expect(flagRequest?.[0].pathname).toBe("/api/v1/ambiente");
  expect(flagRequest?.[0].searchParams.get("praias")).toBe("pt-ptcq8x");
});
it("keeps APA and weather failures independent from a valid nearby sea-level observation", async () => {
  vi.stubEnv("FLAG_AI_URL", "");
  const request = vi.fn().mockImplementation(async (url: URL) => {
    if (url.hostname !== "ogcapi.hidrografico.pt") throw new Error("unavailable");
    return Response.json({ features: [{ geometry: { type: "Point", coordinates: [-9.33, 38.68] }, properties: { title: "Gauge", last_date_time: new Date().toISOString(), last_sea_surface_height: 1.5 } }] });
  });
  vi.stubGlobal("fetch", request);
  const result = await getOfficialBeachInformation({ latitude: 38.68, longitude: -9.33, officialCode: "123", municipality: "Cascais" });
  expect(result.apa).toBeNull(); expect(result.warnings.state).toBe("unavailable");
  expect(result.tide?.heightMeters).toBe(1.5); expect(result.flagAiState).toBe("disabled");
  expect(request.mock.calls.every((call) => call[1].redirect === "error")).toBe(true);
});
it("cannot use SQL or arbitrary URLs from an invalid stored identifier", async () => {
  vi.stubEnv("FLAG_AI_URL", "http://192.168.1.1");
  const request = vi.fn().mockResolvedValue(Response.json({})); vi.stubGlobal("fetch", request);
  await getOfficialBeachInformation({ latitude: 38.68, longitude: -9.33, officialCode: "1 OR 1=1", municipality: null });
  expect(request.mock.calls).toHaveLength(1);
  expect(request.mock.calls[0][0].hostname).toBe("ogcapi.hidrografico.pt");
});
it("bounds downloads and handles malformed JSON or network failure", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response("x".repeat(2_000_001))).mockResolvedValueOnce(new Response("not json")));
  expect(await fetchSource(new URL("https://api.ipma.pt/test"), 300)).toBeNull();
  expect(await fetchSource(new URL("https://api.ipma.pt/test"), 300)).toBeNull();
});
