import { z } from "zod";
import type { BeachConditions, ForecastPoint } from "@/domain/conditions/forecast";

const seriesSchema = z.object({
  latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180),
  timezone: z.string().optional(),
  hourly: z.object({ time: z.array(z.number().finite()).max(200) }).catchall(z.array(z.number().finite().nullable()).max(200))
});
type Series = z.infer<typeof seriesSchema>;
type Values = Omit<ForecastPoint, "time">;
const weatherFields = {
  airTemperature: "temperature_2m", apparentTemperature: "apparent_temperature",
  windSpeed: "wind_speed_10m", windGusts: "wind_gusts_10m", windDirection: "wind_direction_10m",
  precipitationProbability: "precipitation_probability", uvIndex: "uv_index", weatherCode: "weather_code"
} as const;
const marineFields = {
  seaTemperature: "sea_surface_temperature", waveHeight: "wave_height", wavePeriod: "wave_period",
  waveDirection: "wave_direction", swellHeight: "swell_wave_height", swellPeriod: "swell_wave_period"
} as const;

export function parseSeries(input: unknown): Series | null {
  const parsed = seriesSchema.safeParse(input);
  if (!parsed.success) return null;
  const row = parsed.data;
  try { if (row.timezone) new Intl.DateTimeFormat("pt-PT", { timeZone: row.timezone }); }
  catch { return null; }
  if (!row.hourly.time.length || Object.values(row.hourly).some((values) => values.length !== row.hourly.time.length)) return null;
  if (row.hourly.time.some((time, index, times) => index > 0 && time <= times[index - 1])) return null;
  return row;
}

function valueAt(series: Series | null, time: number, field: string) {
  const index = series?.hourly.time.indexOf(time) ?? -1;
  return index < 0 ? null : series?.hourly[field]?.[index] ?? null;
}

export function combineForecasts(weather: Series | null, marine: Series | null, now: number): BeachConditions {
  const fields: Record<keyof Values, string> = { ...weatherFields, ...marineFields };
  const hours = [...new Set([...(weather?.hourly.time ?? []), ...(marine?.hourly.time ?? [])])]
    .filter((time) => time * 1000 >= now - 3600_000 && time * 1000 <= now + 24 * 3600_000)
    .sort((a, b) => a - b).map((time) => ({
      time: time * 1000,
      ...Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, valueAt(key in weatherFields ? weather : marine, time, field)])) as Values
    }));
  const available = (fields: Record<string, string>, series: Series | null) => hours.some((point) =>
    point.time <= now && now - point.time < 3600_000 && Object.keys(fields).some((key) => point[key as keyof Values] !== null)) && series !== null;
  const grid = (series: Series | null) => series ? { latitude: series.latitude, longitude: series.longitude } : null;
  return { fetchedAt: new Date(now).toISOString(), timezone: weather?.timezone ?? marine?.timezone ?? "Europe/Lisbon",
    weatherAvailable: available(weatherFields, weather), marineAvailable: available(marineFields, marine),
    weatherGrid: grid(weather), marineGrid: grid(marine), hours };
}

async function load(url: URL) {
  try {
    const response = await fetch(url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(10_000), redirect: "error" });
    if (!response.ok) return null;
    return parseSeries(await response.json());
  } catch { return null; }
}

export async function getBeachConditions(latitude: number, longitude: number): Promise<BeachConditions> {
  // Coordinates come exclusively from the public beach catalogue, never a client URL.
  const params = { latitude: latitude.toFixed(4), longitude: longitude.toFixed(4), timezone: "auto", timeformat: "unixtime", forecast_days: "2" };
  const weather = new URL("https://api.open-meteo.com/v1/forecast");
  weather.search = new URLSearchParams({ ...params, wind_speed_unit: "kmh", hourly: Object.values(weatherFields).join(",") }).toString();
  const marine = new URL("https://marine-api.open-meteo.com/v1/marine");
  marine.search = new URLSearchParams({ ...params, cell_selection: "sea", hourly: Object.values(marineFields).join(",") }).toString();
  const [weatherData, marineData] = await Promise.all([load(weather), load(marine)]);
  return combineForecasts(weatherData, marineData, Date.now());
}
