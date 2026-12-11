import { providerPage, safePreviewUrl } from "./feed";
import { cameraAssociationExclusion } from "./discovery";

export interface PublicCameraPolicy {
  sourcePageUrl: string | null;
  catalogueStatus: string;
  usagePermission: string;
  isActive: boolean;
  publicPlaybackEnabled?: boolean;
  streamUrl?: string | null;
  snapshotUrl?: string | null;
}

export function canPlayPublicCamera(camera: PublicCameraPolicy) {
  return camera.publicPlaybackEnabled === true && camera.isActive && camera.catalogueStatus !== "discarded" &&
    camera.usagePermission === "allowed" && !cameraAssociationExclusion(camera.sourcePageUrl) &&
    Boolean(providerPage(camera.sourcePageUrl) || (camera.streamUrl && safePreviewUrl(camera.streamUrl)) || (camera.snapshotUrl && safePreviewUrl(camera.snapshotUrl)));
}

export function publicCameraLink(camera: PublicCameraPolicy) {
  if (camera.catalogueStatus === "discarded" || camera.usagePermission === "denied" || cameraAssociationExclusion(camera.sourcePageUrl)) return null;
  return providerPage(camera.sourcePageUrl)?.toString() ?? null;
}
