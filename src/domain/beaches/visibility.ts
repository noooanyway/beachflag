export const BEACH_WATER_CATEGORIES = ["coastal", "transitional", "inland", "unknown"] as const;
export type BeachWaterCategory = typeof BEACH_WATER_CATEGORIES[number];
export const BEACH_WATER_CATEGORY_LABELS: Record<BeachWaterCategory, string> = {
  coastal: "Costeira", transitional: "Estuário / transição", inland: "Interior / fluvial", unknown: "Por classificar",
};
export const PUBLIC_BEACH_WHERE = { isActive: true, waterCategory: { in: ["coastal", "transitional"] as BeachWaterCategory[] } };
export function apaWaterCategory(value: number | null | undefined): BeachWaterCategory {
  return value === 1 ? "coastal" : value === 2 ? "inland" : value === 3 ? "transitional" : "unknown";
}
