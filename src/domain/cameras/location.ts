import { z } from "zod";

export const cameraLocationFields = {
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  locationVerified: z.boolean().optional(),
  locationNotes: z.string().trim().max(500).nullable().optional(),
};
export const cameraLocationSchema = z.object(cameraLocationFields).refine((value) =>
  (value.latitude != null && value.longitude != null) ||
  (value.latitude == null && value.longitude == null && !value.locationVerified),
  "Indica latitude e longitude em conjunto. Só podes confirmar uma posição com ambas as coordenadas.");
