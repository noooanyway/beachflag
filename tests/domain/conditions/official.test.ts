// @vitest-environment node
import { describe, expect, it } from "vitest";
import { nearestTideObservation, parseApaInformation, parseWarnings, parseWaterAnalysis, seasonStatus, utcInstant, warningAreas } from "@/domain/conditions/official";
import { flagAiBaseUrl, parseFlagAiObservation } from "@/domain/conditions/flag-ai";

const now = Date.parse("2026-12-11T12:00:00Z");
const beach = { latitude: 38.678, longitude: -9.333, municipality: "Cascais" };
const warning = { text: "Vento forte", awarenessTypeName: "Vento", idAreaAviso: "LSB", awarenessLevelID: "yellow", startTime: "2026-12-11T10:00:00", endTime: "2026-12-11T18:00:00" };
const station = (latitude = beach.latitude, observedAt = "2026-12-11T11:55:00Z") => ({ geometry: { type: "Point", coordinates: [beach.longitude, latitude] }, properties: { title: "Estação de teste", last_date_time: observedAt, last_sea_surface_height: 0 } });
const flag = () => ({ consulta_utc: "2026-12-11T12:00:00Z", praias: [{ id: "pt-ptcq8x", municipio: "CASCAIS", latitude: beach.latitude, longitude: beach.longitude,
  estimativa_bandeira: { cor: "green" }, observacao_meteorologica: { temperatura_c: 0, pressao_hpa: 1010, validade: "2026-12-11T11:00:00Z", recolha: "2026-12-11T11:05:00Z", estacao: "Estação de teste", distancia_km: 5, tipo: "observacao", fonte: "https://api.ipma.pt/open-data/observation/meteorology/stations/observations.json", estado: "Dados disponíveis" } }] });

describe("official beach data and provenance", () => {
  it("maps municipalities exactly and avoids guessing a Madeira subregion", () => {
    expect(warningAreas("FIGUEIRA DA FOZ", { latitude: 40.2, longitude: -8.9 })).toEqual(["CBR"]);
    expect(warningAreas("Desconhecido", beach)).toEqual([]);
    expect(warningAreas("Ponta Delgada", { latitude: 37.7, longitude: -25.6 })).toEqual(["AOR"]);
    expect(warningAreas("Horta", { latitude: 38.5, longitude: -28.6 })).toEqual(["ACE"]);
    expect(warningAreas("Santa Cruz das Flores", { latitude: 39.4, longitude: -31.1 })).toEqual(["AOC"]);
    expect(warningAreas("Porto Santo", { latitude: 33.05, longitude: -16.3 })).toEqual(["MPS"]);
    expect(warningAreas("Machico", { latitude: 32.8, longitude: -16.8 })).toEqual(["MCN", "MCS", "MRM"]);
  });
  it("treats offset-free IPMA times as UTC even in summer", () => {
    expect(utcInstant("2026-07-11T12:00:00")).toBe(Date.parse("2026-07-11T12:00:00Z"));
    expect(utcInstant("2026-07-11T13:00:00+01:00")).toBe(Date.parse("2026-07-11T12:00:00Z"));
    expect(Number.isNaN(utcInstant("11/12/2026"))).toBe(true);
    expect(Number.isNaN(utcInstant("2026-02-31T12:00:00"))).toBe(true);
  });
  it("keeps warning failures distinct from verified no-warning periods", () => {
    expect(parseWarnings([], ["LSB"], now).state).toBe("unavailable");
    expect(parseWarnings([], [], now).state).toBe("unmapped");
    expect(parseWarnings([{ ...warning, endTime: "2026-12-10T18:00:00" }], ["LSB"], now).state).toBe("unavailable");
    const result = parseWarnings([warning, { ...warning, idAreaAviso: "FAR", awarenessLevelID: "red" }], ["LSB"], now);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatchObject({ level: "yellow", region: "Lisboa" });
    expect(parseWarnings([{ ...warning, awarenessLevelID: "green" }], ["LSB"], now)).toMatchObject({ state: "available", warnings: [] });
  });
  it("preserves unknown equipment and annual classification without claiming current surveillance", () => {
    const result = parseApaInformation({ features: [{ attributes: { codigo_praia: 123, codigo_agua_balnear: "PTCQ8X", classificacao_agua_balnear: 1, vigilancia: 1, acessivel: 0, sanitarios: 99, data_inicio_epoca_balnear: Date.parse("2026-06-01"), data_fim_epoca_balnear: Date.parse("2026-09-30"), motivo_desacons_interdicao: 1, motivo_desacons_interdicao_dsc: "Ocorrência publicada" } }] }, "123");
    expect(result).toMatchObject({ classification: "Excelente", seasonStart: "2026-06-01", seasonEnd: "2026-09-30" });
    expect(result?.restriction).toBe("Ocorrência publicada");
    expect(result?.equipment.find((item) => item.label === "Sanitários")?.available).toBeNull();
    expect(result?.equipment.find((item) => item.label === "Praia acessível")?.available).toBe(false);
    expect(parseApaInformation({ features: [{ attributes: { codigo_praia: 999 } }] }, "123")).toBeNull();
    expect(seasonStatus(result!.seasonStart, result!.seasonEnd, now, "Europe/Lisbon")).toBe("Época balnear terminada");
    expect(seasonStatus(result!.seasonStart, result!.seasonEnd, Date.parse("2027-01-01T12:00:00Z"), "Europe/Lisbon")).toBe("Sem calendário divulgado para o ano atual");
    expect(seasonStatus("2026-06-01", "2026-12-31", Date.parse("2027-01-01T00:30:00Z"), "Atlantic/Azores")).toBe("Dentro da época balnear divulgada");
  });
  it("extracts only the dated analysis section, refusing future/invalid dates and changed markup", () => {
    const html = '<div class="title">Qualidade da água</div><div class="text">análise mais recente</div><div class="title"><p>Adequada</p></div><div class="text">7 setembro, 2026</div>';
    expect(parseWaterAnalysis(html, now)).toEqual({ result: "Adequada", sampledOn: "2026-09-07" });
    expect(parseWaterAnalysis(html.replace("7 setembro", "31 fevereiro"), now)).toBeNull();
    expect(parseWaterAnalysis(html.replace("2026", "2027"), now)).toBeNull();
    expect(parseWaterAnalysis(html.replace("Qualidade da água", "Outro cartão"), now)).toBeNull();
    expect(parseWaterAnalysis("<h1>404</h1>", now)).toBeNull();
  });
  it("selects a fresh nearby gauge without inventing depth or tide forecasts", () => {
    expect(nearestTideObservation({ features: [station(beach.latitude + 1), station()] }, beach, now)).toMatchObject({ heightMeters: 0, station: "Estação de teste" });
    expect(nearestTideObservation({ features: [station(beach.latitude + 1)] }, beach, now)).toBeNull();
    expect(nearestTideObservation({ features: [station(beach.latitude, "2026-12-11T09:00:00Z")] }, beach, now)).toBeNull();
    expect(nearestTideObservation({ features: [station(beach.latitude, "2026-12-12T12:00:00Z")] }, beach, now)).toBeNull();
    expect(nearestTideObservation({ features: [station()], numberMatched: 200 }, beach, now)).toBeNull();
  });
});

describe("optional local FLAG AI bridge", () => {
  it("allows only an explicit loopback service without credentials or arbitrary paths", () => {
    expect(flagAiBaseUrl("http://127.0.0.1:8000")?.port).toBe("8000");
    for (const value of ["", "http://192.168.1.1:8000", "http://localhost:8000/private", "http://user:pass@localhost:8000", "https://example.com", "file:///x"]) expect(flagAiBaseUrl(value)).toBeNull();
  });
  it("matches the official bathing-water code, place and coordinates, ignoring flag estimates", () => {
    const result = parseFlagAiObservation(flag(), "PTCQ8X", beach, now);
    expect(result).toMatchObject({ temperature: 0, pressure: 1010, stationDistanceKm: 5 });
    expect(result).not.toHaveProperty("estimativa_bandeira");
    expect(result).not.toHaveProperty("flagColor");
    expect(parseFlagAiObservation(flag(), "PTCX9F", beach, now)).toBeNull();
    expect(parseFlagAiObservation(flag(), "PTCQ8X", { ...beach, municipality: "Lisboa" }, now)).toBeNull();
    expect(parseFlagAiObservation(flag(), "PTCQ8X", { ...beach, latitude: beach.latitude + 1 }, now)).toBeNull();
  });
  it("refuses stale, simulated, untrusted or future station observations", () => {
    expect(parseFlagAiObservation(flag(), "PTCQ8X", beach, now + 3 * 3600_000)).toBeNull();
    const future = flag(); future.praias[0].observacao_meteorologica.validade = "2026-12-12T11:00:00Z";
    expect(parseFlagAiObservation(future, "PTCQ8X", beach, now)).toBeNull();
    const badSource = flag(); badSource.praias[0].observacao_meteorologica.fonte = "https://fake-ipma.pt/observation";
    expect(parseFlagAiObservation(badSource, "PTCQ8X", beach, now)).toBeNull();
    const simulated = flag(); simulated.praias[0].observacao_meteorologica.tipo = "simulacao";
    expect(parseFlagAiObservation(simulated, "PTCQ8X", beach, now)).toBeNull();
  });
});
