// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { combineForecasts, getBeachConditions, parseSeries } from "@/lib/conditions/open-meteo";
import { compassDirection, conditionsExpired, currentForecast } from "@/domain/conditions/forecast";

const now = Date.parse("2026-12-11T12:15:00Z");
const hour = Date.parse("2026-12-11T12:00:00Z") / 1000;
const series = (values: Record<string, (number | null)[]>, times = [hour, hour + 3600]) => ({ latitude: 38.7, longitude: -9.4, timezone: "Europe/Lisbon", hourly: { time: times, ...values } });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("public environmental forecasts", () => {
  it("joins weather and marine data by timestamp, preserving zero and missing values", () => {
    const data = combineForecasts(parseSeries(series({ temperature_2m: [15, 16], precipitation_probability: [0, null] })),
      parseSeries(series({ wave_height: [1.2], sea_surface_temperature: [17] }, [hour + 3600])), now);
    expect(data.hours[0]).toMatchObject({ airTemperature: 15, precipitationProbability: 0, waveHeight: null });
    expect(data.hours[1]).toMatchObject({ waveHeight: 1.2, seaTemperature: 17 });
    expect(data.weatherAvailable).toBe(true);
    expect(data.marineAvailable).toBe(false); // A future reading is not a current reading.
    expect(currentForecast(data.hours, now)?.airTemperature).toBe(15);
    expect(currentForecast(data.hours, now + 3 * 3600_000)).toBeNull();
  });
  it("rejects malformed, unordered or misaligned series", () => {
    expect(parseSeries(series({ wave_height: [1] }))).toBeNull();
    expect(parseSeries(series({ wave_height: [1, 2] }, [hour + 3600, hour]))).toBeNull();
    expect(parseSeries(series({ wave_height: [Infinity, 2] }))).toBeNull();
    expect(parseSeries({ error: true })).toBeNull();
  });
  it("does not replace a failed marine forecast with invented values", async () => {
    vi.spyOn(Date, "now").mockReturnValue(now);
    const request = vi.fn().mockResolvedValueOnce(Response.json(series({ temperature_2m: [15, 16] })))
      .mockRejectedValueOnce(new Error("unavailable"));
    vi.stubGlobal("fetch", request);
    const result = await getBeachConditions(38.68, -9.33);
    expect(result.weatherAvailable).toBe(true);
    expect(result.marineAvailable).toBe(false);
    expect(result.hours.every((point) => point.waveHeight === null && point.seaTemperature === null)).toBe(true);
    expect(request.mock.calls[0][0].hostname).toBe("api.open-meteo.com");
    expect(request.mock.calls[1][0].hostname).toBe("marine-api.open-meteo.com");
    expect(request.mock.calls[0][1]).toMatchObject({ next: { revalidate: 900 }, redirect: "error" });
  });
  it("expires data on an open page and handles Portuguese compass directions", () => {
    expect(conditionsExpired(new Date(now).toISOString(), now + 31 * 60_000)).toBe(true);
    expect(conditionsExpired("invalid", now)).toBe(true);
    expect(conditionsExpired(new Date(now + 3600_000).toISOString(), now)).toBe(true);
    expect(compassDirection(270)).toBe("O");
    expect(compassDirection(359)).toBe("N");
    expect(compassDirection(null)).toBe("—");
  });
});
