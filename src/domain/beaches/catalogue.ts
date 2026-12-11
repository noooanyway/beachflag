import { z } from "zod";
import { slugify } from "../../lib/slug";
import { apaWaterCategory, type BeachWaterCategory } from "./visibility";

export const APA_BEACH_LAYER =
  "https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer/0";
export const APA_CATALOGUE_SOURCE = "apa-sniamb";

const apaFeatureSchema = z.object({
  attributes: z.object({
    codigo_praia: z.number().int().positive().safe(),
    nome_praia: z.string().trim().min(1).max(120),
    concelho: z.string().trim().min(1).max(120),
    categoria_agua_balnear: z.number().int().nullable().optional()
  }),
  geometry: z.object({
    x: z.number().min(-32).max(-6),
    y: z.number().min(30).max(43)
  })
});

export interface CatalogueBeach {
  waterCategory: BeachWaterCategory;
  officialCode: string;
  name: string;
  municipality: string;
  latitude: number;
  longitude: number;
  slug: string;
}

export function parseApaBeaches(features: unknown[]): CatalogueBeach[] {
  const codes = new Set<string>();
  return features.map((feature) => {
    const { attributes, geometry } = apaFeatureSchema.parse(feature);
    const officialCode = String(attributes.codigo_praia);
    if (codes.has(officialCode)) {
      throw new Error(`Código APA repetido: ${officialCode}`);
    }
    codes.add(officialCode);
    return {
      waterCategory: apaWaterCategory(attributes.categoria_agua_balnear),
      officialCode,
      name: attributes.nome_praia,
      municipality: attributes.concelho,
      latitude: geometry.y,
      longitude: geometry.x,
      slug: `${slugify(attributes.nome_praia)}-${officialCode}`
    };
  });
}
