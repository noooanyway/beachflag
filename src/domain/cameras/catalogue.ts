export const CAMERA_CATALOGUE_LABELS = {
  candidate: "Por analisar", reviewing: "Em análise", validated: "Validada", discarded: "Descartada"
} as const;
export const CAMERA_VISIBILITY_LABELS = {
  unknown: "Por verificar", visible: "Bandeira visível", not_visible: "Bandeira não visível"
} as const;
export const CAMERA_PERMISSION_LABELS = {
  unknown: "Por confirmar", allowed: "Utilização autorizada", denied: "Utilização não autorizada"
} as const;

export interface CameraCatalogueInput {
  catalogueStatus: string;
  flagVisibility: string;
  usagePermission: string;
  snapshotUrl?: string | null;
  streamUrl?: string | null;
  isActive: boolean;
  publicPlaybackEnabled?: boolean;
  sourcePageUrl?: string | null;
}

export function cameraCatalogueIssues(camera: CameraCatalogueInput): string[] {
  const issues: string[] = [];
  if (camera.publicPlaybackEnabled) {
    if (!camera.isActive || camera.catalogueStatus === "discarded") issues.push("Para disponibilizar o leitor público, a câmara tem de estar ativa e não descartada.");
    if (camera.usagePermission !== "allowed") issues.push("Confirma a autorização de visualização pública antes de disponibilizar o leitor.");
    if (!camera.sourcePageUrl && !camera.streamUrl && !camera.snapshotUrl) issues.push("Indica uma página compatível ou ligação direta para o leitor público.");
  }
  if (camera.catalogueStatus === "validated") {
    if (!camera.snapshotUrl && !camera.streamUrl) issues.push("Para validar, indica uma ligação direta de imagem ou vídeo.");
    if (camera.flagVisibility !== "visible") issues.push("Confirma que a bandeira é visível antes de validar a fonte.");
    if (camera.usagePermission !== "allowed") issues.push("Confirma a autorização de utilização antes de validar a fonte.");
  }
  if (camera.catalogueStatus === "discarded" && camera.isActive) issues.push("Uma câmara descartada tem de ficar inativa.");
  if (camera.usagePermission === "denied" && camera.isActive) issues.push("Uma câmara sem autorização de utilização tem de ficar inativa.");
  return issues;
}
