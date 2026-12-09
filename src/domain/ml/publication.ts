export interface VisionPublicationCamera {
  isActive: boolean;
  catalogueStatus: string;
  flagVisibility: string;
  usagePermission: string;
}

export function visionPublicationIssues(camera: VisionPublicationCamera, input: {
  modelVersion?: string; rawPayload?: Record<string, unknown>; observedAt?: Date;
}, now: Date): string[] {
  const issues: string[] = [];
  if (!camera.isActive || camera.catalogueStatus !== "validated" || camera.flagVisibility !== "visible" || camera.usagePermission !== "allowed") {
    issues.push("A publicação ML exige uma câmara ativa, validada, com bandeira visível e utilização autorizada.");
  }
  if (input.rawPayload?.simulated === true || /^(mock|demo|simulat)/i.test(input.modelVersion ?? "")) {
    issues.push("Simulações não podem ser publicadas no motor de confiança. Testa o fornecedor isoladamente.");
  }
  if (!input.modelVersion?.trim()) issues.push("Identifica a versão do modelo antes de publicar uma observação ML.");
  if (!input.observedAt) issues.push("Indica a hora de captação da imagem para publicar uma observação ML.");
  const age = now.getTime() - (input.observedAt ?? now).getTime();
  if (!Number.isFinite(age) || age < 0 || age > 120_000) {
    issues.push("A publicação ML exige uma observação dos últimos dois minutos e sem data futura.");
  }
  return issues;
}
