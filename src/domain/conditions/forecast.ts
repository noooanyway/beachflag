export interface ForecastPoint {
  time: number;
  airTemperature: number | null;
  apparentTemperature: number | null;
  windSpeed: number | null;
  windGusts: number | null;
  windDirection: number | null;
  precipitationProbability: number | null;
  uvIndex: number | null;
  weatherCode: number | null;
  seaTemperature: number | null;
  waveHeight: number | null;
  wavePeriod: number | null;
  waveDirection: number | null;
  swellHeight: number | null;
  swellPeriod: number | null;
}

export interface BeachConditions {
  fetchedAt: string;
  timezone: string;
  weatherAvailable: boolean;
  marineAvailable: boolean;
  weatherGrid: { latitude: number; longitude: number } | null;
  marineGrid: { latitude: number; longitude: number } | null;
  hours: ForecastPoint[];
}

export function compassDirection(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  return ["N", "NE", "E", "SE", "S", "SO", "O", "NO"][Math.round(((value % 360 + 360) % 360) / 45) % 8];
}

export function weatherDescription(code: number | null) {
  if (code === 0) return "Céu limpo";
  if ([1, 2, 3].includes(code ?? -1)) return "Céu parcialmente nublado ou encoberto";
  if ([45, 48].includes(code ?? -1)) return "Nevoeiro";
  if ([51, 53, 55, 56, 57].includes(code ?? -1)) return "Chuvisco";
  if ([61, 63, 65, 66, 67].includes(code ?? -1)) return "Chuva";
  if ([71, 73, 75, 77].includes(code ?? -1)) return "Neve";
  if ([80, 81, 82, 85, 86].includes(code ?? -1)) return "Aguaceiros";
  if ([95, 96, 99].includes(code ?? -1)) return "Trovoada";
  return "Previsão meteorológica";
}

export function currentForecast(hours: ForecastPoint[], now: number) {
  // Hourly model values describe their own hour, never a future or old hour.
  return hours.find((point) => point.time <= now && now - point.time < 3600_000) ?? null;
}

export function conditionsExpired(fetchedAt: string, now: number) {
  const age = now - Date.parse(fetchedAt);
  return !Number.isFinite(age) || age < -60_000 || age > 30 * 60_000;
}
